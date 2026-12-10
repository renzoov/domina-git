// GitHub Actions simulado: lee los workflows de .github/workflows/, decide cuáles corren con cada
// evento y los «ejecuta» paso a paso. Nada corre de verdad: los `uses` conocidos tienen un efecto
// simulado y los `run` entienden unos pocos comandos coherentes con el recetario (echo, ls, cat,
// npx html-validate…). El resultado (jobs, pasos, logs) queda guardado en el servidor.

import { entrada, leerYaml, textoDe, ErrorYaml, type Nodo } from './yaml.ts';
import type { Archivos, Repo } from './motor.ts';

// ---------- el workflow ----------

export interface PasoDef { linea: number; nombre?: string; uses?: string; run?: string; si?: string; con: Record<string, string> }
export interface JobDef { id: string; linea: number; nombre?: string; runsOn: string; needs: string[]; si?: string; pasos: PasoDef[] }
export interface Disparador { ramas?: string[]; ramasFuera?: string[] }
export interface Workflow { nombre: string; on: Record<string, Disparador>; jobs: JobDef[] }

export interface ProblemaWorkflow { linea: number; mensaje: string }

const CLAVES_RAIZ = ['name', 'run-name', 'on', 'jobs', 'env', 'permissions', 'concurrency', 'defaults'];
const CLAVES_JOB = ['name', 'runs-on', 'needs', 'steps', 'if', 'env', 'permissions', 'strategy', 'environment', 'outputs', 'timeout-minutes', 'continue-on-error', 'concurrency', 'defaults', 'services', 'container', 'uses', 'with', 'secrets'];
const CLAVES_PASO = ['name', 'uses', 'run', 'with', 'env', 'if', 'id', 'shell', 'working-directory', 'continue-on-error', 'timeout-minutes'];
const EVENTOS = ['push', 'pull_request', 'workflow_dispatch', 'schedule', 'release', 'issues', 'issue_comment', 'pull_request_target', 'workflow_call', 'workflow_run', 'create', 'delete', 'deployment', 'page_build', 'merge_group'];
const RUNNERS = ['ubuntu-latest', 'ubuntu-24.04', 'ubuntu-22.04', 'windows-latest', 'windows-2025', 'windows-2022', 'macos-latest', 'macos-15', 'macos-14', 'ubuntu-24.04-arm'];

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

/**
 * Lee un workflow y comprueba lo que GitHub comprobaría antes de correrlo.
 * Devuelve el workflow o la lista de problemas, cada uno con su línea.
 */
export function leerWorkflow(fuente: string, archivo = 'workflow.yml'): { workflow: Workflow | null; problemas: ProblemaWorkflow[] } {
  const problemas: ProblemaWorkflow[] = [];
  const mal = (linea: number, mensaje: string) => { problemas.push({ linea, mensaje }); };
  let raiz: Nodo;
  try { raiz = leerYaml(fuente); } catch (e) {
    if (e instanceof ErrorYaml) return { workflow: null, problemas: [{ linea: e.linea, mensaje: e.message }] };
    throw e;
  }
  if (raiz.tipo !== 'mapa') return { workflow: null, problemas: [{ linea: raiz.linea, mensaje: 'Un workflow es un mapa de claves (name, on, jobs…), no una lista.' }] };
  for (const e of raiz.entradas) if (!CLAVES_RAIZ.includes(e.clave)) mal(e.linea, `«${e.clave}» no es una clave válida de un workflow.${quisiste(e.clave, CLAVES_RAIZ)}`);

  // on
  const on: Record<string, Disparador> = {};
  const eOn = entrada(raiz, 'on');
  if (!eOn) mal(1, 'Falta «on»: el workflow no dice con qué evento corre.');
  else {
    const v = eOn.valor;
    const evento = (nombre: string, linea: number, cuerpo?: Nodo) => {
      if (!EVENTOS.includes(nombre)) { mal(linea, `«${nombre}» no es un evento de GitHub Actions.${quisiste(nombre, EVENTOS)}`); return; }
      const d: Disparador = {};
      if (cuerpo?.tipo === 'mapa') {
        for (const x of cuerpo.entradas) {
          if (x.clave === 'branches' || x.clave === 'branches-ignore') {
            const r = textos(x.valor);
            if (!r) mal(x.linea, `«${x.clave}» lleva una lista de ramas.`);
            else if (x.clave === 'branches') d.ramas = r; else d.ramasFuera = r;
          } else if (!['paths', 'paths-ignore', 'tags', 'tags-ignore', 'types', 'inputs', 'cron'].includes(x.clave)) {
            mal(x.linea, `«${x.clave}» no es una opción del evento ${nombre}.${quisiste(x.clave, ['branches', 'branches-ignore', 'paths', 'paths-ignore', 'tags', 'types'])}`);
          }
        }
      }
      on[nombre] = d;
    };
    if (v.tipo === 'texto' && v.valor) evento(v.valor, eOn.linea);
    else if (v.tipo === 'lista') v.items.forEach((x) => { const t = textoDe(x); if (t) evento(t, x.linea); });
    else if (v.tipo === 'mapa') v.entradas.forEach((x) => evento(x.clave, x.linea, x.valor));
    else mal(eOn.linea, '«on» está vacío: di con qué evento corre, por ejemplo «on: push».');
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
      const runsOn = textoDe(entrada(j, 'runs-on')?.valor);
      if (!entrada(j, 'runs-on')) mal(ej.linea, `Al job «${ej.clave}» le falta «runs-on»: en qué máquina corre (por ejemplo ubuntu-latest).`);
      else if (!runsOn) mal(entrada(j, 'runs-on')!.linea, '«runs-on» lleva el nombre de un runner, como ubuntu-latest.');
      else if (!RUNNERS.includes(runsOn)) mal(entrada(j, 'runs-on')!.linea, `«${runsOn}» no es un runner de GitHub.${quisiste(runsOn, RUNNERS)}`);
      const eNeeds = entrada(j, 'needs');
      const needs = textos(eNeeds?.valor) ?? [];
      if (eNeeds && textos(eNeeds.valor) === null) mal(eNeeds.linea, '«needs» lleva el nombre de un job, o una lista de jobs.');
      const pasos: PasoDef[] = [];
      const eSteps = entrada(j, 'steps');
      if (!eSteps) mal(ej.linea, `El job «${ej.clave}» no tiene «steps»: no hace nada.`);
      else if (eSteps.valor.tipo !== 'lista') mal(eSteps.linea, '«steps» es una lista: cada paso empieza con «- ».');
      else {
        for (const p of eSteps.valor.items) {
          if (p.tipo !== 'mapa') { mal(p.linea, 'Cada paso necesita «uses:» o «run:», por ejemplo «- run: echo Hola».'); continue; }
          for (const x of p.entradas) if (!CLAVES_PASO.includes(x.clave)) mal(x.linea, `«${x.clave}» no es una clave válida de un paso.${quisiste(x.clave, CLAVES_PASO)}`);
          const uses = textoDe(entrada(p, 'uses')?.valor) ?? undefined;
          const run = textoDe(entrada(p, 'run')?.valor) ?? undefined;
          if (uses && run) mal(p.linea, 'Un paso lleva «uses» o «run», no los dos.');
          else if (!uses && !run) mal(p.linea, 'Este paso no tiene «uses» ni «run»: no hace nada.');
          if (uses && !/^[^/@\s]+\/[^@\s]+@[^@\s]+$/.test(uses) && !uses.startsWith('./')) mal(entrada(p, 'uses')!.linea, `«${uses}»: una acción se escribe dueño/nombre@versión, por ejemplo actions/checkout@v5.`);
          const con: Record<string, string> = {};
          const w = entrada(p, 'with')?.valor;
          if (w?.tipo === 'mapa') for (const x of w.entradas) con[x.clave] = textoDe(x.valor) ?? '';
          pasos.push({ linea: p.linea, nombre: textoDe(entrada(p, 'name')?.valor) ?? undefined, uses, run, si: textoDe(entrada(p, 'if')?.valor) ?? undefined, con });
        }
      }
      jobs.push({ id: ej.clave, linea: ej.linea, nombre: textoDe(entrada(j, 'name')?.valor) ?? undefined, runsOn: runsOn ?? '', needs, si: textoDe(entrada(j, 'if')?.valor) ?? undefined, pasos });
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
  return { workflow: { nombre: textoDe(entrada(raiz, 'name')?.valor) ?? archivo, on, jobs }, problemas };
}

// ---------- las ejecuciones ----------

export type EstadoJob = 'ok' | 'falla' | 'saltado';
export interface PasoEjecucion { nombre: string; estado: EstadoJob; log: string[]; segundos: number }
export interface JobEjecucion { id: string; nombre: string; runsOn: string; needs: string[]; estado: EstadoJob; pasos: PasoEjecucion[]; segundos: number }
export interface Ejecucion {
  n: number;
  workflow: string;
  archivo: string;
  evento: string;
  /** La rama del push, o la rama base del PR */
  rama: string;
  commit: string;
  /** En un PR: su número */
  pr?: number;
  estado: 'ok' | 'falla';
  jobs: JobEjecucion[];
  /** Si el archivo no se pudo leer: el error, como «Invalid workflow file» */
  error?: string;
}

const CARPETA = '.github/workflows/';
const esWorkflow = (n: string) => n.startsWith(CARPETA) && /\.ya?ml$/.test(n) && !n.slice(CARPETA.length).includes('/');

/** Escapa lo que es especial en una expresión regular, salvo el asterisco (comodín) */
const literal = (t: string) => t.replace(/[.+?^$()|[\]\\{}]/g, '\\$&');

/** ¿La rama encaja con el patrón? Admite * (sin /) y ** */
function encaja(rama: string, patron: string): boolean {
  const re = new RegExp(`^${literal(patron).replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}$`);
  return re.test(rama);
}

function corre(d: Disparador, rama: string): boolean {
  if (d.ramas && !d.ramas.some((p) => encaja(rama, p))) return false;
  if (d.ramasFuera && d.ramasFuera.some((p) => encaja(rama, p))) return false;
  return true;
}

interface Contexto { evento: string; rama: string; commit: string; actor: string; repositorio: string }

/** Evalúa las expresiones del curso: ${{ github.x }} y los if más simples */
function expresion(t: string, c: Contexto): string {
  const valores: Record<string, string> = {
    'github.event_name': c.evento, 'github.ref': `refs/heads/${c.rama}`, 'github.ref_name': c.rama, 'github.sha': c.commit,
    'github.actor': c.actor, 'github.repository': c.repositorio, 'runner.os': 'Linux',
  };
  return t.replace(/\$\{\{\s*([^}]+?)\s*\}\}/g, (_, x: string) => valores[x] ?? '');
}

function condicion(si: string | undefined, c: Contexto, fallo: boolean): boolean {
  if (!si) return !fallo;
  const t = si.replace(/^\$\{\{\s*|\s*\}\}$/g, '').trim();
  if (t === 'always()') return true;
  if (t === 'failure()') return fallo;
  if (t === 'success()') return !fallo;
  const m = /^([\w.]+)\s*(==|!=)\s*'([^']*)'$/.exec(t);
  if (m) {
    const v = expresion(`\${{ ${m[1]} }}`, c);
    return !fallo && ((v === m[3]) === (m[2] === '=='));
  }
  return !fallo;
}

/** Etiquetas HTML que deben cerrarse; html-validate se queja si una queda abierta */
const CON_CIERRE = ['html', 'head', 'body', 'main', 'header', 'footer', 'nav', 'section', 'article', 'div', 'p', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'a', 'span', 'strong', 'em', 'title', 'table', 'tr', 'td', 'th'];

/** html-validate simulado: etiquetas sin cerrar o cerradas de más, archivo por archivo */
function validarHtml(archivos: Archivos, patrones: string[]): { log: string[]; ok: boolean } {
  const re = (p: string) => new RegExp(`^${literal(p).replace(/\*\*\//g, '(?:.*/)?').replace(/\*/g, '[^/]*')}$`);
  const elegidos = Object.keys(archivos).filter((n) => patrones.some((p) => re(p).test(n))).sort();
  if (!elegidos.length) return { ok: false, log: [`No files matching patterns: ${patrones.join(' ')}`] };
  const log: string[] = [];
  let errores = 0;
  for (const n of elegidos) {
    const propios: string[] = [];
    archivos[n].split('\n').forEach((linea, i) => {
      for (const t of CON_CIERRE) {
        const abre = (linea.match(new RegExp(`<${t}(\\s[^>]*)?>`, 'gi')) ?? []).length;
        const cierra = (linea.match(new RegExp(`</${t}>`, 'gi')) ?? []).length;
        if (abre > cierra) propios.push(`  ${i + 1}:${linea.toLowerCase().indexOf(`<${t}`) + 1}  error  Unclosed element '<${t}>'  close-order`);
        if (cierra > abre) propios.push(`  ${i + 1}:${linea.toLowerCase().indexOf(`</${t}`) + 1}  error  Stray end tag '</${t}>'  close-order`);
      }
    });
    if (propios.length) { log.push(n, ...propios, ''); errores += propios.length; }
  }
  if (!errores) return { ok: true, log: [] };
  log.push(`✖ ${errores} problem${errores === 1 ? '' : 's'} (${errores} error${errores === 1 ? '' : 's'}, 0 warnings)`);
  return { ok: false, log };
}

/** Los comandos que entiende un `run`. Devuelve el log y el código de salida */
function correrLinea(linea: string, ws: Archivos | null, c: Contexto, entorno: { node: string }): { log: string[]; codigo: number } {
  const t = expresion(linea, c).trim();
  if (!t) return { log: [], codigo: 0 };
  const partes = t.split(/\s+/);
  const sinComillas = (x: string) => x.replace(/^["']|["']$/g, '');
  switch (partes[0]) {
    case 'echo': return { log: [partes.slice(1).map(sinComillas).join(' ')], codigo: 0 };
    case 'true': return { log: [], codigo: 0 };
    case 'false': return { log: [], codigo: 1 };
    case 'exit': return { log: [], codigo: Number(partes[1] ?? 0) };
    case 'pwd': return { log: [`/home/runner/work/${c.repositorio.split('/')[1]}/${c.repositorio.split('/')[1]}`], codigo: 0 };
    case 'ls': return { log: ws ? [[...new Set(Object.keys(ws).filter((n) => !n.startsWith('.')).map((n) => n.split('/')[0]))].sort().join('\n')].filter(Boolean) : [], codigo: 0 };
    case 'cat': {
      const n = partes[1];
      if (!ws || !(n in ws)) return { log: [`cat: ${n}: No such file or directory`], codigo: 1 };
      return { log: ws[n].split('\n'), codigo: 0 };
    }
    case 'node': return partes[1] === '--version' || partes[1] === '-v' ? { log: [entorno.node], codigo: 0 } : { log: ['node: este runner simulado solo responde a node --version'], codigo: 1 };
    case 'npx': {
      if (partes[1] === 'html-validate') {
        if (!ws) return { log: [`No files matching patterns: ${partes.slice(2).join(' ')}`, 'Hint: the workspace is empty. Did you forget actions/checkout?'], codigo: 1 };
        const r = validarHtml(ws, partes.slice(2).map(sinComillas));
        return { log: r.log, codigo: r.ok ? 0 : 1 };
      }
      return { log: [`npm error could not determine executable to run: ${partes[1] ?? ''}`], codigo: 1 };
    }
    default: return { log: [`/home/runner/work/_temp/script.sh: line 1: ${partes[0]}: command not found`], codigo: 127 };
  }
}

/** Acciones que el runner simulado conoce, con su versión vigente */
const ACCIONES: Record<string, string[]> = {
  'actions/checkout': ['v4', 'v5'],
  'actions/setup-node': ['v4', 'v5'],
  'actions/configure-pages': ['v5'],
  'actions/upload-pages-artifact': ['v3', 'v4'],
  'actions/deploy-pages': ['v4'],
  'actions/upload-artifact': ['v4'],
  'actions/cache': ['v4'],
};

function correrJob(j: JobDef, arbol: Archivos, c: Contexto): JobEjecucion {
  let ws: Archivos | null = null;
  const entorno = { node: 'v20.19.5' };
  let fallo = false;
  const pasos: PasoEjecucion[] = [{ nombre: 'Set up job', estado: 'ok', log: [`Runner: ${j.runsOn}`, `Job: ${j.id}`], segundos: 1 }];
  for (const p of j.pasos) {
    const nombre = p.nombre ?? (p.uses ? p.uses : `Run ${p.run!.split('\n')[0]}`);
    if (!condicion(p.si, c, fallo)) { pasos.push({ nombre, estado: 'saltado', log: [], segundos: 0 }); continue; }
    const log: string[] = [];
    let ok = true;
    let segundos = 1;
    if (p.uses) {
      const [accion, version] = p.uses.split('@');
      const versiones = ACCIONES[accion];
      if (!versiones) { log.push(`Error: Unable to resolve action \`${p.uses}\`, repository not found`); ok = false; }
      else if (!versiones.includes(version) && !/^[0-9a-f]{40}$/.test(version)) { log.push(`Error: Unable to resolve action \`${p.uses}\`, unable to find version \`${version}\``); ok = false; }
      else if (accion === 'actions/checkout') { ws = { ...arbol }; log.push(`Syncing repository: ${c.repositorio}`, `Checking out ${c.commit} (${c.rama})`); }
      else if (accion === 'actions/setup-node') { const v = p.con['node-version'] ?? '20'; entorno.node = `v${v.replace(/\.x$/, '')}${v.includes('.') ? '' : '.19.5'}`; log.push(`Found in cache @ /opt/hostedtoolcache/node/${entorno.node.slice(1)}`); segundos = 3; }
      else log.push(`Run ${p.uses}`);
    } else {
      segundos = 2;
      const lineas = p.run!.split('\n');
      log.push(`Run ${lineas[0]}`, ...lineas.slice(1).map((l) => `  ${l}`));
      for (const l of lineas) {
        const r = correrLinea(l, ws, c, entorno);
        log.push(...r.log);
        if (r.codigo !== 0) { log.push(`Error: Process completed with exit code ${r.codigo}.`); ok = false; break; }
      }
      if (lineas.some((l) => l.includes('html-validate'))) segundos = 9;
    }
    if (!ok) fallo = true;
    pasos.push({ nombre, estado: ok ? 'ok' : 'falla', log, segundos });
  }
  pasos.push({ nombre: 'Complete job', estado: 'ok', log: ['Cleaning up orphan processes'], segundos: 0 });
  return { id: j.id, nombre: j.nombre ?? j.id, runsOn: j.runsOn, needs: j.needs, estado: fallo ? 'falla' : 'ok', pasos, segundos: pasos.reduce((s, p) => s + p.segundos, 0) };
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

export function ejecutarWorkflow(wf: Workflow, archivo: string, arbol: Archivos, c: Contexto, n: number, pr?: number): Ejecucion {
  const hechos: JobEjecucion[] = [];
  for (const j of enOrden(wf.jobs)) {
    const previos = j.needs.map((x) => hechos.find((h) => h.id === x)!);
    const fallo = previos.some((h) => h.estado !== 'ok');
    if (!condicion(j.si, c, fallo)) {
      hechos.push({ id: j.id, nombre: j.nombre ?? j.id, runsOn: j.runsOn, needs: j.needs, estado: 'saltado', pasos: [], segundos: 0 });
      continue;
    }
    hechos.push(correrJob(j, arbol, c));
  }
  // En el orden del archivo, como los muestra GitHub
  const jobs = wf.jobs.map((j) => hechos.find((h) => h.id === j.id)!);
  return { n, workflow: wf.nombre, archivo, evento: c.evento, rama: c.rama, commit: c.commit, ...(pr ? { pr } : {}), estado: jobs.some((j) => j.estado === 'falla') ? 'falla' : 'ok', jobs };
}

/**
 * Un evento en GitHub: corre los workflows del commit que reaccionan a él y guarda las ejecuciones
 * en el servidor. Devuelve las ejecuciones nuevas.
 */
export function dispararWorkflows(srv: Repo, evento: string, rama: string, commit: string, quien: { actor: string; repositorio: string; pr?: number }): Ejecucion[] {
  const arbol = srv.commits[commit]?.arbol;
  if (!arbol) return [];
  srv.ejecuciones ??= [];
  const nuevas: Ejecucion[] = [];
  for (const archivo of Object.keys(arbol).filter(esWorkflow).sort()) {
    const { workflow, problemas } = leerWorkflow(arbol[archivo], archivo);
    const n = srv.ejecuciones.length + 1;
    if (!workflow) {
      // GitHub no sabe si el evento le correspondía: marca el archivo como inválido en cada push
      if (evento !== 'push') continue;
      const p = problemas[0];
      nuevas.push({ n, workflow: archivo, archivo, evento, rama, commit, estado: 'falla', jobs: [], error: `Invalid workflow file: ${archivo}#L${p.linea}\n${p.mensaje}` });
      srv.ejecuciones.push(nuevas.at(-1)!);
      continue;
    }
    const d = workflow.on[evento];
    if (!d || !corre(d, rama)) continue;
    const e = ejecutarWorkflow(workflow, archivo, arbol, { evento, rama, commit, actor: quien.actor, repositorio: quien.repositorio }, n, quien.pr);
    srv.ejecuciones.push(e);
    nuevas.push(e);
  }
  return nuevas;
}

/** El estado de los checks de un commit: falla si alguna ejecución suya falló */
export function checksDe(srv: Repo, commit: string): 'ok' | 'falla' | null {
  const suyas = (srv.ejecuciones ?? []).filter((e) => e.commit === commit);
  if (!suyas.length) return null;
  return suyas.some((e) => e.estado === 'falla') ? 'falla' : 'ok';
}
