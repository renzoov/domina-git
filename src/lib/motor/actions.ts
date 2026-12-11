// GitHub Actions simulado: lee los workflows de .github/workflows/, decide cuáles corren con cada
// evento y los «ejecuta» paso a paso. Nada corre de verdad: los `uses` conocidos tienen un efecto
// simulado y los `run` entienden unos pocos comandos coherentes con el recetario (echo, ls, cat,
// cp, npm, npx html-validate, gh…). El resultado (jobs, pasos, logs) queda guardado en el servidor.

import { entrada, leerYaml, textoDe, ErrorYaml, type Nodo } from './yaml.ts';
import { aTexto, condicion, erroresEn, interpolar, type Entorno, type Valor } from './expresiones.ts';
import type { Archivos, Repo } from './motor.ts';

// ---------- el workflow ----------

export interface PasoDef {
  linea: number; nombre?: string; id?: string; uses?: string; run?: string; si?: string;
  con: Record<string, string>; env: Record<string, string>; sigueSiFalla: boolean;
}
export type Permisos = Record<string, 'read' | 'write' | 'none'>;
export interface JobDef {
  id: string; linea: number; nombre?: string; runsOn: string; needs: string[]; si?: string; pasos: PasoDef[];
  env: Record<string, string>;
  permisos?: Permisos;
  /** strategy.matrix: cada clave con sus valores; incluir/excluir, como en GitHub */
  matriz?: { ejes: Record<string, string[]>; incluir: Record<string, string>[]; excluir: Record<string, string>[] };
  failFast: boolean;
  salidas: Record<string, string>;
  entorno?: string;
  /** environment.url: la dirección del despliegue, que se calcula al terminar el job */
  entornoUrl?: string;
  /** Un job que llama a un workflow reutilizable: `uses: ./.github/workflows/x.yml` */
  usa?: string;
  /** with y secrets del job que llama (secrets: inherit → 'inherit') */
  conLlamada?: Record<string, string>;
  secretosLlamada?: Record<string, string> | 'inherit';
}
export interface Entrada { descripcion?: string; requerida: boolean; defecto?: string; tipo: string; opciones?: string[] }
/** on.workflow_call: lo que recibe y devuelve un workflow reutilizable */
export interface Llamada { entradas: Record<string, Entrada>; secretos: Record<string, { requerido: boolean }>; salidas: Record<string, string> }
export interface Disparador {
  ramas?: string[]; ramasFuera?: string[]; rutas?: string[]; rutasFuera?: string[];
  tags?: string[]; tagsFuera?: string[];
  tipos?: string[]; cron?: string[]; entradas?: Record<string, Entrada>;
  /** Solo en workflow_call */
  llamada?: Llamada;
}
export interface Workflow {
  nombre: string; on: Record<string, Disparador>; jobs: JobDef[];
  env: Record<string, string>; permisos?: Permisos;
  concurrencia?: { grupo: string; cancelar: boolean };
}

export interface ProblemaWorkflow { linea: number; mensaje: string }

const CLAVES_RAIZ = ['name', 'run-name', 'on', 'jobs', 'env', 'permissions', 'concurrency', 'defaults'];
const CLAVES_JOB = ['name', 'runs-on', 'needs', 'steps', 'if', 'env', 'permissions', 'strategy', 'environment', 'outputs', 'timeout-minutes', 'continue-on-error', 'concurrency', 'defaults', 'services', 'container', 'uses', 'with', 'secrets'];
const CLAVES_PASO = ['name', 'uses', 'run', 'with', 'env', 'if', 'id', 'shell', 'working-directory', 'continue-on-error', 'timeout-minutes'];
const EVENTOS = ['push', 'pull_request', 'workflow_dispatch', 'schedule', 'release', 'issues', 'issue_comment', 'pull_request_target', 'workflow_call', 'workflow_run', 'create', 'delete', 'deployment', 'page_build', 'merge_group'];
const OPCIONES_EVENTO = ['branches', 'branches-ignore', 'paths', 'paths-ignore', 'tags', 'tags-ignore', 'types', 'inputs', 'secrets', 'outputs'];
const RUNNERS = ['ubuntu-latest', 'ubuntu-24.04', 'ubuntu-22.04', 'windows-latest', 'windows-2025', 'windows-2022', 'macos-latest', 'macos-15', 'macos-14', 'ubuntu-24.04-arm'];
export const PERMISOS = ['actions', 'attestations', 'checks', 'contents', 'deployments', 'discussions', 'id-token', 'issues', 'models', 'packages', 'pages', 'pull-requests', 'security-events', 'statuses'];
const TIPOS_PR = ['opened', 'synchronize', 'reopened', 'closed', 'edited', 'labeled', 'unlabeled', 'ready_for_review', 'converted_to_draft', 'assigned', 'review_requested'];

/** Distancia de edición, para sugerir la clave que se quiso escribir */
function distancia(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
const parecida = (x: string, lista: string[]) => lista.map((k) => [k, distancia(x, k)] as const).filter(([, d]) => d <= 2).sort((a, b) => a[1] - b[1])[0]?.[0];
const quisiste = (x: string, lista: string[]) => { const p = parecida(x, lista); return p ? ` ¿Quisiste decir «${p}»?` : ''; };

/** Una lista de textos: «a» o «[a, b]» o una lista con guiones */
function textos(n: Nodo | undefined): string[] | null {
  if (!n) return [];
  if (n.tipo === 'texto') return n.valor === null ? [] : [n.valor];
  if (n.tipo === 'lista' && n.items.every((x) => x.tipo === 'texto')) return n.items.map((x) => textoDe(x)!).filter((x) => x !== null);
  return null;
}

/** Un mapa de textos (env, with, outputs) */
function mapaDeTextos(n: Nodo | undefined, que: string, mal: (l: number, m: string) => void): Record<string, string> {
  const r: Record<string, string> = {};
  if (!n) return r;
  if (n.tipo !== 'mapa') { mal(n.linea, `«${que}» lleva claves y valores, uno por línea («NOMBRE: valor»).`); return r; }
  for (const x of n.entradas) {
    if (x.valor.tipo !== 'texto') { mal(x.linea, `«${x.clave}» lleva un solo valor.`); continue; }
    r[x.clave] = x.valor.valor ?? '';
  }
  return r;
}

function leerPermisos(n: Nodo, mal: (l: number, m: string) => void): Permisos {
  const todos = (nivel: 'read' | 'write') => Object.fromEntries(PERMISOS.map((p) => [p, nivel])) as Permisos;
  if (n.tipo === 'texto') {
    if (n.valor === 'read-all') return todos('read');
    if (n.valor === 'write-all') return todos('write');
    mal(n.linea, '«permissions» lleva read-all, write-all o una lista de permisos («contents: read»).');
    return {};
  }
  if (n.tipo !== 'mapa') { mal(n.linea, '«permissions» lleva una lista de permisos, por ejemplo «contents: read».'); return {}; }
  const r: Permisos = {};
  for (const x of n.entradas) {
    if (!PERMISOS.includes(x.clave)) { mal(x.linea, `«${x.clave}» no es un permiso del GITHUB_TOKEN.${quisiste(x.clave, PERMISOS)}`); continue; }
    const v = textoDe(x.valor);
    if (v !== 'read' && v !== 'write' && v !== 'none') { mal(x.linea, `El permiso «${x.clave}» va con read, write o none.`); continue; }
    r[x.clave] = v;
  }
  return r;
}

/** Revisa las expresiones ${{ }} de todos los textos de un nodo */
function revisarExpresiones(n: Nodo, mal: (l: number, m: string) => void, comoIf = false) {
  if (n.tipo === 'texto') { if (n.valor) for (const e of erroresEn(n.valor, comoIf)) mal(n.linea, e); return; }
  if (n.tipo === 'lista') { n.items.forEach((x) => revisarExpresiones(x, mal)); return; }
  for (const e of n.entradas) revisarExpresiones(e.valor, mal, e.clave === 'if');
}

const CRON = /^(\S+\s+){4}\S+$/;

/** Los pasos de un job (o de una acción composite, donde cada run lleva shell) */
function leerPasos(lista: Nodo, mal: (l: number, m: string) => void, ids = new Set<string>(), composite = false): PasoDef[] {
  const pasos: PasoDef[] = [];
  if (lista.tipo !== 'lista') return pasos;
  for (const p of lista.items) {
    if (p.tipo !== 'mapa') { mal(p.linea, 'Cada paso necesita «uses:» o «run:», por ejemplo «- run: echo Hola».'); continue; }
    for (const x of p.entradas) if (!CLAVES_PASO.includes(x.clave)) mal(x.linea, `«${x.clave}» no es una clave válida de un paso.${quisiste(x.clave, CLAVES_PASO)}`);
    const uses = textoDe(entrada(p, 'uses')?.valor) ?? undefined;
    const run = textoDe(entrada(p, 'run')?.valor) ?? undefined;
    if (uses && run) mal(p.linea, 'Un paso lleva «uses» o «run», no los dos.');
    else if (!uses && !run) mal(p.linea, 'Este paso no tiene «uses» ni «run»: no hace nada.');
    if (uses && !/^[^/@\s]+\/[^@\s]+@[^@\s]+$/.test(uses) && !uses.startsWith('./')) mal(entrada(p, 'uses')!.linea, `«${uses}»: una acción se escribe dueño/nombre@versión, por ejemplo actions/checkout@v5.`);
    // Como GitHub: en una acción composite, cada run dice con qué shell corre
    if (composite && run && !entrada(p, 'shell')) mal(p.linea, 'Required property is missing: shell. En una acción composite, cada «run» lleva «shell: bash».');
    const id = textoDe(entrada(p, 'id')?.valor) ?? undefined;
    if (id) {
      if (ids.has(id)) mal(entrada(p, 'id')!.linea, `Ya hay otro paso con el id «${id}».`);
      if (!/^[A-Za-z_][\w-]*$/.test(id)) mal(entrada(p, 'id')!.linea, `«${id}» no sirve como id: usa letras, números, «-» o «_».`);
      ids.add(id);
    }
    pasos.push({
      linea: p.linea, nombre: textoDe(entrada(p, 'name')?.valor) ?? undefined, id, uses, run,
      si: textoDe(entrada(p, 'if')?.valor) ?? undefined,
      con: mapaDeTextos(entrada(p, 'with')?.valor, 'with', mal),
      env: mapaDeTextos(entrada(p, 'env')?.valor, 'env', mal),
      sigueSiFalla: textoDe(entrada(p, 'continue-on-error')?.valor) === 'true',
    });
  }
  return pasos;
}

/** Una acción composite propia (action.yml): sus entradas, salidas y pasos */
export interface AccionPropia { nombre: string; entradas: Record<string, Entrada>; salidas: Record<string, string>; pasos: PasoDef[] }

/** Lee un action.yml. Solo acciones composite: las de JavaScript o Docker no se simulan */
export function leerAccion(fuente: string): { accion: AccionPropia | null; problemas: ProblemaWorkflow[] } {
  const problemas: ProblemaWorkflow[] = [];
  const mal = (linea: number, mensaje: string) => problemas.push({ linea, mensaje });
  let raiz: Nodo;
  try { raiz = leerYaml(fuente); } catch (e) {
    if (e instanceof ErrorYaml) return { accion: null, problemas: [{ linea: e.linea, mensaje: e.message }] };
    throw e;
  }
  if (raiz.tipo !== 'mapa') return { accion: null, problemas: [{ linea: 1, mensaje: 'Un action.yml es un mapa de claves (name, inputs, runs…).' }] };
  const CLAVES = ['name', 'description', 'author', 'inputs', 'outputs', 'runs', 'branding'];
  for (const e of raiz.entradas) if (!CLAVES.includes(e.clave)) mal(e.linea, `«${e.clave}» no es una clave de un action.yml.${quisiste(e.clave, CLAVES)}`);
  const entradas: Record<string, Entrada> = {};
  const eIn = entrada(raiz, 'inputs');
  if (eIn?.valor.tipo === 'mapa') for (const en of eIn.valor.entradas) {
    entradas[en.clave] = {
      descripcion: textoDe(entrada(en.valor, 'description')?.valor) ?? undefined,
      requerida: textoDe(entrada(en.valor, 'required')?.valor) === 'true',
      defecto: textoDe(entrada(en.valor, 'default')?.valor) ?? undefined, tipo: 'string',
    };
  }
  const salidas: Record<string, string> = {};
  const eOut = entrada(raiz, 'outputs');
  if (eOut?.valor.tipo === 'mapa') for (const s of eOut.valor.entradas) {
    const v = textoDe(entrada(s.valor, 'value')?.valor);
    if (!v) mal(s.linea, `A la salida «${s.clave}» le falta «value» (en una acción composite, sale de un paso: \${{ steps.x.outputs.y }}).`);
    else salidas[s.clave] = v;
  }
  const eRuns = entrada(raiz, 'runs');
  let pasos: PasoDef[] = [];
  if (!eRuns || eRuns.valor.tipo !== 'mapa') mal(eRuns?.linea ?? 1, 'Falta «runs»: con qué corre la acción («using: composite») y sus «steps».');
  else {
    const using = textoDe(entrada(eRuns.valor, 'using')?.valor);
    if (using !== 'composite') mal(eRuns.linea, `Este simulador solo corre acciones composite («using: composite»)${using ? `, no «${using}»` : ''}.`);
    const eSteps = entrada(eRuns.valor, 'steps');
    if (!eSteps || eSteps.valor.tipo !== 'lista') mal(eRuns.linea, 'A «runs» le faltan los «steps» de la acción.');
    else pasos = leerPasos(eSteps.valor, mal, new Set(), true);
  }
  revisarExpresiones(raiz, mal);
  if (problemas.length) return { accion: null, problemas };
  return { accion: { nombre: textoDe(entrada(raiz, 'name')?.valor) ?? 'acción', entradas, salidas, pasos }, problemas };
}

/**
 * Lee un workflow y comprueba lo que GitHub comprobaría antes de correrlo.
 * Devuelve el workflow o la lista de problemas, cada uno con su línea.
 */
export function leerWorkflow(fuente: string, archivo = 'workflow.yml'): { workflow: Workflow | null; problemas: ProblemaWorkflow[] } {
  const problemas: ProblemaWorkflow[] = [];
  const mal = (linea: number, mensaje: string) => { if (!problemas.some((p) => p.linea === linea && p.mensaje === mensaje)) problemas.push({ linea, mensaje }); };
  let raiz: Nodo;
  try { raiz = leerYaml(fuente); } catch (e) {
    if (e instanceof ErrorYaml) return { workflow: null, problemas: [{ linea: e.linea, mensaje: e.message }] };
    throw e;
  }
  if (raiz.tipo !== 'mapa') return { workflow: null, problemas: [{ linea: raiz.linea, mensaje: 'Un workflow es un mapa de claves (name, on, jobs…), no una lista.' }] };
  for (const e of raiz.entradas) if (!CLAVES_RAIZ.includes(e.clave)) mal(e.linea, `«${e.clave}» no es una clave válida de un workflow.${quisiste(e.clave, CLAVES_RAIZ)}`);
  revisarExpresiones(raiz, mal);

  // on
  const on: Record<string, Disparador> = {};
  const eOn = entrada(raiz, 'on');
  if (!eOn) mal(1, 'Falta «on»: el workflow no dice con qué evento corre.');
  else {
    const v = eOn.valor;
    const evento = (nombre: string, linea: number, cuerpo?: Nodo) => {
      if (!EVENTOS.includes(nombre)) { mal(linea, `«${nombre}» no es un evento de GitHub Actions.${quisiste(nombre, EVENTOS)}`); return; }
      const d: Disparador = {};
      if (nombre === 'schedule') {
        // schedule es una lista de «- cron: '…'»
        if (cuerpo?.tipo !== 'lista' || !cuerpo.items.length) { mal(linea, '«schedule» lleva una lista de horarios: «- cron: \'0 6 * * 1\'».'); return; }
        d.cron = [];
        for (const it of cuerpo.items) {
          const c = textoDe(entrada(it, 'cron')?.valor);
          if (!c) mal(it.linea, 'Cada horario se escribe «- cron: \'minuto hora día mes día-de-la-semana\'».');
          else if (!CRON.test(c.trim())) mal(it.linea, `«${c}» no es un cron válido: son cinco campos (minuto hora día mes día-de-la-semana), como «0 6 * * 1».`);
          else d.cron.push(c.trim());
        }
      } else if (cuerpo?.tipo === 'mapa') {
        for (const x of cuerpo.entradas) {
          if (['branches', 'branches-ignore', 'paths', 'paths-ignore', 'tags', 'tags-ignore', 'types'].includes(x.clave)) {
            const r = textos(x.valor);
            if (!r) { mal(x.linea, `«${x.clave}» lleva una lista.`); continue; }
            if (x.clave === 'branches') d.ramas = r;
            else if (x.clave === 'branches-ignore') d.ramasFuera = r;
            else if (x.clave === 'paths') d.rutas = r;
            else if (x.clave === 'paths-ignore') d.rutasFuera = r;
            else if (x.clave === 'tags') d.tags = r;
            else if (x.clave === 'tags-ignore') d.tagsFuera = r;
            else if (x.clave === 'types') {
              d.tipos = r;
              if (nombre.startsWith('pull_request')) for (const t of r) if (!TIPOS_PR.includes(t)) mal(x.linea, `«${t}» no es un tipo de actividad de un PR.${quisiste(t, TIPOS_PR)}`);
            }
          } else if (x.clave === 'secrets' && nombre === 'workflow_call') {
            d.llamada ??= { entradas: {}, secretos: {}, salidas: {} };
            if (x.valor.tipo !== 'mapa') { mal(x.linea, '«secrets» lleva un secret por línea, cada uno con «required» debajo.'); continue; }
            for (const s of x.valor.entradas) d.llamada.secretos[s.clave] = { requerido: textoDe(entrada(s.valor, 'required')?.valor) === 'true' };
          } else if (x.clave === 'outputs' && nombre === 'workflow_call') {
            d.llamada ??= { entradas: {}, secretos: {}, salidas: {} };
            if (x.valor.tipo !== 'mapa') { mal(x.linea, '«outputs» lleva una salida por línea, cada una con su «value».'); continue; }
            for (const s of x.valor.entradas) {
              const v = textoDe(entrada(s.valor, 'value')?.valor);
              if (!v) mal(s.linea, `A la salida «${s.clave}» le falta «value»: de dónde sale, como \${{ jobs.revisar.outputs.x }}.`);
              else d.llamada.salidas[s.clave] = v;
            }
          } else if (x.clave === 'inputs' && (nombre === 'workflow_dispatch' || nombre === 'workflow_call')) {
            d.entradas = {};
            if (x.valor.tipo !== 'mapa') { mal(x.linea, '«inputs» lleva una entrada por línea, cada una con sus opciones debajo.'); continue; }
            for (const en of x.valor.entradas) {
              const tipo = textoDe(entrada(en.valor, 'type')?.valor) ?? 'string';
              if (!['string', 'boolean', 'choice', 'number', 'environment'].includes(tipo)) mal(en.linea, `«${tipo}» no es un tipo de entrada: usa string, boolean, choice o number.`);
              const opciones = textos(entrada(en.valor, 'options')?.valor) ?? undefined;
              if (tipo === 'choice' && !opciones?.length) mal(en.linea, `La entrada «${en.clave}» es de tipo choice: le faltan sus «options».`);
              d.entradas[en.clave] = {
                descripcion: textoDe(entrada(en.valor, 'description')?.valor) ?? undefined,
                requerida: textoDe(entrada(en.valor, 'required')?.valor) === 'true',
                defecto: textoDe(entrada(en.valor, 'default')?.valor) ?? undefined,
                tipo, opciones,
              };
            }
          } else {
            mal(x.linea, `«${x.clave}» no es una opción del evento ${nombre}.${quisiste(x.clave, OPCIONES_EVENTO)}`);
          }
        }
        if (d.ramas && d.ramasFuera) mal(cuerpo.linea, `En ${nombre}, usa «branches» o «branches-ignore», no los dos.`);
        if (d.rutas && d.rutasFuera) mal(cuerpo.linea, `En ${nombre}, usa «paths» o «paths-ignore», no los dos.`);
      }
      if (nombre === 'workflow_call') {
        d.llamada ??= { entradas: {}, secretos: {}, salidas: {} };
        d.llamada.entradas = d.entradas ?? {};
        delete d.entradas;
      }
      on[nombre] = d;
    };
    if (v.tipo === 'texto' && v.valor) evento(v.valor, eOn.linea);
    else if (v.tipo === 'lista') v.items.forEach((x) => { const t = textoDe(x); if (t) evento(t, x.linea); });
    else if (v.tipo === 'mapa') v.entradas.forEach((x) => evento(x.clave, x.linea, x.valor));
    else mal(eOn.linea, '«on» está vacío: di con qué evento corre, por ejemplo «on: push».');
  }

  const env = mapaDeTextos(entrada(raiz, 'env')?.valor, 'env', mal);
  const ePerm = entrada(raiz, 'permissions');
  const permisos = ePerm ? leerPermisos(ePerm.valor, mal) : undefined;
  let concurrencia: Workflow['concurrencia'];
  const eConc = entrada(raiz, 'concurrency');
  if (eConc) {
    if (eConc.valor.tipo === 'texto' && eConc.valor.valor) concurrencia = { grupo: eConc.valor.valor, cancelar: false };
    else if (eConc.valor.tipo === 'mapa') {
      for (const x of eConc.valor.entradas) if (!['group', 'cancel-in-progress'].includes(x.clave)) mal(x.linea, `«${x.clave}» no es una opción de concurrency.${quisiste(x.clave, ['group', 'cancel-in-progress'])}`);
      const g = textoDe(entrada(eConc.valor, 'group')?.valor);
      if (!g) mal(eConc.linea, 'A «concurrency» le falta «group»: el nombre del grupo.');
      concurrencia = { grupo: g ?? '', cancelar: textoDe(entrada(eConc.valor, 'cancel-in-progress')?.valor) === 'true' };
    } else mal(eConc.linea, '«concurrency» lleva el nombre de un grupo, o «group» y «cancel-in-progress».');
  }

  // jobs
  const jobs: JobDef[] = [];
  const eJobs = entrada(raiz, 'jobs');
  if (!eJobs) mal(1, 'Falta «jobs»: el workflow no tiene nada que hacer.');
  else if (eJobs.valor.tipo !== 'mapa' || !eJobs.valor.entradas.length) mal(eJobs.linea, '«jobs» tiene que tener al menos un job, con su nombre y sus claves debajo.');
  else {
    for (const ej of eJobs.valor.entradas) {
      const j = ej.valor;
      if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(ej.clave)) mal(ej.linea, `«${ej.clave}» no sirve como nombre de job: usa letras, números, «-» o «_», y que empiece con una letra.`);
      if (j.tipo !== 'mapa') { mal(ej.linea, `El job «${ej.clave}» necesita sus claves debajo, más adentro (runs-on, steps…).`); continue; }
      for (const x of j.entradas) if (!CLAVES_JOB.includes(x.clave)) mal(x.linea, `«${x.clave}» no es una clave válida de un job.${quisiste(x.clave, CLAVES_JOB)}`);
      // Si una clave mal escrita ya sugiere runs-on o steps, no hace falta avisar que faltan
      const sugeridas = new Set(j.entradas.filter((x) => !CLAVES_JOB.includes(x.clave)).map((x) => parecida(x.clave, CLAVES_JOB)));
      const runsOn = textoDe(entrada(j, 'runs-on')?.valor);
      const eUsa = entrada(j, 'uses');
      const usa = textoDe(eUsa?.valor) ?? undefined;
      if (eUsa) {
        // Un job que llama a un workflow reutilizable: no lleva runs-on ni steps (los pone el workflow llamado)
        if (!usa || !/^(\.\/\.github\/workflows\/[\w.-]+\.ya?ml|[\w.-]+\/[\w.-]+\/\.github\/workflows\/[\w.-]+\.ya?ml@\S+)$/.test(usa)) mal(eUsa.linea, '«uses» en un job llama a un workflow reutilizable: «./.github/workflows/archivo.yml» (en este repositorio) o «dueño/repo/.github/workflows/archivo.yml@v1».');
        for (const k of ['runs-on', 'steps']) if (entrada(j, k)) mal(entrada(j, k)!.linea, `Un job que llama a un workflow reutilizable (uses) no lleva «${k}»: los pone el workflow llamado.`);
      } else if (!entrada(j, 'runs-on') && sugeridas.has('runs-on')) { /* ya avisado */ } else if (!entrada(j, 'runs-on')) mal(ej.linea, `Al job «${ej.clave}» le falta «runs-on»: en qué máquina corre (por ejemplo ubuntu-latest).`);
      else if (!runsOn) mal(entrada(j, 'runs-on')!.linea, '«runs-on» lleva el nombre de un runner, como ubuntu-latest.');
      else if (!runsOn.includes('${{') && !RUNNERS.includes(runsOn)) mal(entrada(j, 'runs-on')!.linea, `«${runsOn}» no es un runner de GitHub.${quisiste(runsOn, RUNNERS)}`);
      const eNeeds = entrada(j, 'needs');
      const needs = textos(eNeeds?.valor) ?? [];
      if (eNeeds && textos(eNeeds.valor) === null) mal(eNeeds.linea, '«needs» lleva el nombre de un job, o una lista de jobs.');

      // strategy
      let matriz: JobDef['matriz'];
      let failFast = true;
      const eStr = entrada(j, 'strategy');
      if (eStr) {
        if (eStr.valor.tipo !== 'mapa') mal(eStr.linea, '«strategy» lleva «matrix» debajo.');
        else {
          for (const x of eStr.valor.entradas) if (!['matrix', 'fail-fast', 'max-parallel'].includes(x.clave)) mal(x.linea, `«${x.clave}» no es una opción de strategy.${quisiste(x.clave, ['matrix', 'fail-fast', 'max-parallel'])}`);
          failFast = textoDe(entrada(eStr.valor, 'fail-fast')?.valor) !== 'false';
          const eM = entrada(eStr.valor, 'matrix');
          if (!eM) mal(eStr.linea, 'A «strategy» le falta «matrix».');
          else if (eM.valor.tipo !== 'mapa') mal(eM.linea, '«matrix» lleva una o más variables, cada una con su lista de valores: «node: [20, 22]».');
          else {
            matriz = { ejes: {}, incluir: [], excluir: [] };
            for (const x of eM.valor.entradas) {
              if (x.clave === 'include' || x.clave === 'exclude') {
                if (x.valor.tipo !== 'lista') { mal(x.linea, `«${x.clave}» lleva una lista de combinaciones.`); continue; }
                for (const it of x.valor.items) (x.clave === 'include' ? matriz.incluir : matriz.excluir).push(mapaDeTextos(it, x.clave, mal));
                continue;
              }
              const vs = textos(x.valor);
              if (!vs?.length) mal(x.linea, `La variable de matriz «${x.clave}» lleva una lista de valores: «${x.clave}: [a, b]».`);
              else matriz.ejes[x.clave] = vs;
            }
          }
        }
      }
      const ePermJ = entrada(j, 'permissions');
      const salidas = mapaDeTextos(entrada(j, 'outputs')?.valor, 'outputs', mal);
      const eEnv = entrada(j, 'environment');
      const entorno = eEnv ? (textoDe(eEnv.valor) ?? textoDe(entrada(eEnv.valor, 'name')?.valor) ?? undefined) : undefined;
      const entornoUrl = eEnv && eEnv.valor.tipo === 'mapa' ? textoDe(entrada(eEnv.valor, 'url')?.valor) ?? undefined : undefined;
      if (eEnv && !entorno) mal(eEnv.linea, '«environment» lleva el nombre del environment, o «name» y «url» debajo.');
      let secretosLlamada: JobDef['secretosLlamada'];
      const eSec = entrada(j, 'secrets');
      if (eSec) secretosLlamada = eSec.valor.tipo === 'texto' && eSec.valor.valor === 'inherit' ? 'inherit' : mapaDeTextos(eSec.valor, 'secrets', mal);
      if (!eUsa) for (const k of ['with', 'secrets']) if (entrada(j, k)) mal(entrada(j, k)!.linea, `«${k}» en un job solo va junto a «uses» (al llamar a un workflow reutilizable). ¿Querías ponerlo en un paso?`);

      const pasos: PasoDef[] = [];
      const ids = new Set<string>();
      const eSteps = entrada(j, 'steps');
      if (eUsa) { /* sin pasos propios */ } else if (!eSteps) { if (!sugeridas.has('steps')) mal(ej.linea, `El job «${ej.clave}» no tiene «steps»: no hace nada.`); }
      else if (eSteps.valor.tipo !== 'lista') mal(eSteps.linea, '«steps» es una lista: cada paso empieza con «- ».');
      else pasos.push(...leerPasos(eSteps.valor, mal, ids));
      jobs.push({
        id: ej.clave, linea: ej.linea, nombre: textoDe(entrada(j, 'name')?.valor) ?? undefined, runsOn: runsOn ?? '', needs,
        si: textoDe(entrada(j, 'if')?.valor) ?? undefined, pasos,
        env: mapaDeTextos(entrada(j, 'env')?.valor, 'env', mal),
        ...(ePermJ ? { permisos: leerPermisos(ePermJ.valor, mal) } : {}),
        ...(matriz ? { matriz } : {}), failFast, salidas, ...(entorno ? { entorno } : {}), ...(entornoUrl ? { entornoUrl } : {}),
        ...(usa ? { usa, conLlamada: mapaDeTextos(entrada(j, 'with')?.valor, 'with', mal) } : {}), ...(secretosLlamada ? { secretosLlamada } : {}),
      });
    }
    for (const j of jobs) for (const n of j.needs) {
      if (!jobs.some((x) => x.id === n)) mal(j.linea, `El job «${j.id}» necesita a «${n}», que no existe.${quisiste(n, jobs.map((x) => x.id))}`);
    }
    // Ciclos en needs
    const visitando = new Set<string>(), listos = new Set<string>();
    const ciclo = (id: string): boolean => {
      if (listos.has(id)) return false;
      if (visitando.has(id)) return true;
      visitando.add(id);
      const r = (jobs.find((x) => x.id === id)?.needs ?? []).some(ciclo);
      visitando.delete(id); listos.add(id);
      return r;
    };
    const conCiclo = jobs.find((j) => ciclo(j.id));
    if (conCiclo) mal(conCiclo.linea, `Los «needs» forman un círculo: ningún job puede empezar.`);
  }
  if (problemas.length) return { workflow: null, problemas: problemas.sort((a, b) => a.linea - b.linea) };
  return {
    workflow: { nombre: textoDe(entrada(raiz, 'name')?.valor) ?? archivo, on, jobs, env, ...(permisos ? { permisos } : {}), ...(concurrencia ? { concurrencia } : {}) },
    problemas,
  };
}

// ---------- las ejecuciones ----------

/** esperando: un environment pide aprobación; pendiente: necesita a un job que espera */
export type EstadoJob = 'ok' | 'falla' | 'saltado' | 'cancelado' | 'esperando' | 'pendiente';
export interface PasoEjecucion { nombre: string; estado: EstadoJob; log: string[]; segundos: number }
export interface JobEjecucion {
  /** El id del job en el workflow (los de una matriz lo comparten) */
  id: string;
  /** Único en la ejecución: el id, o el id con los valores de la matriz */
  clave: string;
  nombre: string; runsOn: string; needs: string[]; estado: EstadoJob; pasos: PasoEjecucion[]; segundos: number;
  matriz?: Record<string, string>;
  salidas?: Record<string, string>;
  /** El environment del job y la dirección de su despliegue */
  entorno?: string;
  url?: string;
}
export interface Artefacto { nombre: string; job: string; archivos: Archivos }
export interface Ejecucion {
  n: number;
  /** Número de la ejecución dentro de su workflow (el «#3» de GitHub) */
  numero: number;
  workflow: string;
  archivo: string;
  evento: string;
  /** El tipo de actividad: opened, synchronize, closed… */
  accion?: string;
  /** La rama del push, o la rama base del PR */
  rama: string;
  commit: string;
  /** En un PR: su número */
  pr?: number;
  /** En workflow_dispatch: las entradas */
  entradas?: Record<string, string>;
  /** En schedule: el cron que la disparó */
  cron?: string;
  estado: 'ok' | 'falla' | 'cancelado' | 'esperando';
  jobs: JobEjecucion[];
  /** Para seguir después de una aprobación: quién la disparó y desde qué rama */
  actor?: string;
  ramaPr?: string;
  /** Un push de una etiqueta: rama es el nombre de la etiqueta */
  tag?: boolean;
  artefactos?: Artefacto[];
  /** Lo que los pasos escribieron en $GITHUB_STEP_SUMMARY */
  resumen?: string[];
  /** Si el archivo no se pudo leer: el error, como «Invalid workflow file» */
  error?: string;
  /** Re-run: el número de intento (1 si es el primero) */
  intento?: number;
  /** Las salidas de los workflows reutilizables que llamó, por job */
  salidasLlamadas?: Record<string, Record<string, string>>;
}

/** Lo que un workflow puede cambiar en GitHub con gh y el GITHUB_TOKEN */
export interface Efectos {
  crearIssue?: (titulo: string, cuerpo: string, etiquetas: string[]) => number;
  crearRelease?: (tag: string, titulo: string, notas: boolean) => string | null;
}

export interface Disparo {
  actor: string;
  repositorio: string;
  pr?: number;
  accion?: string;
  /** Para los filtros por ruta: el commit anterior de la rama (push) o la rama base (PR) */
  antes?: string;
  entradas?: Record<string, string>;
  cron?: string;
  efectos?: Efectos;
  /** En un PR: la rama con los cambios (head) */
  ramaPr?: string;
  /** Un push de una etiqueta (rama es el nombre de la etiqueta) */
  esTag?: boolean;
}

const CARPETA = '.github/workflows/';
const esWorkflow = (n: string) => n.startsWith(CARPETA) && /\.ya?ml$/.test(n) && !n.slice(CARPETA.length).includes('/');

/** Escapa lo que es especial en una expresión regular, salvo el asterisco (comodín) */
const literal = (t: string) => t.replace(/[.+?^$()|[\]\\{}]/g, '\\$&');

/** Un patrón de rama o ruta de GitHub: * no cruza «/», ** sí */
function patron(p: string): RegExp {
  return new RegExp(`^${literal(p).replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}$`);
}
const encaja = (texto: string, p: string) => patron(p).test(texto);

/** Una lista con negaciones («!docs/**»): gana el último patrón que encaja */
function filtra(texto: string, patrones: string[]): boolean {
  let r = false;
  for (const p of patrones) {
    if (p.startsWith('!')) { if (encaja(texto, p.slice(1))) r = false; } else if (encaja(texto, p)) r = true;
  }
  return r;
}

function ancestrosDe(srv: Repo, id: string): Set<string> {
  const r = new Set<string>();
  const pila = [id];
  while (pila.length) { const x = pila.pop()!; if (r.has(x) || !srv.commits[x]) continue; r.add(x); pila.push(...srv.commits[x].padres); }
  return r;
}

/** Archivos que cambian entre dos commits (o respecto del padre, si no hay «antes») */
export function cambiados(srv: Repo, antes: string | undefined, commit: string): string[] {
  let base = antes;
  if (base && !ancestrosDe(srv, commit).has(base)) {
    // Un PR: desde el ancestro común con la rama base
    const deBase = ancestrosDe(srv, base);
    base = [...ancestrosDe(srv, commit)].filter((x) => deBase.has(x)).sort((a, b) => srv.commits[b].orden - srv.commits[a].orden)[0];
  }
  base ??= srv.commits[commit]?.padres[0];
  const a = base ? srv.commits[base]?.arbol ?? {} : {};
  const b = srv.commits[commit]?.arbol ?? {};
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((n) => a[n] !== b[n]).sort();
}

function corre(d: Disparador, evento: string, rama: string, rutas: () => string[], accion?: string, esTag = false): boolean {
  if (evento.startsWith('pull_request')) {
    const tipos = d.tipos ?? ['opened', 'synchronize', 'reopened'];
    if (!tipos.includes(accion ?? 'opened')) return false;
  }
  // Como GitHub: con solo filtros de rama, las etiquetas no lo disparan; con solo filtros de etiqueta, las ramas no
  const deRamas = !!(d.ramas || d.ramasFuera), deTags = !!(d.tags || d.tagsFuera);
  if (esTag) {
    if (deRamas && !deTags) return false;
    if (d.tags && !filtra(rama, d.tags)) return false;
    if (d.tagsFuera && filtra(rama, d.tagsFuera)) return false;
    return true; // los filtros de rutas no cuentan para las etiquetas
  }
  if (deTags && !deRamas) return false;
  if (d.ramas && !filtra(rama, d.ramas)) return false;
  if (d.ramasFuera && filtra(rama, d.ramasFuera)) return false;
  if (d.rutas && !rutas().some((r) => filtra(r, d.rutas!))) return false;
  if (d.rutasFuera && rutas().every((r) => filtra(r, d.rutasFuera!))) return false;
  return true;
}

/** Una huella corta y estable de un texto (para hashFiles y las claves de caché) */
function huella(t: string): string {
  let h1 = 0x811c9dc5, h2 = 0x1b873593;
  for (let i = 0; i < t.length; i++) { h1 = Math.imul(h1 ^ t.charCodeAt(i), 16777619) >>> 0; h2 = Math.imul(h2 ^ t.charCodeAt(i), 2246822519) >>> 0; }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(4);
}

/** Etiquetas HTML que deben cerrarse; html-validate se queja si una queda abierta */
const CON_CIERRE = ['html', 'head', 'body', 'main', 'header', 'footer', 'nav', 'section', 'article', 'div', 'p', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'a', 'span', 'strong', 'em', 'title', 'table', 'tr', 'td', 'th'];

/** Los archivos de la carpeta de trabajo que encajan con un patrón (o están dentro de esa carpeta) */
function elegir(ws: Archivos, p: string): string[] {
  const limpio = p.replace(/^\.\//, '').replace(/\/$/, '');
  if (limpio === '.' || limpio === '') return Object.keys(ws).sort();
  return Object.keys(ws).filter((n) => encaja(n, limpio) || n.startsWith(`${limpio}/`)).sort();
}

/** html-validate simulado: etiquetas sin cerrar o cerradas de más, archivo por archivo */
function validarHtml(archivos: Archivos, patrones: string[]): { log: string[]; ok: boolean } {
  const elegidos = [...new Set(patrones.flatMap((p) => elegir(archivos, p)))].filter((n) => n.endsWith('.html')).sort();
  if (!elegidos.length) return { ok: false, log: [`No files matching patterns: ${patrones.join(' ')}`] };
  const log: string[] = [];
  const reglas = new Set<string>();
  let errores = 0;
  for (const n of elegidos) {
    const propios: string[] = [];
    archivos[n].split('\n').forEach((linea, i) => {
      for (const t of CON_CIERRE) {
        const abre = (linea.match(new RegExp(`<${t}(\\s[^>]*)?>`, 'gi')) ?? []).length;
        const cierra = (linea.match(new RegExp(`</${t}>`, 'gi')) ?? []).length;
        // Como html-validate 11: la columna apunta al nombre de la etiqueta
        if (abre > cierra) { propios.push(`  ${i + 1}:${linea.toLowerCase().indexOf(`<${t}`) + 2}  error  Element <${t}> is implicitly closed by document ending  no-implicit-close`); reglas.add('no-implicit-close'); }
        if (cierra > abre) { propios.push(`  ${i + 1}:${linea.toLowerCase().indexOf(`</${t}`) + 3}  error  Stray end tag '</${t}>'  close-order`); reglas.add('close-order'); }
      }
    });
    if (propios.length) { log.push(`/home/runner/work/recetario/recetario/${n}`, ...propios, ''); errores += propios.length; }
  }
  if (!errores) return { ok: true, log: [] };
  log.push(`✖ ${errores} problem${errores === 1 ? '' : 's'} (${errores} error${errores === 1 ? '' : 's'}, 0 warnings)`, '', 'More information:', ...[...reglas].map((r) => `  https://html-validate.org/rules/${r}.html`));
  return { ok: false, log };
}

/** La dirección de GitHub Pages de un repositorio: https://dueño.github.io/repo/ */
export const paginaDe = (repositorio: string) => `https://${repositorio.split('/')[0]}.github.io/${repositorio.split('/')[1]}/`;

/** Acciones que el runner simulado conoce, con sus versiones */
const ACCIONES: Record<string, string[]> = {
  'actions/checkout': ['v4', 'v5', 'v6'],
  'actions/setup-node': ['v4', 'v5', 'v6'],
  'actions/configure-pages': ['v5', 'v6'],
  'actions/upload-pages-artifact': ['v3', 'v4', 'v5'],
  'actions/deploy-pages': ['v4', 'v5'],
  'actions/upload-artifact': ['v4'],
  'actions/download-artifact': ['v4', 'v5'],
  'actions/cache': ['v4'],
};
/** SHA de cada versión: para fijar una acción por commit, como recomienda GitHub */
export const SHA_ACCIONES: Record<string, string> = {
  'actions/checkout@v5': '08c6903cd8c0fde910a37f88322edcfb5dd907a8',
  'actions/checkout@v4': '11bd71901bbe5b1630ceea73d27597364c9af683',
  'actions/setup-node@v5': 'a0853c24544627f65ddf259abe73b1d18a591444',
  'actions/setup-node@v4': '49933ea5288caeca8642d1e84afbd3f7d6820020',
  'actions/upload-artifact@v4': 'ea165f8d65b6e75b540449e92b4886f43607fa02',
  'actions/download-artifact@v5': '634f93cb2916e3fdff6788551b99b062d0335ce0',
  'actions/cache@v4': '0057852bfaa89a56745cba8c7296529d2fc39830',
};
/** Acciones de terceros que existen (en el simulador) pero conviene fijar por SHA */
const DE_TERCEROS: Record<string, string[]> = {
  'peaceiris/actions-gh-pages': ['v4'],
  'cloudflare/wrangler-action': ['v3', 'v4'],
  'JamesIves/github-pages-deploy-action': ['v4'],
};

interface EstadoJobEnCurso {
  ws: Archivos | null;
  env: Record<string, string>;
  /** Valores que nunca se muestran en el log */
  ocultos: string[];
  pasos: Record<string, { outputs: Record<string, string>; outcome: string; conclusion: string }>;
  node: string;
  cacheNpm: boolean;
  guardarCache: string[];
  resumen: string[];
}

interface Ambiente {
  srv: Repo;
  d: Disparo & { evento: string; rama: string; commit: string };
  permisos: Permisos;
  ejecucion: Ejecucion;
  contextos: Record<string, Valor>;
}

const TOKEN = 'ghs_' + 'Sim' + 'uladoNoEsUnTokenDeVerdad0';

/** Separa una línea de shell en palabras, con comillas y variables ($X, ${X}) */
function palabras(linea: string, env: Record<string, string>): string[] {
  const r: string[] = [];
  let actual = '', hay = false, i = 0;
  const variable = () => {
    const m = /^\$(\{(\w+)\}|(\w+))/.exec(linea.slice(i));
    if (!m) return false;
    actual += env[m[2] ?? m[3]] ?? '';
    i += m[0].length;
    hay = true;
    return true;
  };
  while (i < linea.length) {
    const c = linea[i];
    if (/\s/.test(c)) { if (hay) { r.push(actual); actual = ''; hay = false; } i++; continue; }
    if (c === "'") { const f = linea.indexOf("'", i + 1); actual += linea.slice(i + 1, f < 0 ? undefined : f); i = f < 0 ? linea.length : f + 1; hay = true; continue; }
    if (c === '"') {
      i++; hay = true;
      while (i < linea.length && linea[i] !== '"') { if (linea[i] === '$' && variable()) continue; actual += linea[i++]; }
      i++;
      continue;
    }
    if (c === '$' && variable()) continue;
    actual += c; i++; hay = true;
  }
  if (hay) r.push(actual);
  return r;
}

const ARCHIVOS_DE_COMANDOS: Record<string, string> = {
  GITHUB_OUTPUT: '/home/runner/work/_temp/_runner_file_commands/set_output',
  GITHUB_ENV: '/home/runner/work/_temp/_runner_file_commands/set_env',
  GITHUB_STEP_SUMMARY: '/home/runner/work/_temp/_runner_file_commands/step_summary',
};

/** Corre una línea de un `run`. Devuelve su log y el código de salida */
/** Parte una línea en comandos unidos por ; && || (sin mirar dentro de comillas ni de { }) */
function separarComandos(t: string): { op: string; texto: string }[] {
  const r: { op: string; texto: string }[] = [];
  let comilla: string | null = null, llaves = 0, actual = '', op = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comilla) { if (c === comilla) comilla = null; actual += c; continue; }
    if (c === '"' || c === "'") { comilla = c; actual += c; continue; }
    if (c === '{' && (i === 0 || /\s/.test(t[i - 1])) && t[i + 1] === ' ') llaves++;
    if (c === '}' && llaves > 0 && (i === t.length - 1 || /[\s;]/.test(t[i + 1]))) llaves--;
    if (!llaves) {
      const dos = t.slice(i, i + 2);
      const sep = dos === '&&' || dos === '||' ? dos : c === ';' ? ';' : null;
      if (sep) { if (actual.trim()) r.push({ op, texto: actual.trim() }); op = sep; actual = ''; i += sep.length - 1; continue; }
    }
    actual += c;
  }
  if (actual.trim()) r.push({ op, texto: actual.trim() });
  return r;
}

function correrLinea(linea: string, st: EstadoJobEnCurso, amb: Ambiente, salidasPaso: Record<string, string>, profundidad = 0): { log: string[]; codigo: number; salir?: boolean } {
  let t = linea.trim();
  if (!t || t.startsWith('#')) return { log: [], codigo: 0 };
  // $(comando): se reemplaza por lo que ese comando escribe
  if (t.includes('$(') && profundidad < 4) {
    let r = '';
    for (let i = 0; i < t.length; i++) {
      if (t[i] === '$' && t[i + 1] === '(') {
        // Hasta el paréntesis que cierra, contando los de adentro
        let prof = 0, k = i + 1;
        for (; k < t.length; k++) { if (t[k] === '(') prof++; else if (t[k] === ')' && --prof === 0) break; }
        r += correrLinea(t.slice(i + 2, k), st, amb, {}, profundidad + 1).log.join('\n').trim();
        i = k;
      } else r += t[i];
    }
    t = r;
  }
  // a && b, a || b, a; b y grupos { a; b; }: de izquierda a derecha, como en bash
  const partes = separarComandos(t);
  if (partes.length > 1 || /^\{.*\}$/s.test(t)) {
    const log: string[] = [];
    let codigo = 0;
    for (const [i, { op, texto }] of partes.entries()) {
      if (i > 0 && ((op === '&&' && codigo !== 0) || (op === '||' && codigo === 0))) continue;
      const grupo = /^\{\s*(.*?);?\s*\}$/s.exec(texto);
      const r = grupo ? correrLinea(grupo[1], st, amb, salidasPaso, profundidad) : correrLinea(texto, st, amb, salidasPaso, profundidad);
      log.push(...r.log);
      codigo = r.codigo;
      if (r.salir) return { log, codigo, salir: true };
    }
    return { log, codigo };
  }
  // Redirección: > archivo, >> archivo, >> "$GITHUB_OUTPUT"
  let destino: { ruta: string; agregar: boolean } | null = null;
  let cmd = t;
  const red = /\s(>>?)\s*(\S+)\s*$/.exec(t);
  if (red) {
    cmd = t.slice(0, red.index);
    const ruta = palabras(red[2], { ...st.env, ...ARCHIVOS_DE_COMANDOS })[0] ?? '';
    destino = { ruta, agregar: red[1] === '>>' };
  }
  const p = palabras(cmd, st.env);
  const ws = st.ws;
  const escribir = (texto: string): { log: string[]; codigo: number } => {
    if (!destino) return { log: texto ? texto.split('\n') : [], codigo: 0 };
    const comando = Object.entries(ARCHIVOS_DE_COMANDOS).find(([, v]) => v === destino!.ruta)?.[0];
    if (comando) {
      for (const l of texto.split('\n')) {
        if (comando === 'GITHUB_STEP_SUMMARY') { st.resumen.push(l); continue; }
        const m = /^([\w-]+)=(.*)$/.exec(l);
        if (!m) continue;
        if (comando === 'GITHUB_OUTPUT') salidasPaso[m[1]] = m[2];
        else st.env[m[1]] = m[2];
      }
      return { log: [], codigo: 0 };
    }
    if (!ws) return { log: [], codigo: 0 };
    const ruta = destino.ruta.replace(/^\.\//, '');
    ws[ruta] = destino.agregar && ws[ruta] !== undefined ? `${ws[ruta]}\n${texto}` : texto;
    return { log: [], codigo: 0 };
  };
  const expandir = (args: string[]) => args.flatMap((a) => (a.includes('*') && ws ? (() => { const r = Object.keys(ws).filter((n) => encaja(n, a.replace(/^\.\//, ''))).sort(); return r.length ? r : [a]; })() : [a]));
  switch (p[0]) {
    case 'echo': {
      const a = p.slice(1);
      if (a[0] === '-n' || a[0] === '-e') a.shift();
      const texto = a.join(' ');
      // Comandos de workflow: ::error::, ::warning::, ::notice:: y ::add-mask::
      const wc = destino ? null : /^::(error|warning|notice|add-mask)(?: [^:]*)?::(.*)$/.exec(texto);
      if (wc) {
        if (wc[1] === 'add-mask') { st.ocultos.push(wc[2]); return { log: [], codigo: 0 }; }
        return { log: [`${wc[1][0].toUpperCase()}${wc[1].slice(1)}: ${wc[2]}`], codigo: 0 };
      }
      return escribir(texto);
    }
    case 'printf': return escribir((p[1] ?? '').replace(/\\n/g, '\n').replace(/%s/g, () => p[2] ?? ''));
    case 'true': case ':': return { log: [], codigo: 0 };
    case 'test': case '[': {
      const a = p.slice(1).filter((x) => x !== ']');
      if (a[0] === '-n') return { log: [], codigo: a[1] ? 0 : 1 };
      if (a[0] === '-z') return { log: [], codigo: a[1] ? 1 : 0 };
      if (a[0] === '-f') return { log: [], codigo: ws && a[1] !== undefined && ws[a[1].replace(/^\.\//, '')] !== undefined ? 0 : 1 };
      if (a[1] === '=' || a[1] === '==') return { log: [], codigo: a[0] === a[2] ? 0 : 1 };
      if (a[1] === '!=') return { log: [], codigo: a[0] !== a[2] ? 0 : 1 };
      // test "$X" (sin -n): verdadero si no está vacío
      if (a.length === 1) return { log: [], codigo: a[0] ? 0 : 1 };
      return { log: [`test: ${a.join(' ')}: el simulador entiende -n, -z, -f, = y !=`], codigo: 2 };
    }
    case 'false': return { log: [], codigo: 1 };
    case 'exit': return { log: [], codigo: Number(p[1] ?? 0), salir: true };
    case 'pwd': return escribir(`/home/runner/work/${amb.d.repositorio.split('/')[1]}/${amb.d.repositorio.split('/')[1]}`);
    case 'date': return escribir('Mon Dec 14 06:00:03 UTC 2026');
    case 'whoami': return escribir('runner');
    case 'env': case 'printenv': return escribir(Object.entries(st.env).filter(([k]) => !k.startsWith('GITHUB_') || k === 'GITHUB_SHA').map(([k, v]) => `${k}=${v}`).join('\n'));
    case 'mkdir': return { log: [], codigo: 0 };
    case 'touch': { if (ws) for (const a of p.slice(1)) ws[a] ??= ''; return { log: [], codigo: 0 }; }
    case 'ls': {
      if (!ws) return { log: [], codigo: 0 };
      const dir = p.slice(1).find((x) => !x.startsWith('-'))?.replace(/\/$/, '');
      const dentro = Object.keys(ws).filter((n) => !dir || n.startsWith(`${dir}/`)).map((n) => (dir ? n.slice(dir.length + 1) : n)).filter((n) => p.includes('-a') || !n.startsWith('.'));
      if (dir && !dentro.length) return { log: [`ls: cannot access '${dir}': No such file or directory`], codigo: 2 };
      return escribir([...new Set(dentro.map((n) => n.split('/')[0]))].sort().join('\n'));
    }
    case 'cat': {
      const n = p[1];
      if (!ws || ws[n] === undefined) return { log: [`cat: ${n}: No such file or directory`], codigo: 1 };
      return escribir(ws[n]);
    }
    case 'cp': {
      if (!ws) return { log: [], codigo: 0 };
      const recursivo = p.some((x) => /^-\w*r/i.test(x));
      const args = expandir(p.slice(1).filter((x) => !x.startsWith('-')));
      if (args.length < 2) return { log: ['cp: missing destination file operand'], codigo: 1 };
      const dest = args.pop()!.replace(/^\.\//, '');
      const destDir = dest.replace(/\/$/, '');
      const esDir = dest.endsWith('/') || args.length > 1 || Object.keys(ws).some((n) => n.startsWith(`${destDir}/`));
      for (const a0 of args) {
        const a = a0.replace(/^\.\//, '').replace(/\/$/, '');
        if (ws[a] !== undefined) { ws[esDir ? `${destDir}/${a.split('/').pop()}` : destDir] = ws[a]; continue; }
        const dentro = Object.keys(ws).filter((n) => n.startsWith(`${a}/`));
        if (!dentro.length) return { log: [`cp: cannot stat '${a0}': No such file or directory`], codigo: 1 };
        if (!recursivo) return { log: [`cp: -r not specified; omitting directory '${a0}'`], codigo: 1 };
        const base = esDir ? `${destDir}/${a.split('/').pop()}` : destDir;
        for (const n of dentro) ws[`${base}/${n.slice(a.length + 1)}`] = ws[n];
      }
      return { log: [], codigo: 0 };
    }
    case 'node': {
      if (p[1] === '--version' || p[1] === '-v') return escribir(st.node);
      // node -p "require('./package.json').version": leer un campo de un JSON
      const req = /^require\(['"]\.\/([^'"]+)['"]\)\.([\w.]+)$/.exec(p[2] ?? '');
      if ((p[1] === '-p' || p[1] === '--print') && req) {
        if (!ws || ws[req[1]] === undefined) return { log: [`Error: Cannot find module './${req[1]}'`], codigo: 1 };
        try {
          let v: unknown = JSON.parse(ws[req[1]]);
          for (const k of req[2].split('.')) v = (v as Record<string, unknown>)?.[k];
          return escribir(v === undefined ? 'undefined' : typeof v === 'string' ? v : JSON.stringify(v));
        } catch { return { log: [`SyntaxError: ${req[1]}: Unexpected token`], codigo: 1 }; }
      }
      return { log: ['node: este runner simulado solo responde a node --version'], codigo: 1 };
    }
    case 'npm': return npm(p.slice(1), st, amb, salidasPaso, profundidad, escribir);
    case 'npx': {
      if (p[1] === 'html-validate') return htmlValidate(p.slice(2), st);
      if (p[1] === 'linkinator') return linkinator(p.slice(2), st);
      return { log: [`npm error could not determine executable to run: ${p[1] ?? ''}`], codigo: 1 };
    }
    case 'linkinator':
    case 'html-validate': return { log: [`/home/runner/work/_temp/script.sh: line 1: ${p[0]}: command not found`, 'Hint: los programas de npm se corren con npx, o desde un script de package.json.'], codigo: 127 };
    case 'gh': return gh(p.slice(1), st, amb, escribir);
    default: return { log: [`/home/runner/work/_temp/script.sh: line 1: ${p[0]}: command not found`], codigo: 127 };
  }
}

function htmlValidate(args: string[], st: EstadoJobEnCurso) {
  if (!st.ws) return { log: [`No files matching patterns: ${args.join(' ')}`, 'Hint: the workspace is empty. Did you forget actions/checkout?'], codigo: 1 };
  const r = validarHtml(st.ws, args);
  return { log: r.log, codigo: r.ok ? 0 : 1 };
}

/** linkinator simulado: sigue los enlaces locales (href y src) desde index.html y avisa de los que no existen */
function linkinator(args: string[], st: EstadoJobEnCurso) {
  if (!st.ws) return { log: ['ERROR: no se encontró nada que revisar. Hint: the workspace is empty. Did you forget actions/checkout?'], codigo: 1 };
  const ws = st.ws;
  const carpeta = (args.find((a) => !a.startsWith('-')) ?? '.').replace(/^\.\/?/, '').replace(/\/$/, '');
  const recursivo = args.includes('--recurse') || args.includes('-r');
  const raiz = carpeta ? `${carpeta}/` : '';
  // Como linkinator 8: rutas relativas a la carpeta revisada, y «broken links» aunque sea uno
  const inicio = `${raiz}index.html`;
  if (!(inicio in ws)) return { log: [`→ crawling ${carpeta || '.'}`, `[404] ${carpeta || '.'}`, 'ERROR: Detected 1 broken links. Scanned 1 links in 0.05 seconds.'], codigo: 1 };
  const log = [`→ crawling ${carpeta || '.'}`, `[200] ${carpeta || '.'}`];
  const vistos = new Set([inicio]);
  const cola = [inicio];
  let rotos = 0, total = 1;
  while (cola.length) {
    const pagina = cola.shift()!;
    const dir = pagina.includes('/') ? pagina.slice(0, pagina.lastIndexOf('/') + 1) : '';
    for (const m of ws[pagina].matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
      const destino = m[1];
      if (/^[a-z]+:/i.test(destino)) continue; // externos (https:, mailto:): no se revisan en este simulador
      const partes: string[] = [];
      for (const x of (destino.startsWith('/') ? raiz + destino.slice(1) : dir + destino).split('/')) { if (x === '..') partes.pop(); else if (x && x !== '.') partes.push(x); }
      let ruta = partes.join('/');
      if (!ruta || ruta.endsWith('/') || (!(ruta in ws) && `${ruta}/index.html` in ws)) ruta = `${ruta ? `${ruta}/` : ''}index.html`.replace('//', '/');
      if (vistos.has(ruta)) continue;
      vistos.add(ruta);
      total++;
      const existe = ruta in ws;
      log.push(`[${existe ? 200 : 404}] ${ruta.slice(raiz.length)}`);
      if (!existe) rotos++;
      else if (recursivo && ruta.endsWith('.html')) cola.push(ruta);
    }
  }
  const tiempo = (0.05 + total * 0.03).toFixed(2);
  if (rotos) return { log: [...log, `ERROR: Detected ${rotos} broken links. Scanned ${total} links in ${tiempo} seconds.`], codigo: 1 };
  return { log: [...log, `✓ Successfully scanned ${total} links in ${tiempo} seconds.`], codigo: 0 };
}

function paquete(st: EstadoJobEnCurso): { scripts?: Record<string, string>; engines?: { node?: string }; name?: string; version?: string; devDependencies?: Record<string, string> } | null {
  if (!st.ws?.['package.json']) return null;
  try { return JSON.parse(st.ws['package.json']); } catch { return null; }
}

function npm(args: string[], st: EstadoJobEnCurso, amb: Ambiente, salidas: Record<string, string>, profundidad: number, escribir: (t: string) => { log: string[]; codigo: number }) {
  const pkg = paquete(st);
  const sub = args[0];
  if (!pkg) return { log: ['npm error code ENOENT', 'npm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open \'/home/runner/work/package.json\''], codigo: 254 };
  if (sub === 'ci' || sub === 'install' || sub === 'i') {
    if (sub === 'ci' && !st.ws?.['package-lock.json']) return { log: ['npm error code EUSAGE', 'npm error The `npm ci` command can only install with an existing package-lock.json.'], codigo: 1 };
    const pide = /(\d+)/.exec(pkg.engines?.node ?? '')?.[1];
    const tengo = /v(\d+)/.exec(st.node)![1];
    if (pide && /engine-strict\s*=\s*true/.test(st.ws?.['.npmrc'] ?? '') && Number(tengo) < Number(pide)) {
      return { log: ['npm error code EBADENGINE', `npm error engine Unsupported engine`, `npm error engine Not compatible with your version of node/npm: ${pkg.name ?? 'recetario'}@${pkg.version ?? '1.0.0'}`, `npm error notsup Required: {"node":"${pkg.engines!.node}"}`, `npm error notsup Actual:   {"npm":"10.9.2","node":"${st.node}"}`], codigo: 1 };
    }
    const n = Object.keys(pkg.devDependencies ?? {}).length * 37 + 5;
    return escribir(`\nadded ${n} packages, and audited ${n + 1} packages in ${st.cacheNpm ? 2 : 11}s\n\nfound 0 vulnerabilities`);
  }
  const script = sub === 'test' ? 'test' : sub === 'run' ? args[1] : sub === 'start' ? 'start' : null;
  if (!script) return { log: [`npm error unknown command: ${sub}`], codigo: 1 };
  const cuerpo = pkg.scripts?.[script];
  if (!cuerpo) return { log: [`npm error Missing script: "${script}"`, 'npm error', 'npm error To see a list of scripts, run:', 'npm error   npm run'], codigo: 1 };
  if (profundidad > 3) return { log: ['npm error demasiados scripts anidados'], codigo: 1 };
  const log = ['', `> ${pkg.name ?? 'recetario'}@${pkg.version ?? '1.0.0'} ${script}`, `> ${cuerpo}`, ''];
  // Dentro de un script, los programas de node_modules/.bin se llaman sin npx
  const r = correrLinea(cuerpo.replace(/(^|&& )(html-validate|linkinator)\b/g, '$1npx $2'), st, amb, salidas, profundidad + 1);
  return { log: [...log, ...r.log], codigo: r.codigo };
}

/** gh dentro del runner: necesita GH_TOKEN y que el GITHUB_TOKEN tenga el permiso */
function gh(args: string[], st: EstadoJobEnCurso, amb: Ambiente, escribir: (t: string) => { log: string[]; codigo: number }) {
  if (!st.env.GH_TOKEN && !st.env.GITHUB_TOKEN) {
    return { log: ['gh: To use GitHub CLI in a GitHub Actions workflow, set the GH_TOKEN environment variable. Example:', '  env:', '    GH_TOKEN: ${{ github.token }}'], codigo: 4 };
  }
  const opcion = (...n: string[]) => { const i = args.findIndex((a) => n.includes(a)); return i >= 0 ? args[i + 1] : undefined; };
  const api = `https://api.github.com/repos/${amb.d.repositorio}`;
  const necesita = (permiso: string, ruta: string) => (amb.permisos[permiso] === 'write' ? null : { log: [`HTTP 403: Resource not accessible by integration (${api}/${ruta})`], codigo: 1 });
  const [grupo, accion] = args;
  if (grupo === 'issue' && accion === 'create') {
    const no = necesita('issues', 'issues'); if (no) return no;
    const titulo = opcion('--title', '-t') ?? 'Issue';
    const etiquetas = args.flatMap((a, i) => (a === '--label' || a === '-l' ? [args[i + 1]] : []));
    const n = amb.d.efectos?.crearIssue?.(titulo, opcion('--body', '-b') ?? '', etiquetas) ?? 1;
    return escribir(`https://github.com/${amb.d.repositorio}/issues/${n}`);
  }
  if (grupo === 'issue' && accion === 'comment') {
    const no = necesita('issues', `issues/${args[2]}/comments`); if (no) return no;
    return escribir(`https://github.com/${amb.d.repositorio}/issues/${args[2]}#issuecomment-1`);
  }
  if (grupo === 'pr' && accion === 'comment') {
    const no = necesita('pull-requests', `issues/${args[2]}/comments`); if (no) return no;
    return escribir(`https://github.com/${amb.d.repositorio}/pull/${args[2]}#issuecomment-1`);
  }
  if (grupo === 'label' && accion === 'create') {
    const no = necesita('issues', 'labels'); if (no) return no;
    return escribir(`✓ Label "${args[2]}" created in ${amb.d.repositorio}`);
  }
  if (grupo === 'release' && accion === 'create') {
    const no = necesita('contents', 'releases'); if (no) return no;
    const tag = args[2];
    const r = amb.d.efectos?.crearRelease?.(tag, opcion('--title', '-t') ?? tag, args.includes('--generate-notes'));
    if (r === null) return { log: [`HTTP 422: Validation Failed (${api}/releases)`, 'Release.tag_name already exists'], codigo: 1 };
    return escribir(`https://github.com/${amb.d.repositorio}/releases/tag/${tag}`);
  }
  if (grupo === 'issue' && accion === 'list') return escribir((amb.srv.issues ?? []).filter((i) => i.estado === 'abierto').map((i) => `${i.n}\tOPEN\t${i.titulo}`).join('\n'));
  return { log: [`gh ${args.slice(0, 2).join(' ')}: este runner simulado no lo conoce`], codigo: 1 };
}

/** Oculta los secretos en una línea del log, como GitHub */
const ocultar = (l: string, ocultos: string[]) => ocultos.filter((x) => x.length >= 3).reduce((t, x) => t.split(x).join('***'), l);

function etiquetaPermiso(p: string) {
  return p.split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join('');
}

function correrJob(j: JobDef, matriz: Record<string, string> | undefined, arbol: Archivos, amb: Ambiente, needsCtx: Record<string, Valor>, wf: Workflow): JobEjecucion {
  const nombreBase = j.nombre ?? j.id;
  const ctxBase: Record<string, Valor> = { ...amb.contextos, matrix: matriz ?? {}, needs: needsCtx, steps: {} };
  const ent = (fallo = false): Entorno => ({ contextos: ctxBase, fallo, hashFiles: (ps) => (st.ws ? huella(ps.flatMap((x) => elegir(st.ws!, x)).map((n) => st.ws![n]).join('\n')) : '') });
  const st: EstadoJobEnCurso = { ws: null, env: {}, ocultos: [TOKEN, ...Object.values((amb.contextos.secrets ?? {}) as Record<string, string>)], pasos: {}, node: 'v20.19.5', cacheNpm: false, guardarCache: [], resumen: [] };
  const nombre = matriz && !nombreBase.includes('${{') ? `${nombreBase} (${Object.values(matriz).join(', ')})` : interpolar(nombreBase, ent());
  const runsOn = interpolar(j.runsOn, ent());
  const clave = matriz ? `${j.id} (${Object.values(matriz).join(', ')})` : j.id;
  // El entorno del job: el de GitHub, el del workflow y el del job (el más cercano gana)
  const base: Record<string, string> = {
    CI: 'true', GITHUB_ACTIONS: 'true', GITHUB_SHA: amb.d.commit, GITHUB_REF: aTexto((amb.contextos.github as Record<string, Valor>).ref), GITHUB_REF_NAME: aTexto((amb.contextos.github as Record<string, Valor>).ref_name),
    GITHUB_EVENT_NAME: amb.d.evento, GITHUB_ACTOR: amb.d.actor, GITHUB_REPOSITORY: amb.d.repositorio, GITHUB_RUN_NUMBER: String(amb.ejecucion.numero),
    RUNNER_OS: runsOn.startsWith('windows') ? 'Windows' : runsOn.startsWith('macos') ? 'macOS' : 'Linux', ...ARCHIVOS_DE_COMANDOS,
  };
  const envWf: Record<string, string> = {};
  for (const [k, v] of Object.entries(wf.env)) envWf[k] = interpolar(v, { contextos: { ...ctxBase, env: { ...envWf } } });
  const envJob: Record<string, string> = { ...envWf };
  for (const [k, v] of Object.entries(j.env)) envJob[k] = interpolar(v, { contextos: { ...ctxBase, env: { ...envJob } } });
  st.env = { ...base, ...envJob };
  const permisos = amb.permisos;
  const lineasPermisos = Object.entries(permisos).filter(([, v]) => v !== 'none').map(([k, v]) => `  ${etiquetaPermiso(k)}: ${v}`);
  const pasos: PasoEjecucion[] = [{
    nombre: 'Set up job', estado: 'ok', segundos: 1,
    log: [`Runner: ${runsOn}`, `Job: ${clave}`, ...(matriz ? [`Matrix: ${Object.entries(matriz).map(([k, v]) => `${k}=${v}`).join(', ')}`] : []), 'GITHUB_TOKEN Permissions', ...lineasPermisos, '  Metadata: read'],
  }];
  const posteriores: PasoEjecucion[] = [];
  // Los pasos del job, o los de una acción composite (con sus propios steps e inputs)
  interface Alcance { pasos: EstadoJobEnCurso['pasos']; inputs?: Record<string, string>; fallo: boolean; nivel: number }
  const delJob: Alcance = { pasos: st.pasos, fallo: false, nivel: 0 };
  const correrPaso = (p: PasoDef, al: Alcance): PasoEjecucion => {
    const ctx = (): Entorno => ({ ...ent(al.fallo), contextos: { ...ctxBase, env: { ...envJob, ...Object.fromEntries(Object.entries(st.env).filter(([k]) => !(k in base))) }, steps: al.pasos as unknown as Valor, ...(al.inputs ? { inputs: al.inputs } : {}) } });
    const nombrePaso = interpolar(p.nombre ?? (p.uses ? `Run ${p.uses}` : `Run ${p.run!.split('\n')[0]}`), ctx());
    if (!condicion(p.si, ctx())) {
      if (p.id) al.pasos[p.id] = { outputs: {}, outcome: 'skipped', conclusion: 'skipped' };
      return { nombre: nombrePaso, estado: 'saltado', log: [], segundos: 0 };
    }
    const envPaso: Record<string, string> = {};
    for (const [k, v] of Object.entries(p.env)) envPaso[k] = interpolar(v, ctx());
    const envAntes = { ...st.env };
    st.env = { ...st.env, ...envPaso };
    const log: string[] = [];
    let ok = true;
    let segundos = 1;
    const salidas: Record<string, string> = {};
    const con: Record<string, string> = {};
    for (const [k, v] of Object.entries(p.con)) con[k] = interpolar(v, ctx());
    if (p.uses?.startsWith('./')) {
      // Una acción propia, en una carpeta del repositorio (hace falta el checkout antes)
      const dir = p.uses.replace(/^\.\//, '').replace(/\/$/, '');
      const carpeta = `/home/runner/work/${amb.d.repositorio.split('/')[1]}/${amb.d.repositorio.split('/')[1]}`;
      const fuente = st.ws?.[`${dir}/action.yml`] ?? st.ws?.[`${dir}/action.yaml`];
      log.push(`Run ${p.uses}`);
      if (Object.keys(con).length) log.push('  with:', ...Object.entries(con).map(([k, v]) => `    ${k}: ${v}`));
      if (fuente === undefined) {
        log.push(`Error: Can't find 'action.yml', 'action.yaml' or 'Dockerfile' under '${carpeta}/${dir}'. Did you forget to run actions/checkout before running your local action?`);
        ok = false;
      } else {
        const { accion: ac, problemas } = leerAccion(fuente);
        if (!ac) { log.push(...problemas.map((x) => `Error: ${carpeta}/${dir}/action.yml (Line: ${x.linea}): ${x.mensaje}`)); ok = false; }
        else if (al.nivel >= 3) { log.push('Error: demasiadas acciones anidadas'); ok = false; }
        else {
          const sobran = Object.keys(con).filter((k) => !(k in ac.entradas));
          if (sobran.length) log.push(`Warning: Unexpected input(s) '${sobran.join("', '")}', valid inputs are [${Object.keys(ac.entradas).map((k) => `'${k}'`).join(', ')}]`);
          const inputs = Object.fromEntries(Object.entries(ac.entradas).map(([k, v]) => [k, con[k] ?? v.defecto ?? '']));
          const propio: Alcance = { pasos: {}, inputs, fallo: false, nivel: al.nivel + 1 };
          for (const sub of ac.pasos) {
            const r = correrPaso(sub, propio);
            if (r.estado === 'saltado') continue;
            log.push(...r.log);
            segundos += r.segundos;
          }
          ok = !propio.fallo;
          const ctxAc: Entorno = { contextos: { ...ctxBase, steps: propio.pasos as unknown as Valor, inputs } };
          for (const [k, v] of Object.entries(ac.salidas)) salidas[k] = interpolar(v, ctxAc);
        }
      }
    } else if (p.uses) {
      const [accion, version] = p.uses.split('@');
      const versiones = ACCIONES[accion] ?? DE_TERCEROS[accion];
      const porSha = /^[0-9a-f]{40}$/.test(version);
      log.push(`Run ${p.uses}`);
      if (Object.keys(con).length) log.push('  with:', ...Object.entries(con).map(([k, v]) => `    ${k}: ${v}`));
      if (!versiones) { log.push(`Error: Unable to resolve action \`${p.uses}\`, repository not found`); ok = false; }
      else if (porSha && !Object.entries(SHA_ACCIONES).some(([k, s]) => k.startsWith(`${accion}@`) && s === version) && ACCIONES[accion]) { log.push(`Error: Unable to resolve action \`${p.uses}\`, unable to find version \`${version}\``); ok = false; }
      else if (!porSha && !versiones.includes(version)) { log.push(`Error: Unable to resolve action \`${p.uses}\`, unable to find version \`${version}\``); ok = false; }
      else if (accion === 'actions/checkout') { st.ws = { ...arbol }; log.push(`Syncing repository: ${amb.d.repositorio}`, `Checking out ${amb.d.commit} (${amb.d.rama})`); }
      else if (accion === 'actions/setup-node') {
        const v = con['node-version'] ?? '20';
        const mayor = /(\d+)/.exec(v)?.[1] ?? '20';
        const completa: Record<string, string> = { 18: '18.20.8', 20: '20.19.5', 22: '22.20.0', 24: '24.11.1' };
        st.node = `v${completa[mayor] ?? `${mayor}.0.0`}`;
        log.push(`Found in cache @ /opt/hostedtoolcache/node/${st.node.slice(1)}/x64`, `Environment details`, `  node: ${st.node}`);
        if (con.cache === 'npm') {
          const clave = `node-cache-Linux-x64-npm-${huella(st.ws?.['package-lock.json'] ?? '')}`;
          if (!st.ws?.['package-lock.json']) { log.push('Error: Dependencies lock file is not found in /home/runner/work. Supported file patterns: package-lock.json,npm-shrinkwrap.json,yarn.lock'); ok = false; }
          else if ((amb.srv.caches ?? []).includes(clave)) { st.cacheNpm = true; log.push(`Cache restored from key: ${clave}`); }
          else { log.push('npm cache is not found'); st.guardarCache.push(clave); }
        }
        segundos = 3;
      } else if (accion === 'actions/cache') {
        const k = con.key ?? '';
        if (!k || !con.path) { log.push(`Error: Input required and not supplied: ${!con.path ? 'path' : 'key'}`); ok = false; }
        else if ((amb.srv.caches ?? []).includes(k)) { log.push(`Cache restored from key: ${k}`); salidas['cache-hit'] = 'true'; st.cacheNpm = true; }
        else { log.push(`Cache not found for input keys: ${k}`); salidas['cache-hit'] = 'false'; st.guardarCache.push(k); }
      } else if (accion === 'actions/configure-pages') {
        if (!amb.srv.pages) {
          log.push('Error: Get Pages site failed. Please verify that the repository has Pages enabled and configured to build using GitHub Actions, or consider exploring the `enablement` parameter for this action. Error: Not Found');
          ok = false;
        } else {
          const url = paginaDe(amb.d.repositorio);
          Object.assign(salidas, { base_url: url.replace(/\/$/, ''), origin: url.replace(/\/[^/]+\/$/, ''), host: url.split('/')[2], base_path: `/${amb.d.repositorio.split('/')[1]}` });
        }
      } else if (accion === 'actions/upload-artifact' || accion === 'actions/upload-pages-artifact') {
        const paraPages = accion === 'actions/upload-pages-artifact';
        const nombreA = con.name ?? (paraPages ? 'github-pages' : 'artifact');
        const rutas = (con.path ?? (paraPages ? '_site/' : '')).split('\n').map((x) => x.trim()).filter(Boolean);
        // upload-pages-artifact deja afuera .git, .github y (desde la v4) los archivos ocultos
        const oculto = (n: string) => n.split('/').some((x) => x.startsWith('.'));
        const elegidos = st.ws ? [...new Set(rutas.flatMap((r) => elegir(st.ws!, r)))].filter((n) => !n.startsWith('.git/') && !(paraPages && oculto(n.slice(rutas[0].replace(/^\.\/?/, '').replace(/\/$/, '').length)))) : [];
        if (paraPages && rutas.length === 1 && st.ws && !Object.keys(st.ws).some((n) => n.startsWith(rutas[0].replace(/^\.\//, '').replace(/\/$/, '') + '/')) && !['.', './'].includes(rutas[0])) {
          log.push(`tar: ${rutas[0].replace(/\/$/, '')}: Cannot open: No such file or directory`, 'tar: Error is not recoverable: exiting now', 'Error: Process completed with exit code 2.');
          ok = false;
        } else
        if (!elegidos.length) {
          const sinArchivos = con['if-no-files-found'] ?? 'warn';
          log.push(`${sinArchivos === 'error' ? 'Error' : 'Warning'}: No files were found with the provided path: ${rutas.join(' ')}. No artifacts will be uploaded.`);
          if (sinArchivos === 'error') ok = false;
        } else if ((amb.ejecucion.artefactos ?? []).some((a) => a.nombre === nombreA)) {
          log.push(`Error: Failed to CreateArtifact: Received non-retryable error: Failed request: (409) Conflict: an artifact with this name already exists on the workflow run`); ok = false;
        } else {
          // Rutas relativas a la carpeta subida, como hace upload-artifact
          const raiz = rutas.length === 1 && !rutas[0].includes('*') && !st.ws![rutas[0]] ? rutas[0].replace(/^\.\//, '').replace(/\/$/, '') : '';
          const archivos: Archivos = {};
          for (const n of elegidos) archivos[raiz && raiz !== '.' ? n.slice(raiz.length + 1) : n] = st.ws![n];
          (amb.ejecucion.artefactos ??= []).push({ nombre: nombreA, job: clave, archivos });
          log.push(`With the provided path, there will be ${elegidos.length} file${elegidos.length === 1 ? '' : 's'} uploaded`, `Artifact ${nombreA} has been successfully uploaded! Final size is ${elegidos.reduce((s, n) => s + st.ws![n].length, 0) + 120} bytes.`);
          segundos = 2;
        }
      } else if (accion === 'actions/download-artifact') {
        const nombreA = con.name;
        const a = (amb.ejecucion.artefactos ?? []).find((x) => x.nombre === nombreA);
        if (!a) { log.push(`Error: Unable to download artifact(s): Artifact not found for name: ${nombreA}`, '        Please ensure that your artifact is not expired and the artifact was uploaded using a compatible version of toolkit/upload-artifact.'); ok = false; }
        else {
          st.ws ??= {};
          const dir = (con.path ?? '').replace(/^\.\//, '').replace(/\/$/, '');
          for (const [n, c] of Object.entries(a.archivos)) st.ws[dir && dir !== '.' ? `${dir}/${n}` : n] = c;
          log.push(`Found artifact: ${nombreA}`, `Artifact download completed successfully. Total of ${Object.keys(a.archivos).length} file(s) downloaded.`);
        }
      } else if (accion === 'actions/deploy-pages') {
        // Como deploy-pages v5: pide id-token y pages, un environment y Pages activado con «GitHub Actions»
        const nombreA = con['artifact_name'] ?? 'github-pages';
        const a = (amb.ejecucion.artefactos ?? []).find((x) => x.nombre === nombreA);
        const fallo = (m: string) => { log.push(`Error: ${m}`); ok = false; };
        if (amb.permisos['id-token'] !== 'write') fallo('Ensure GITHUB_TOKEN has permission "id-token: write".');
        else {
          log.push(`Fetching artifact metadata for "${nombreA}" in this workflow run`);
          if (!a) fallo(`No artifacts named "${nombreA}" were found for this workflow run. Ensure artifacts are uploaded with actions/upload-artifact@v4 or later.`);
          else if (!j.entorno) fallo(`Failed to create deployment (status: 400) with build version ${amb.d.commit}. Responded with: Missing environment. Ensure your workflow's deployment job has an environment. Example:\njobs:\n  deploy:\n    environment:\n      name: github-pages\n      url: \${{ steps.deployment.outputs.page_url }}`);
          else if (!amb.srv.pages) fallo(`Failed to create deployment (status: 404) with build version ${amb.d.commit}. Ensure GitHub Pages has been enabled: https://github.com/${amb.d.repositorio}/settings/pages`);
          else if (amb.permisos.pages !== 'write') fallo(`Failed to create deployment (status: 403) with build version ${amb.d.commit}. Ensure GITHUB_TOKEN has permission "pages: write".`);
          else {
            const url = paginaDe(amb.d.repositorio);
            salidas.page_url = url;
            amb.srv.pages.sitio = { commit: amb.d.commit, archivos: Object.keys(a.archivos).sort() };
            log.push(`Created deployment for ${amb.d.commit}, ID: ${amb.d.commit}`, 'Getting Pages deployment status...', 'Reported success!');
            segundos = 8;
          }
        }
      } else if (accion === 'cloudflare/wrangler-action') {
        // wrangler-action: instala Wrangler y corre el comando (aquí, solo «pages deploy carpeta --project-name=x»)
        const cmd = (con.command ?? 'deploy').trim();
        log.push('🔍 Checking for existing Wrangler installation', '📥 Installing Wrangler', '✅ Wrangler installed', '🚀 Running Wrangler Commands', `$ npx wrangler ${cmd}`, '', ' ⛅️ wrangler 4.173.1', '────────────────────');
        const m = /^pages deploy\s+(\S+)\s+--project-name[= ](\S+)(?:\s+--branch[= ](\S+))?$/.exec(cmd);
        const carpetaPd = m?.[1].replace(/^\.\//, '').replace(/\/$/, '');
        const archivosPd = st.ws && carpetaPd ? Object.keys(st.ws).filter((n) => carpetaPd === '.' || n.startsWith(`${carpetaPd}/`)) : [];
        if (!con.apiToken) { log.push("✘ [ERROR] In a non-interactive environment, it's necessary to set a CLOUDFLARE_API_TOKEN environment variable for wrangler to work. Please go to https://developers.cloudflare.com/fundamentals/api/get-started/create-token/ for instructions on how to create an api token, and assign its value to CLOUDFLARE_API_TOKEN.", '', 'Error: 🚨 Action failed'); ok = false; }
        else if (!m) { log.push(`(este simulador solo entiende «pages deploy carpeta --project-name=nombre»)`, 'Error: 🚨 Action failed'); ok = false; }
        else if (!con.accountId) { log.push(`✘ [ERROR] A request to the Cloudflare API (/accounts//pages/projects/${m[2]}) failed.`, '', 'Error: 🚨 Action failed'); ok = false; }
        else if (!archivosPd.length) { log.push(`✘ [ERROR] ENOENT: no such file or directory, scandir '/home/runner/work/${amb.d.repositorio.split('/')[1]}/${amb.d.repositorio.split('/')[1]}/${carpetaPd}'`, '', 'Error: 🚨 Action failed'); ok = false; }
        else {
          const rama = m[3] ?? (amb.d.pr ? amb.d.ramaPr ?? amb.d.rama : amb.d.rama);
          const produccion = rama === 'main';
          const id = huella(`${amb.d.commit}${rama}${amb.ejecucion.n}`).slice(0, 8);
          const url = `https://${id}.${m[2]}.pages.dev`;
          const alias = produccion ? `https://${m[2]}.pages.dev` : `https://${rama.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}.${m[2]}.pages.dev`;
          log.push(`Uploading... (${archivosPd.length}/${archivosPd.length})`, `✨ Success! Uploaded ${archivosPd.length} files (1.${(archivosPd.length * 7) % 90 + 10} sec)`, '', '🌎 Deploying...', `✨ Deployment complete! Take a peek over at ${url}`, ...(produccion ? [] : [`✨ Deployment alias URL: ${alias}`]), '🏁 Wrangler Action completed');
          Object.assign(salidas, { 'deployment-url': url, 'deployment-alias-url': alias, 'pages-deployment-alias-url': alias, 'pages-environment': produccion ? 'production' : 'preview' });
          // Con gitHubToken (y deployments: write), crea un despliegue en GitHub: environment production o preview
          if (con.gitHubToken && amb.permisos.deployments === 'write') {
            const entornoCf = produccion ? 'production' : 'preview';
            amb.srv.despliegues ??= [];
            if (produccion) for (const x of amb.srv.despliegues) if (x.entorno === entornoCf && x.estado === 'activo') x.estado = 'inactivo';
            amb.srv.despliegues.push({ entorno: entornoCf, commit: amb.d.commit, ref: rama, ejecucion: amb.ejecucion.n, estado: 'activo', url: alias });
          }
          segundos = 9;
        }
      } else log.push(`(simulado) ${accion} terminó bien`);
    } else {
      segundos = 2;
      const lineas = p.run!.split('\n');
      const textoRun = interpolar(p.run!, ctx()).split('\n');
      log.push(`Run ${textoRun[0]}`, ...textoRun.slice(1).map((l) => `  ${l}`));
      if (Object.keys(envPaso).length) log.push('  env:', ...Object.entries(envPaso).map(([k, v]) => `    ${k}: ${v}`));
      for (const l of textoRun) {
        const r = correrLinea(l, st, amb, salidas);
        log.push(...r.log);
        if (r.codigo !== 0) { log.push(`Error: Process completed with exit code ${r.codigo}.`); ok = false; break; }
        if (r.salir) break;
      }
      if (lineas.some((l) => /html-validate|linkinator|npm (test|run)/.test(l))) segundos = 6;
      if (lineas.some((l) => /npm (ci|install)/.test(l))) segundos = st.cacheNpm ? 3 : 12;
    }
    // GITHUB_ENV vale desde el paso siguiente; el env del paso, solo en este
    const nuevos = Object.fromEntries(Object.entries(st.env).filter(([k, v]) => envAntes[k] !== v && !(k in envPaso)));
    st.env = { ...envAntes, ...nuevos };
    const outcome = ok ? 'success' : 'failure';
    if (p.id) al.pasos[p.id] = { outputs: salidas, outcome, conclusion: ok || p.sigueSiFalla ? 'success' : 'failure' };
    if (!ok && !p.sigueSiFalla) al.fallo = true;
    return { nombre: nombrePaso, estado: ok ? 'ok' : 'falla', log: log.map((l) => ocultar(l, st.ocultos)), segundos };
  };
  for (const p of j.pasos) pasos.push(correrPaso(p, delJob));
  const fallo = delJob.fallo;
  // Las cachés se guardan al final, solo si el job terminó bien
  for (const k of st.guardarCache) {
    if (!fallo) { amb.srv.caches = [...new Set([...(amb.srv.caches ?? []), k])]; posteriores.push({ nombre: 'Post cache', estado: 'ok', log: [`Cache saved with key: ${k}`], segundos: 2 }); }
    else posteriores.push({ nombre: 'Post cache', estado: 'saltado', log: [], segundos: 0 });
  }
  pasos.push(...posteriores);
  pasos.push({ nombre: 'Complete job', estado: 'ok', log: ['Cleaning up orphan processes'], segundos: 0 });
  amb.ejecucion.resumen = [...(amb.ejecucion.resumen ?? []), ...st.resumen.map((l) => ocultar(l, st.ocultos))];
  // Las salidas del job; GitHub no deja pasar una salida que contenga un secreto
  const salidasJob: Record<string, string> = {};
  for (const [k, v] of Object.entries(j.salidas)) {
    const valor = interpolar(v, { contextos: { ...ctxBase, steps: st.pasos as unknown as Valor } });
    if (ocultar(valor, st.ocultos) !== valor) { pasos.at(-1)!.log.push(`Warning: Skip output '${k}' since it may contain secret.`); continue; }
    salidasJob[k] = valor;
  }
  return {
    id: j.id, clave, nombre, runsOn, needs: j.needs, estado: fallo ? 'falla' : 'ok', pasos, segundos: pasos.reduce((s, p) => s + p.segundos, 0),
    ...(matriz ? { matriz } : {}), ...(Object.keys(salidasJob).length ? { salidas: salidasJob } : {}),
    ...(j.entorno ? { entorno: j.entorno } : {}),
    ...(j.entornoUrl && !fallo ? { url: interpolar(j.entornoUrl, { contextos: { ...ctxBase, steps: st.pasos as unknown as Valor } }) } : {}),
  };
}

/** Las combinaciones de una matriz, en el orden de GitHub */
export function combinaciones(m: NonNullable<JobDef['matriz']>): Record<string, string>[] {
  let r: Record<string, string>[] = [{}];
  for (const [k, vs] of Object.entries(m.ejes)) r = r.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  if (!Object.keys(m.ejes).length) r = [];
  r = r.filter((c) => !m.excluir.some((x) => Object.entries(x).every(([k, v]) => c[k] === v)));
  for (const inc of m.incluir) {
    const ejes = Object.keys(m.ejes);
    const coincide = r.filter((c) => ejes.filter((k) => k in inc).every((k) => c[k] === inc[k]) && ejes.some((k) => k in inc));
    if (coincide.length && Object.keys(inc).some((k) => !ejes.includes(k))) coincide.forEach((c) => Object.assign(c, inc));
    else r.push({ ...inc });
  }
  return r;
}

/** Los jobs en el orden en que pueden correr: primero los que no necesitan a nadie */
function enOrden(jobs: JobDef[]): JobDef[] {
  const r: JobDef[] = [];
  const pendientes = [...jobs];
  while (pendientes.length) {
    const i = pendientes.findIndex((j) => j.needs.every((n) => r.some((x) => x.id === n)));
    if (i < 0) break;
    r.push(...pendientes.splice(i, 1));
  }
  return r;
}

/** Resultado de un job para needs (si es una matriz, el de todas sus combinaciones) */
const resultado = (hs: JobEjecucion[]) => (hs.some((h) => h.estado === 'falla') ? 'failure' : hs.some((h) => h.estado === 'cancelado') ? 'cancelled' : hs.every((h) => h.estado === 'saltado') ? 'skipped' : 'success');

/** Lo que trae una ejecución que sigue después de revisar un despliegue */
export interface Reanudar { ejecucion: Ejecucion; aprobados: string[]; rechazados: string[]; revisor: string }

export function ejecutarWorkflow(wf: Workflow, archivo: string, srv: Repo, d: Ambiente['d'], n: number, numero: number, previa?: Reanudar): Ejecucion {
  const arbol = srv.commits[d.commit].arbol;
  const ejecucion: Ejecucion = previa?.ejecucion ?? {
    n, numero, workflow: wf.nombre, archivo, evento: d.evento, ...(d.accion ? { accion: d.accion } : {}), rama: d.rama, commit: d.commit,
    ...(d.pr ? { pr: d.pr } : {}), ...(d.entradas ? { entradas: d.entradas } : {}), ...(d.cron ? { cron: d.cron } : {}),
    actor: d.actor, ...(d.ramaPr ? { ramaPr: d.ramaPr } : {}), ...(d.esTag ? { tag: true } : {}),
    estado: 'ok', jobs: [],
  };
  const secretos = { ...(srv.secretos ?? {}), GITHUB_TOKEN: TOKEN };
  // En un PR, GitHub prueba el commit de fusión: refs/pull/N/merge. Una etiqueta: refs/tags/…
  const ref = d.esTag ? `refs/tags/${d.rama}` : d.pr && d.evento.startsWith('pull_request') ? `refs/pull/${d.pr}/merge` : `refs/heads/${d.rama}`;
  const contextos: Record<string, Valor> = {
    github: {
      event_name: d.evento, ref, ref_name: ref.replace(/^refs\/(heads|pull|tags)\//, ''), ref_type: d.esTag ? 'tag' : 'branch', sha: d.commit, actor: d.actor, repository: d.repositorio,
      repository_owner: d.repositorio.split('/')[0], run_number: String(numero), run_id: String(9000000 + n), workflow: wf.nombre, token: TOKEN,
      server_url: 'https://github.com', head_ref: d.pr ? d.ramaPr ?? '' : '', base_ref: d.pr ? d.rama : '',
      event: {
        ...(d.pr ? { number: d.pr, pull_request: { number: d.pr } } : {}), ...(d.accion ? { action: d.accion } : {}),
        ...(d.entradas ? { inputs: d.entradas } : {}), ...(d.cron ? { schedule: d.cron } : {}),
      },
    },
    vars: { ...(srv.variables ?? {}) },
    secrets: secretos,
    inputs: { ...(d.entradas ?? {}) },
    runner: { os: 'Linux', arch: 'X64', temp: '/home/runner/work/_temp' },
    env: {},
  };
  // Si sigue después de una aprobación, lo que ya terminó queda como estaba
  const hechos: JobEjecucion[] = previa ? ejecucion.jobs.filter((h) => h.estado !== 'esperando' && h.estado !== 'pendiente') : [];
  // Los jobs de un id: el mismo, o los del workflow reutilizable que llamó («llamador / llamado»)
  const deJob = (x: string) => hechos.filter((h) => h.id === x || h.id.startsWith(`${x} / `));
  const salidasDe = (x: string, hs: JobEjecucion[]) => ejecucion.salidasLlamadas?.[x] ?? Object.assign({}, ...hs.map((h) => h.salidas ?? {}));
  const sinCorrer = (j: JobDef, estado: EstadoJob, pasos: PasoEjecucion[] = [], extra: Partial<JobEjecucion> = {}): JobEjecucion =>
    ({ id: j.id, clave: j.id, nombre: j.nombre ?? j.id, runsOn: j.runsOn, needs: j.needs, estado, pasos, segundos: 0, ...extra });

  const unJob = (j: JobDef, wfX: Workflow, ctx: Record<string, Valor>, permisosDef?: Permisos): boolean => {
    if (!j.usa && hechos.some((h) => h.id === j.id)) return true; // ya corrió antes de la aprobación
    const previos = j.needs.flatMap(deJob);
    if (previos.some((h) => h.estado === 'esperando' || h.estado === 'pendiente')) { hechos.push(sinCorrer(j, 'pendiente')); return true; }
    const fallo = previos.some((h) => h.estado === 'falla' || h.estado === 'cancelado' || h.estado === 'saltado');
    const needsCtx: Record<string, Valor> = Object.fromEntries(j.needs.map((x) => {
      const hs = deJob(x);
      return [x.split(' / ').pop()!, { result: resultado(hs), outputs: salidasDe(x, hs) }];
    }));
    const sigue = (() => { try { return condicion(j.si, { contextos: { ...ctx, needs: needsCtx }, fallo }); } catch { return false; } })();
    if (!sigue) { hechos.push(sinCorrer(j, 'saltado')); return true; }

    // Un job que llama a un workflow reutilizable: corren los jobs de ese workflow
    if (j.usa) return llamar(j, ctx, needsCtx);

    const permisos: Permisos = j.permisos ?? wfX.permisos ?? permisosDef ?? { contents: 'read', packages: 'read' };
    let ctxJob = ctx;
    const nombreEnt = j.entorno ? interpolar(j.entorno, { contextos: { ...ctx, needs: needsCtx } }) : undefined;
    if (nombreEnt) {
      srv.entornos ??= {};
      const cfg = (srv.entornos[nombreEnt] ??= {});
      const permitido = !cfg.ramas?.length || cfg.ramas.some((p) => encaja(d.rama, p));
      const rechazo = (motivo: string[]) => sinCorrer(j, 'falla', [{ nombre: 'Environment protection rules', estado: 'falla', segundos: 0, log: [...motivo, "The deployment was rejected or didn't satisfy other protection rules."] }], { entorno: nombreEnt });
      if (!permitido) { hechos.push(rechazo([`${d.esTag ? 'Tag' : 'Branch'} "${d.rama}" is not allowed to deploy to ${nombreEnt} due to environment protection rules.`])); return true; }
      if (cfg.revisores?.length && !previa?.aprobados.includes(j.id)) {
        if (previa?.rechazados.includes(j.id)) { hechos.push(rechazo([`${previa.revisor} rejected this deployment.`])); return true; }
        hechos.push(sinCorrer(j, 'esperando', [{ nombre: 'Waiting for review', estado: 'esperando', segundos: 0, log: [`Waiting for review: ${nombreEnt} needs approval to start deploying changes.`, `Reviewers: ${cfg.revisores.join(', ')}`] }], { entorno: nombreEnt }));
        return true;
      }
      // Los secrets y variables del environment pisan a los del repositorio
      ctxJob = { ...ctx, secrets: { ...(ctx.secrets as Record<string, Valor>), ...(cfg.secretos ?? {}) }, vars: { ...(ctx.vars as Record<string, Valor>), ...(cfg.variables ?? {}) } };
    }
    const amb: Ambiente = { srv, d, permisos, ejecucion, contextos: ctxJob };
    const combos = j.matriz ? combinaciones(j.matriz) : [undefined];
    const propios = combos.map((m) => correrJob(j, m, arbol, amb, needsCtx, wfX));
    // fail-fast: si una combinación falla, GitHub cancela las que siguen corriendo
    if (j.matriz && j.failFast && propios.some((h) => h.estado === 'falla')) {
      const primera = Math.min(...propios.filter((h) => h.estado === 'falla').map((h) => h.segundos));
      for (const h of propios) if (h.estado === 'ok' && h.segundos >= primera) {
        h.estado = 'cancelado';
        h.pasos = h.pasos.map((p, i) => (i === h.pasos.length - 1 ? { ...p, log: ['The operation was canceled.'] } : p));
      }
    }
    if (nombreEnt) {
      // El despliegue queda registrado en el environment; el anterior que estaba activo pasa a inactivo
      srv.despliegues ??= [];
      for (const h of propios) {
        const ok = h.estado === 'ok';
        if (ok) for (const x of srv.despliegues) if (x.entorno === nombreEnt && x.estado === 'activo') x.estado = 'inactivo';
        srv.despliegues.push({ entorno: nombreEnt, commit: d.commit, ref: d.rama, ejecucion: ejecucion.n, estado: ok ? 'activo' : 'falla', ...(h.url ? { url: h.url } : {}) });
      }
    }
    hechos.push(...propios);
    return true;
  };

  /** Un workflow reutilizable: sus jobs corren dentro de esta ejecución, como «llamador / llamado» */
  const llamar = (j: JobDef, ctx: Record<string, Valor>, needsCtx: Record<string, Valor>): boolean => {
    const ruta = j.usa!.replace(/^\.\//, '');
    const invalido = (motivo: string) => { ejecucion.error = `Invalid workflow file: ${archivo}#L${j.linea}\nerror parsing called workflow\n"${archivo}"\n-> "${j.usa}"\n: ${motivo}`; return false; };
    if (!j.usa!.startsWith('./')) return invalido('este simulador solo llama a workflows del mismo repositorio (./.github/workflows/…)');
    const texto = arbol[ruta];
    if (texto === undefined) return invalido('failed to fetch workflow: workflow was not found.');
    const { workflow: llamado, problemas } = leerWorkflow(texto, ruta);
    if (!llamado) return invalido(`(Line: ${problemas[0].linea}) ${problemas[0].mensaje}`);
    const def = llamado.on.workflow_call?.llamada;
    if (!def) return invalido('workflow is not reusable as it is missing a `on.workflow_call` trigger');
    const conCtx = { contextos: { ...ctx, needs: needsCtx } };
    const dadas = Object.fromEntries(Object.entries(j.conLlamada ?? {}).map(([k, v]) => [k, interpolar(v, conCtx)]));
    for (const k of Object.keys(dadas)) if (!(k in def.entradas)) return invalido(`Invalid input, ${k} is not defined in the referenced workflow.`);
    for (const [k, v] of Object.entries(def.entradas)) if (v.requerida && !(k in dadas) && v.defecto === undefined) return invalido(`Input ${k} is required, but not provided while calling.`);
    const propios = j.secretosLlamada === 'inherit' ? (ctx.secrets as Record<string, string>)
      : { GITHUB_TOKEN: TOKEN, ...Object.fromEntries(Object.entries(j.secretosLlamada ?? {}).map(([k, v]) => [k, interpolar(v, conCtx)])) };
    if (j.secretosLlamada !== 'inherit') for (const [k, v] of Object.entries(def.secretos)) if (v.requerido && !(k in propios)) return invalido(`Secret ${k} is required, but not provided while calling.`);
    const inputs = { ...Object.fromEntries(Object.entries(def.entradas).map(([k, v]) => [k, v.defecto ?? (v.tipo === 'boolean' ? 'false' : '')])), ...dadas };
    const ctxLlamado: Record<string, Valor> = { ...ctx, inputs, secrets: propios, github: { ...(ctx.github as Record<string, Valor>), workflow: llamado.nombre } };
    // Los jobs del llamado, con nombres «llamador / llamado»; los que no necesitan a nadie heredan los needs del llamador
    const nombreJ = j.nombre ?? j.id;
    const jobs = llamado.jobs.map((s) => ({
      ...s, id: `${j.id} / ${s.id}`, nombre: `${nombreJ} / ${s.nombre ?? s.id}`,
      needs: s.needs.length ? s.needs.map((x) => `${j.id} / ${x}`) : [...j.needs],
    }));
    for (const s of enOrden(jobs)) if (!unJob(s, llamado, ctxLlamado, j.permisos ?? wf.permisos)) return false;
    // Las salidas del workflow llamado salen de sus jobs
    const jobsCtx: Record<string, Valor> = Object.fromEntries(llamado.jobs.map((s) => {
      const hs = deJob(`${j.id} / ${s.id}`);
      return [s.id, { result: resultado(hs), outputs: Object.assign({}, ...hs.map((h) => h.salidas ?? {})) }];
    }));
    if (Object.keys(def.salidas).length) {
      ejecucion.salidasLlamadas = { ...(ejecucion.salidasLlamadas ?? {}), [j.id]: Object.fromEntries(Object.entries(def.salidas).map(([k, v]) => [k, interpolar(v, { contextos: { ...ctxLlamado, jobs: jobsCtx } })])) };
    }
    return true;
  };

  for (const j of enOrden(wf.jobs)) if (!unJob(j, wf, contextos)) break;
  if (ejecucion.error) { ejecucion.estado = 'falla'; ejecucion.jobs = []; return ejecucion; }
  // En el orden del archivo, como los muestra GitHub
  ejecucion.jobs = wf.jobs.flatMap((j) => hechos.filter((h) => h.id === j.id || h.id.startsWith(`${j.id} / `)));
  const estados = ejecucion.jobs.map((j) => j.estado);
  ejecucion.estado = estados.includes('esperando') ? 'esperando' : estados.includes('falla') ? 'falla' : estados.includes('cancelado') ? 'cancelado' : 'ok';
  if (!ejecucion.resumen?.length) delete ejecucion.resumen;
  return ejecucion;
}

/**
 * Review deployments: aprueba o rechaza los jobs que esperan en una ejecución, y la ejecución sigue.
 * Devuelve el error, o null.
 */
export function revisarDespliegue(srv: Repo, e: Ejecucion, aprobar: boolean, revisor: string, quien: { repositorio: string; efectos?: Efectos }): string | null {
  if (e.estado !== 'esperando') return `la ejecución #${e.n} no espera ninguna aprobación`;
  const esperan = e.jobs.filter((j) => j.estado === 'esperando');
  const permitido = esperan.every((j) => srv.entornos?.[j.entorno ?? '']?.revisores?.includes(revisor));
  if (!permitido) return `${revisor} no es revisor de ${[...new Set(esperan.map((j) => j.entorno))].join(', ')}`;
  const texto = srv.commits[e.commit]?.arbol[e.archivo];
  const wf = texto === undefined ? null : leerWorkflow(texto, e.archivo).workflow;
  if (!wf) return 'el workflow de esa ejecución ya no es válido';
  const ids = esperan.map((j) => j.id);
  ejecutarWorkflow(wf, e.archivo, srv, {
    actor: e.actor ?? revisor, repositorio: quien.repositorio, evento: e.evento, rama: e.rama, commit: e.commit,
    ...(e.pr ? { pr: e.pr } : {}), ...(e.accion ? { accion: e.accion } : {}), ...(e.entradas ? { entradas: e.entradas } : {}), ...(e.cron ? { cron: e.cron } : {}),
    ...(e.ramaPr ? { ramaPr: e.ramaPr } : {}), ...(e.tag ? { esTag: true } : {}), ...(quien.efectos ? { efectos: quien.efectos } : {}),
  }, e.n, e.numero, { ejecucion: e, aprobados: aprobar ? ids : [], rechazados: aprobar ? [] : ids, revisor });
  return null;
}

/**
 * Un evento en GitHub: corre los workflows del commit que reaccionan a él y guarda las ejecuciones
 * en el servidor. Devuelve las ejecuciones nuevas.
 */
export function dispararWorkflows(srv: Repo, evento: string, rama: string, commit: string, quien: Disparo, solo?: string): Ejecucion[] {
  const arbol = srv.commits[commit]?.arbol;
  if (!arbol) return [];
  srv.ejecuciones ??= [];
  const nuevas: Ejecucion[] = [];
  let rutas: string[] | null = null;
  const lasRutas = () => (rutas ??= cambiados(srv, quien.antes, commit));
  for (const archivo of Object.keys(arbol).filter(esWorkflow).sort()) {
    if (solo && archivo !== solo) continue;
    const { workflow, problemas } = leerWorkflow(arbol[archivo], archivo);
    const n = srv.ejecuciones.length + 1;
    const numero = srv.ejecuciones.filter((e) => e.archivo === archivo).length + 1;
    if (!workflow) {
      // GitHub no sabe si el evento le correspondía: marca el archivo como inválido en cada push
      if (evento !== 'push') continue;
      const p = problemas[0];
      nuevas.push({ n, numero, workflow: archivo, archivo, evento, rama, commit, estado: 'falla', jobs: [], error: `Invalid workflow file: ${archivo}#L${p.linea}\n${p.mensaje}` });
      srv.ejecuciones.push(nuevas.at(-1)!);
      continue;
    }
    const d = workflow.on[evento];
    if (!d || !corre(d, evento, rama, lasRutas, quien.accion, quien.esTag)) continue;
    // workflow_dispatch: valores por defecto de las entradas
    let entradas = quien.entradas;
    if (evento === 'workflow_dispatch' && d.entradas) {
      entradas = { ...Object.fromEntries(Object.entries(d.entradas).map(([k, v]) => [k, v.defecto ?? (v.tipo === 'boolean' ? 'false' : '')])), ...(quien.entradas ?? {}) };
    }
    const crons = evento === 'schedule' ? (quien.cron ? [quien.cron] : d.cron ?? []) : [undefined];
    for (const cron of crons) {
      if (evento === 'schedule' && quien.cron && !d.cron?.includes(quien.cron)) continue;
      const e = ejecutarWorkflow(workflow, archivo, srv, { ...quien, evento, rama, commit, ...(entradas ? { entradas } : {}), ...(cron ? { cron } : {}) }, srv.ejecuciones.length + 1, srv.ejecuciones.filter((x) => x.archivo === archivo).length + 1);
      srv.ejecuciones.push(e);
      nuevas.push(e);
    }
  }
  return nuevas;
}

/** Re-run: vuelve a correr una ejecución, con el mismo commit y el mismo evento (y los secrets de ahora) */
export function reejecutar(srv: Repo, e: Ejecucion, quien: Disparo): Ejecucion | null {
  const texto = srv.commits[e.commit]?.arbol[e.archivo];
  const wf = texto === undefined ? null : leerWorkflow(texto, e.archivo).workflow;
  if (!wf) return null;
  srv.ejecuciones ??= [];
  const nueva = ejecutarWorkflow(wf, e.archivo, srv, {
    ...quien, evento: e.evento, rama: e.rama, commit: e.commit,
    ...(e.pr ? { pr: e.pr } : {}), ...(e.accion ? { accion: e.accion } : {}), ...(e.entradas ? { entradas: e.entradas } : {}), ...(e.cron ? { cron: e.cron } : {}),
  }, srv.ejecuciones.length + 1, e.numero);
  nueva.intento = Math.max(...srv.ejecuciones.filter((x) => x.archivo === e.archivo && x.numero === e.numero).map((x) => x.intento ?? 1)) + 1;
  srv.ejecuciones.push(nueva);
  return nueva;
}

/** Revisa las entradas de un workflow_dispatch. Devuelve el error, o null */
export function revisarEntradas(d: Disparador, dadas: Record<string, string>): string | null {
  const definidas = d.entradas ?? {};
  const sobran = Object.keys(dadas).filter((k) => !(k in definidas));
  if (sobran.length) return `could not create workflow dispatch event: HTTP 422: Unexpected inputs provided: ["${sobran.join('", "')}"]`;
  for (const [k, v] of Object.entries(definidas)) {
    const x = dadas[k];
    if (v.requerida && x === undefined && v.defecto === undefined) return `could not create workflow dispatch event: HTTP 422: Required input '${k}' not provided`;
    if (x !== undefined && v.tipo === 'choice' && !v.opciones?.includes(x)) return `could not create workflow dispatch event: HTTP 422: Provided value '${x}' for input '${k}' not in the list of allowed values`;
    if (x !== undefined && v.tipo === 'boolean' && !['true', 'false'].includes(x)) return `could not create workflow dispatch event: HTTP 422: Provided value '${x}' for input '${k}' is not a boolean`;
  }
  return null;
}

/** Los workflows de un commit que se pueden correr a mano o con un horario */
export function workflowsDe(arbol: Archivos): { archivo: string; workflow: Workflow }[] {
  return Object.keys(arbol).filter(esWorkflow).sort().flatMap((archivo) => {
    const { workflow } = leerWorkflow(arbol[archivo], archivo);
    return workflow ? [{ archivo, workflow }] : [];
  });
}

/** El estado de los checks de un commit: falla si alguna ejecución suya falló */
/** Los checks de un commit, uno por job (el de la última ejecución de cada workflow y evento), como en la pestaña Checks */
export function checksDeCommit(srv: Repo, commit: string): { nombre: string; workflow: string; evento: string; estado: EstadoJob; segundos: number }[] {
  const ultimas = new Map<string, Ejecucion>();
  for (const e of (srv.ejecuciones ?? []).filter((x) => x.commit === commit)) ultimas.set(`${e.archivo}|${e.evento}`, e);
  return [...ultimas.values()].flatMap((e) => e.jobs.map((j) => ({ nombre: j.nombre, workflow: e.workflow, evento: e.evento, estado: j.estado, segundos: j.segundos })));
}

/** Cómo está un check (un job, por su nombre) en un commit: null si nunca corrió. Un job saltado con if cuenta como aprobado */
export function estadoCheck(srv: Repo, commit: string, nombre: string): 'ok' | 'falla' | 'saltado' | 'cancelado' | null {
  const suyos = checksDeCommit(srv, commit).filter((c) => c.nombre === nombre);
  if (!suyos.length) return null;
  const malo = suyos.find((c) => c.estado === 'falla' || c.estado === 'cancelado')?.estado as 'falla' | 'cancelado' | undefined;
  if (malo) return malo;
  // Un job que espera una aprobación todavía no informó su estado
  if (suyos.some((c) => c.estado === 'esperando' || c.estado === 'pendiente')) return null;
  return suyos.some((c) => c.estado === 'ok') ? 'ok' : 'saltado';
}

export function checksDe(srv: Repo, commit: string): 'ok' | 'falla' | null {
  const suyas = (srv.ejecuciones ?? []).filter((e) => e.commit === commit);
  if (!suyas.length) return null;
  // Por workflow, cuenta la última ejecución
  const ultimas = new Map<string, Ejecucion>();
  for (const e of suyas) ultimas.set(`${e.archivo}|${e.evento}`, e);
  const estados = [...ultimas.values()].map((e) => e.estado);
  if (estados.some((x) => x === 'falla' || x === 'cancelado')) return 'falla';
  return estados.includes('esperando') ? null : 'ok';
}

export { aTexto };

/** Los problemas de un archivo del editor: un action.yml (acción composite) o un workflow */
export function problemasDe(texto: string, archivo: string): ProblemaWorkflow[] {
  return /(^|\/)action\.ya?ml$/.test(archivo) ? leerAccion(texto).problemas : leerWorkflow(texto, archivo).problemas;
}
