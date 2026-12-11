// Motor de git simulado: un modelo pequeño y determinista de un repositorio.
// No toca el DOM ni el disco: recibe un estado y una línea de comando y devuelve el estado
// siguiente y la salida de la terminal. Lo usan el visualizador, los ejercicios y sus pruebas.
// Solo implementa los comandos que el temario necesita; los demás responden con un aviso.
// Las carpetas no existen como tales: un archivo puede llamarse «css/estilos.css».

import { checksDeCommit, dispararWorkflows, estadoCheck, leerWorkflow, reejecutar, revisarDespliegue, revisarEntradas, workflowsDe, type Ejecucion, type Disparo } from './actions.ts';

/** Nombre de archivo → contenido (unas pocas líneas de texto) */
export type Archivos = Record<string, string>;

export interface Commit {
  id: string;
  padres: string[];
  mensaje: string;
  /** Foto completa de los archivos en este commit */
  arbol: Archivos;
  /** Orden de creación, empieza en 1 */
  orden: number;
  /** Quien lo hizo (user.name en ese momento) */
  autor?: string;
}

export type Head = { tipo: 'rama'; rama: string } | { tipo: 'suelto'; commit: string };

/** Un issue de GitHub (solo en el servidor) */
export interface Issue {
  n: number;
  titulo: string;
  estado: 'abierto' | 'cerrado';
  /** Por qué se cerró: completado, no planificado o duplicado */
  motivo?: 'completado' | 'no planificado' | 'duplicado';
  etiquetas?: string[];
  /** El commit que lo cerró con «Closes #n», si fue así */
  cerradoPor?: string;
  /** El hito (milestone) al que pertenece */
  hito?: string;
}

/** Un hito (milestone): una meta con fecha que agrupa issues */
export interface Hito { titulo: string; fecha?: string; estado: 'abierto' | 'cerrado' }

/** Una release de GitHub: una etiqueta con título y notas */
export interface Release { tag: string; titulo: string; prerelease?: boolean; notas?: string[]; autor?: string }

/** Un environment de Actions (Settings → Environments): sus reglas de protección, secrets y variables */
export interface EntornoDespliegue { revisores?: string[]; ramas?: string[]; espera?: number; secretos?: Record<string, string>; variables?: Record<string, string> }
/** Un despliegue: qué commit quedó publicado en un environment, y dónde */
export interface Despliegue { entorno: string; commit: string; ref: string; ejecucion: number; estado: 'activo' | 'inactivo' | 'falla'; url?: string }

/** Un pull request de GitHub (solo en el servidor). Comparte la numeración con los issues */
export interface PullRequest {
  n: number;
  titulo: string;
  /** La descripción: puede llevar «Closes #n» */
  cuerpo?: string;
  /** La rama con los cambios (head) y la rama donde se quieren integrar (base) */
  rama: string;
  base: string;
  /** Si la rama está en un fork: la URL del fork (sin .git) */
  desde?: string;
  /** La punta de la rama del fork, copiada aquí como hace GitHub (refs/pull/n/head) */
  cabeza?: string;
  estado: 'abierto' | 'fusionado' | 'cerrado';
  /** Quién lo abrió, si no es la dueña del repositorio: dependabot[bot], Copilot… */
  autor?: string;
  borrador?: boolean;
  /** Revisiones: aprobado o con cambios pedidos (la última manda) */
  revision?: 'aprobado' | 'cambios';
  /** Cómo se fusionó y el commit que quedó en la base */
  metodo?: 'merge' | 'squash' | 'rebase';
  fusion?: string;
}

/** Una regla de protección de rama (ruleset) */
export interface Regla {
  /** Cuántas aprobaciones hacen falta para fusionar un PR (0: ninguna, pero igual se exige el PR) */
  aprobaciones: number;
  /** Checks que tienen que pasar en el último commit del PR (nombres de job, como en «Require status checks to pass») */
  checks?: string[];
}

export interface EntradaReflog { id: string; accion: string }

/** Fusión a medias: hay conflictos sin resolver o falta el commit de fusión */
export interface Fusion { commit: string; rama: string; conflictos: string[] }

/** Etiqueta: un nombre fijo para un commit. Anotada si tiene mensaje */
export interface Etiqueta { id: string; mensaje?: string }

/** Cambios guardados con git stash: el staging y los archivos tal como estaban, y el commit de partida */
export interface Guardado { mensaje: string; base: string; indice: Archivos; trabajo: Archivos; id: string }

export interface Repo {
  commits: Record<string, Commit>;
  /** Rama → id del commit al que apunta */
  ramas: Record<string, string>;
  /** Ramas en orden de creación (main primero): decide carriles */
  ordenRamas: string[];
  /** Rama → número de color. Se asigna al crearla y no cambia aunque se borren otras */
  colores: Record<string, number>;
  head: Head;
  /** Área de preparación (staging): la foto del próximo commit */
  indice: Archivos;
  /** Directorio de trabajo */
  trabajo: Archivos;
  /** Contador para el orden y los hashes */
  contador: number;
  /** Historial de HEAD, el más reciente primero */
  reflog: EntradaReflog[];
  /** Rama anterior, para git switch - */
  anterior: string | null;
  fusion: Fusion | null;
  config: Record<string, string>;
  /** Etiquetas (tags): no se mueven nunca */
  tags: Record<string, Etiqueta>;
  /** Pila de stash, el más reciente primero */
  stash: Guardado[];
  /** Búsqueda binaria en curso con git bisect */
  bisect?: Biseccion | null;
  /** GitHub: URL (sin .git) → repositorio sin directorio de trabajo. Lo comparten tu repositorio y el de Luis */
  servidor?: Record<string, Repo>;
  /** Solo en el servidor: el repositorio se renombró y esta URL redirige a la nueva (sin .git) */
  movidoA?: string;
  /** Solo en el servidor: los issues del repositorio */
  issues?: Issue[];
  /** Solo en el servidor: los pull requests */
  prs?: PullRequest[];
  /** Solo en el servidor: ramas protegidas por un ruleset */
  reglas?: Record<string, Regla>;
  /** Solo en el servidor: este repositorio es un fork de esa URL (sin .git) */
  forkDe?: string;
  /** Solo en el servidor: quienes, además del dueño, pueden escribir */
  colaboradores?: string[];
  /** Solo en el servidor: hitos y releases */
  hitos?: Hito[];
  releases?: Release[];
  /** Solo en el servidor: las ejecuciones de GitHub Actions, la más vieja primero */
  ejecuciones?: Ejecucion[];
  /** Solo en el servidor: los secrets de Actions (Settings → Secrets and variables) */
  secretos?: Record<string, string>;
  /** Solo en el servidor: las variables de configuración de Actions */
  variables?: Record<string, string>;
  /** Solo en el servidor: las claves de caché que guardaron los workflows */
  caches?: string[];
  /** Solo en el servidor: environments y despliegues */
  entornos?: Record<string, EntornoDespliegue>;
  despliegues?: Despliegue[];
  /** Solo en el servidor: GitHub Pages (Source: GitHub Actions) y lo que está publicado */
  pages?: { sitio?: { commit: string; archivos: string[] } };
  /** Remotos configurados: nombre → URL */
  remotos?: Record<string, string>;
  /** Ramas de seguimiento: 'origin/main' → commit. Es tu última foto del remoto, no el remoto */
  seguimiento?: Record<string, string>;
  /** Rama local → su rama de seguimiento ('origin/main'), su «upstream» */
  upstream?: Record<string, string>;
  /** Rama por defecto de cada remoto (origin/HEAD), la que deja git clone */
  cabezas?: Record<string, string>;
  /** El repositorio de Luis, el compañero que también empuja a GitHub */
  luis?: Repo | null;
  /** Se mezcla en los hashes: dos personas no generan el mismo commit aunque hagan lo mismo */
  sal?: string;
}

/** git bisect: el commit malo, los buenos y dónde estaba HEAD al empezar */
export interface Biseccion { malo: string | null; buenos: string[]; inicio: Head }

export interface Resultado {
  repo: Repo;
  salida: string;
  error: boolean;
}

export const RAMA_INICIAL = 'main';
const AUTOR = { nombre: 'Ana García', correo: 'ana@ejemplo.com' };

export function repoVacio(): Repo {
  return {
    commits: {}, ramas: {}, ordenRamas: [], colores: {}, head: { tipo: 'rama', rama: RAMA_INICIAL },
    indice: {}, trabajo: {}, contador: 0, reflog: [], anterior: null, fusion: null, config: {}, tags: {}, stash: [],
  };
}

export function clonar(repo: Repo): Repo {
  return structuredClone(repo);
}

/** Commit al que apunta HEAD, o null si la rama todavía no tiene commits */
export function commitDeHead(repo: Repo): string | null {
  if (repo.head.tipo === 'suelto') return repo.head.commit;
  return repo.ramas[repo.head.rama] ?? null;
}

export function arbolDeHead(repo: Repo): Archivos {
  const id = commitDeHead(repo);
  return id ? repo.commits[id].arbol : {};
}

/** Todos los commits alcanzables desde un commit (él incluido) */
export function ancestros(repo: Repo, id: string): Set<string> {
  const vistos = new Set<string>();
  const pila = [id];
  while (pila.length) {
    const x = pila.pop()!;
    if (vistos.has(x)) continue;
    vistos.add(x);
    pila.push(...repo.commits[x].padres);
  }
  return vistos;
}

/** Commits que se pueden alcanzar desde alguna rama o desde HEAD; los demás quedaron huérfanos */
export function alcanzables(repo: Repo): Set<string> {
  const r = new Set<string>();
  const puntas = [...Object.values(repo.ramas), ...Object.values(repo.tags ?? {}).map((t) => t.id), ...Object.values(repo.seguimiento ?? {})];
  const h = commitDeHead(repo);
  if (h) puntas.push(h);
  for (const p of puntas) for (const id of ancestros(repo, p)) r.add(id);
  return r;
}

// ---------- .gitignore ----------

function patronesIgnorados(repo: Repo): string[] {
  const g = repo.trabajo['.gitignore'];
  if (!g) return [];
  return g.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

function coincide(patron: string, nombre: string): boolean {
  const base = nombre.split('/').pop()!;
  if (patron.endsWith('/')) return nombre.startsWith(patron) || nombre.includes(`/${patron}`);
  if (patron.includes('*')) {
    const re = new RegExp(`^${patron.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`);
    return re.test(base) || re.test(nombre);
  }
  return nombre === patron || base === patron || nombre.startsWith(`${patron}/`);
}

/** Un archivo sin seguimiento que el .gitignore manda ignorar */
export function ignorado(repo: Repo, nombre: string): boolean {
  if (nombre in repo.indice) return false;
  return patronesIgnorados(repo).some((p) => coincide(p, nombre));
}

// ---------- estado de los archivos ----------

export type EstadoTrabajo = 'sin-seguimiento' | 'ignorado' | 'modificado' | 'eliminado' | 'conflicto' | 'igual';
export type EstadoIndice = 'nuevo' | 'modificado' | 'eliminado';

/** Cómo está cada archivo del directorio de trabajo respecto al índice */
export function estadoTrabajo(repo: Repo): Record<string, EstadoTrabajo> {
  const r: Record<string, EstadoTrabajo> = {};
  const nombres = new Set([...Object.keys(repo.trabajo), ...Object.keys(repo.indice)]);
  const enConflicto = new Set(repo.fusion?.conflictos ?? []);
  for (const n of [...nombres].sort()) {
    if (enConflicto.has(n)) r[n] = 'conflicto';
    else if (!(n in repo.indice)) r[n] = ignorado(repo, n) ? 'ignorado' : 'sin-seguimiento';
    else if (!(n in repo.trabajo)) r[n] = 'eliminado';
    else r[n] = repo.trabajo[n] === repo.indice[n] ? 'igual' : 'modificado';
  }
  return r;
}

/** Cambios preparados: lo que el próximo commit cambiaría respecto a HEAD */
export function cambiosPreparados(repo: Repo): Record<string, EstadoIndice> {
  const r: Record<string, EstadoIndice> = {};
  const base = arbolDeHead(repo);
  const enConflicto = new Set(repo.fusion?.conflictos ?? []);
  const nombres = new Set([...Object.keys(base), ...Object.keys(repo.indice)]);
  for (const n of [...nombres].sort()) {
    if (enConflicto.has(n)) continue;
    if (!(n in base)) r[n] = 'nuevo';
    else if (!(n in repo.indice)) r[n] = 'eliminado';
    else if (base[n] !== repo.indice[n]) r[n] = 'modificado';
  }
  return r;
}

const iguales = (a: Archivos, b: Archivos) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && a[k] === b[k]);
};

// ---------- hashes y referencias ----------

/** Hash corto determinista (7 cifras hexadecimales), como el de git --oneline */
function hash(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // Mezcla final para repartir mejor los bits en hashes cortos
  h = (h ^ (h >>> 15)) >>> 0;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h = (h ^ (h >>> 12)) >>> 0;
  return h.toString(16).padStart(8, '0').slice(0, 7);
}

/**
 * Busca un commit: HEAD, una rama, un hash o un prefijo de al menos 4 caracteres, HEAD@{n},
 * y cualquiera de ellos seguido de ~n o ^n (HEAD~2, main^, HEAD^2…).
 */
export function resolverCommit(repo: Repo, ref: string): string | null {
  const m = /^(.+?)((?:[~^]\d*)*)$/.exec(ref);
  if (!m) return null;
  let id = resolverBase(repo, m[1]);
  for (const [, op, num] of m[2].matchAll(/([~^])(\d*)/g)) {
    if (!id) return null;
    const n = num === '' ? 1 : Number(num);
    if (op === '~') {
      for (let i = 0; i < n && id; i++) id = repo.commits[id].padres[0] ?? null;
    } else if (n > 0) {
      id = repo.commits[id].padres[n - 1] ?? null;
    }
  }
  return id;
}

function resolverBase(repo: Repo, ref: string): string | null {
  if (ref === 'HEAD' || ref === '@') return commitDeHead(repo);
  const rl = /^HEAD@\{(\d+)\}$/.exec(ref);
  if (rl) return repo.reflog[Number(rl[1])]?.id ?? null;
  if (ref in repo.ramas) return repo.ramas[ref];
  if (repo.tags && ref in repo.tags) return repo.tags[ref].id;
  // Ramas de seguimiento: origin/main, remotes/origin/main, origin (su rama por defecto) y @{u}
  const seg = repo.seguimiento ?? {};
  const remota = ref.replace(/^(refs\/)?remotes\//, '');
  if (remota in seg) return seg[remota];
  if (repo.cabezas?.[ref]) return seg[`${ref}/${repo.cabezas[ref]}`] ?? null;
  const u = /^(.*)@\{(u|upstream)\}$/.exec(ref);
  if (u) {
    const rama = u[1] || (repo.head.tipo === 'rama' ? repo.head.rama : '');
    const up = repo.upstream?.[rama];
    return up ? seg[up] ?? null : null;
  }
  if (/^[0-9a-f]{4,}$/.test(ref)) {
    const c = Object.keys(repo.commits).filter((id) => id.startsWith(ref));
    if (c.length === 1) return c[0];
  }
  return null;
}

// ---------- análisis de la línea ----------

/** Separa una línea en palabras respetando comillas simples y dobles */
export function separar(linea: string): string[] {
  const r: string[] = [];
  let actual = '';
  let comilla: string | null = null;
  let hay = false;
  for (const ch of linea.trim()) {
    if (comilla) {
      if (ch === comilla) comilla = null;
      else actual += ch;
    } else if (ch === '#' && !hay && !actual) {
      break; // comentario de shell: el resto de la línea no cuenta
    } else if (ch === '"' || ch === "'") {
      comilla = ch; hay = true;
    } else if (/\s/.test(ch)) {
      if (hay || actual) { r.push(actual); actual = ''; hay = false; }
    } else {
      actual += ch; hay = true;
    }
  }
  if (hay || actual) r.push(actual);
  return r;
}

const ok = (repo: Repo, salida = ''): Resultado => ({ repo, salida, error: false });
const falla = (repo: Repo, salida: string): Resultado => ({ repo, salida, error: true });

/** Ejecuta una línea sobre una copia del repositorio. Nunca modifica el original. */
export function ejecutar(original: Repo, linea: string, profundidad = 0): Resultado {
  const repo = clonar(original);
  // «editor: ruta» y, en las líneas siguientes, el contenido: guardar un archivo desde tu editor
  if (/^editor:/.test(linea)) {
    const [cab, ...resto] = linea.split('\n');
    const ruta = cab.slice('editor:'.length).trim();
    if (!ruta) return falla(repo, 'editor: falta la ruta del archivo');
    repo.trabajo[ruta] = resto.join('\n').replace(/\n+$/, '');
    return ok(repo);
  }
  // «luis: …» lo hace Luis en su computadora; «github: …», alguien en la web de GitHub
  const quien = /^(luis|github):\s*(.*)$/.exec(linea.trim());
  if (quien) return quien[1] === 'luis' ? comoLuis(repo, quien[2]) : enGithub(repo, quien[2]);
  // «# plan: …» al final de git rebase -i: lo que la persona escribiría en el editor
  const [antesDelPlan, plan] = linea.split(/\s+#\s*plan:\s*/);
  linea = antesDelPlan;
  const p = separar(linea);
  if (p.length === 0) return ok(repo);

  // Comandos de shell que el temario usa para tocar archivos
  switch (p[0]) {
    case 'echo': return echo(repo, p.slice(1));
    case 'rm': return borrarArchivo(repo, p.slice(1));
    case 'cat': return cat(repo, p.slice(1));
    case 'touch': for (const n of p.slice(1)) repo.trabajo[n] ??= ''; return ok(repo);
    case 'mv': return moverArchivo(repo, p[1], p[2]);
    case 'ls': return ok(repo, Object.keys(repo.trabajo).filter((n) => !n.startsWith('.')).map((n) => n.split('/')[0]).filter((n, i, a) => a.indexOf(n) === i).sort().join('  '));
    case 'mkdir': return ok(repo);
    case 'gh': return gh(repo, p.slice(1));
    case 'git': break;
    default: return falla(repo, `${p[0]}: este visualizador solo simula git y unos pocos comandos de archivos`);
  }

  const [sub, ...args] = p.slice(1);
  switch (sub) {
    case 'init': return ok(conservando(repo, repoVacio()), 'Inicializado repositorio Git vacío en .git/');
    case 'clone': return clone(repo, args);
    case 'remote': return remote(repo, args);
    case 'push': case 'fetch': case 'pull': {
      const aviso = avisoMovido(repo, args);
      const res = sub === 'push' ? push(repo, args) : sub === 'fetch' ? fetch(repo, args) : pull(repo, args);
      return aviso ? { ...res, salida: aviso + res.salida } : res;
    }
    case 'config': return config(repo, args);
    case 'add': return add(repo, args);
    case 'commit': return commit(repo, args);
    case 'branch': return branch(repo, args);
    case 'switch': return cambiar(repo, args);
    case 'checkout': return checkout(repo, args);
    case 'restore': return restore(repo, args);
    case 'rm': return gitRm(repo, args);
    case 'mv': return gitMv(repo, args);
    case 'status': return ok(repo, args.includes('-s') || args.includes('--short') ? statusCorto(repo) : status(repo));
    case 'log': return log(repo, args);
    case 'show': return show(repo, args);
    case 'diff': return diff(repo, args);
    case 'reset': return reset(repo, args);
    case 'revert': return revert(repo, args);
    case 'reflog': return ok(repo, repo.reflog.map((e, i) => `${e.id} HEAD@{${i}}: ${e.accion}`).join('\n'));
    case 'merge': return merge(repo, args);
    case 'rebase': return rebase(repo, args, plan ?? null);
    case 'cherry-pick': return cherryPick(repo, args);
    case 'tag': return tag(repo, args);
    case 'stash': return stash(repo, args);
    case 'blame': return blame(repo, args);
    case 'grep': return grep(repo, args);
    case 'cat-file': return catFile(repo, args);
    case 'ls-tree': return lsTree(repo, args);
    case 'hash-object': {
      const archivo = args.find((a) => !a.startsWith('-'));
      if (!archivo || !(archivo in repo.trabajo)) return falla(repo, `fatal: no se pudo abrir '${archivo ?? ''}' para leer`);
      return ok(repo, idBlob(repo.trabajo[archivo]));
    }
    case 'bisect': return bisect(repo, args);
    case 'rev-parse': {
      const salidas: string[] = [];
      for (const a of args.filter((x) => !x.startsWith('-'))) {
        if (args.includes('--abbrev-ref') && a === 'HEAD') { salidas.push(repo.head.tipo === 'rama' ? repo.head.rama : 'HEAD'); continue; }
        const id = resolverCommit(repo, a);
        if (!id) return falla(repo, `fatal: argumento ambiguo '${a}': revisión desconocida o ruta fuera del árbol de trabajo.`);
        salidas.push(id);
      }
      return ok(repo, salidas.join('\n'));
    }
    default: {
      // Alias: git los expande solo si no hay un comando con ese nombre
      const alias = sub ? repo.config[`alias.${sub}`] : undefined;
      if (alias !== undefined) {
        if (alias.startsWith('!')) return falla(repo, `git ${sub}: este visualizador no ejecuta alias de shell (los que empiezan con !)`);
        if (profundidad > 5) return falla(repo, `fatal: bucle de alias detectado: la expansión de '${sub}' no termina`);
        const resto = args.map((a) => (/[\s"']/.test(a) || a === '' ? `"${a}"` : a)).join(' ');
        return ejecutar(repo, `git ${alias}${resto ? ' ' + resto : ''}`, profundidad + 1);
      }
      return falla(repo, `git ${sub ?? ''}: comando aún no simulado en este visualizador`);
    }
  }
}

/** Ejecuta varias líneas seguidas; se detiene en la primera que falle */
export function ejecutarTodo(repo: Repo, lineas: string[]): Resultado {
  let r: Resultado = ok(repo);
  for (const l of lineas) {
    r = ejecutar(r.repo, l);
    if (r.error) throw new Error(`Falló «${l}»: ${r.salida}`);
  }
  return r;
}

// ---------- remotos: GitHub, Luis, clone, remote, push, fetch y pull ----------
//
// El servidor (URL → repositorio sin directorio de trabajo) lo comparten tu repositorio y el de Luis:
// lo que uno empuja, el otro lo trae con fetch. Los commits viajan tal cual, con el mismo id.

const LUIS = { nombre: 'Luis Pérez', correo: 'luis@ejemplo.com' };

/** La URL sin «.git» al final: github.com/ana/recetario y github.com/ana/recetario.git son el mismo */
const claveUrl = (url: string) => url.replace(/\.git$/, '').replace(/\/$/, '');

function servidorDe(repo: Repo, url: string): Repo | null {
  return buscarServidor(repo, url)?.srv ?? null;
}

/** El repositorio de GitHub de esa URL, siguiendo la redirección si se renombró: su URL actual y su estado */
export function buscarServidor(repo: Repo, url: string): { clave: string; srv: Repo; movido: boolean } | null {
  let clave = claveUrl(url);
  let srv = repo.servidor?.[clave];
  const movido = Boolean(srv?.movidoA);
  if (srv?.movidoA) { clave = srv.movidoA; srv = repo.servidor?.[clave]; }
  return srv ? { clave, srv, movido } : null;
}

/** Palabras que cierran un issue al llegar a la rama por defecto: «Closes #12», «fixes #3», «resolved #7»… */
const PALABRAS_CIERRE = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/gi;

/** Si la rama por defecto del servidor avanzó, cierra los issues que nombran sus commits nuevos */
function cerrarPorPalabras(srv: Repo, rama: string, viejo: string | undefined, nuevo: string) {
  const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
  if (rama !== defecto || !srv.issues?.length) return;
  const antes = viejo && viejo in srv.commits ? ancestros(srv, viejo) : new Set<string>();
  for (const id of ancestros(srv, nuevo)) {
    if (antes.has(id)) continue;
    for (const m of srv.commits[id].mensaje.matchAll(PALABRAS_CIERRE)) {
      const issue = srv.issues.find((x) => x.n === Number(m[1]));
      if (issue && issue.estado === 'abierto') Object.assign(issue, { estado: 'cerrado', motivo: 'completado', cerradoPor: id });
    }
  }
}

/** Corre los workflows de GitHub Actions de un evento en ese repositorio de GitHub */
function eventoActions(repo: Repo, clave: string, srv: Repo, evento: string, rama: string, commit: string, extra: Partial<Disparo> = {}, solo?: string) {
  const repositorio = clave.replace(/^https?:\/\/[^/]+\//, '');
  return dispararWorkflows(srv, evento, rama, commit, { actor: actorDe(repo), repositorio, efectos: efectosDe(srv, clave, commit), ...extra }, solo);
}

/** Lo que un workflow puede hacer en GitHub con gh: crear issues y releases */
function efectosDe(srv: Repo, clave: string, commit: string): NonNullable<Disparo['efectos']> {
  return {
    crearIssue: (titulo, cuerpo, etiquetas) => {
      srv.issues ??= [];
      const n = siguienteNumero(srv);
      srv.issues.push({ n, titulo, estado: 'abierto', ...(etiquetas.length ? { etiquetas } : {}) });
      void cuerpo;
      return n;
    },
    crearRelease: (tag, titulo, conNotas) => {
      srv.releases ??= [];
      if (srv.releases.some((x) => x.tag === tag)) return null;
      srv.tags[tag] ??= { id: commit };
      const notas = conNotas ? notasDeRelease(srv, tag, clave) : undefined;
      srv.releases.push({ tag, titulo, autor: 'github-actions', ...(notas ? { notas } : {}) });
      return tag;
    },
  };
}

/** workflow_dispatch: corre a mano un workflow (por archivo o por nombre) en una rama. Devuelve el error o el archivo */
function correrAMano(repo: Repo, clave: string, srv: Repo, nombreWf: string, rama: string, entradas: Record<string, string>): { error: string } | { archivo: string } {
  const punta = srv.ramas[rama];
  if (!punta) return { error: `could not find branch ${rama}` };
  const arbol = srv.commits[punta].arbol;
  const hallado = workflowsDe(arbol).find((x) => x.archivo.endsWith(`/${nombreWf}`) || x.workflow.nombre === nombreWf);
  if (!hallado) return { error: `could not find any workflows named ${nombreWf}` };
  const d = hallado.workflow.on.workflow_dispatch;
  if (!d) return { error: `HTTP 422: Workflow does not have 'workflow_dispatch' trigger` };
  const mal = revisarEntradas(d, entradas);
  if (mal) return { error: mal };
  eventoActions(repo, clave, srv, 'workflow_dispatch', rama, punta, Object.keys(entradas).length ? { entradas } : {}, hallado.archivo);
  return { archivo: hallado.archivo };
}

/** Las entradas de -f clave=valor (gh) o --input clave=valor (web) */
function entradasDe(args: string[], opciones: string[]): Record<string, string> {
  const r: Record<string, string> = {};
  args.forEach((a, i) => {
    if (!opciones.includes(a)) return;
    const m = /^([^=]+)=(.*)$/.exec(args[i + 1] ?? '');
    if (m) r[m[1]] = m[2];
  });
  return r;
}

/** Tras un push a una rama: los workflows de push y los de los PR abiertos desde esa rama */
function trasPush(repo: Repo, clave: string, srv: Repo, rama: string, commit: string, antes?: string) {
  eventoActions(repo, clave, srv, 'push', rama, commit, antes ? { antes } : {});
  for (const pr of srv.prs ?? []) {
    if (pr.estado === 'abierto' && !pr.desde && pr.rama === rama) eventoActions(repo, clave, srv, 'pull_request', pr.base, commit, { pr: pr.n, accion: 'synchronize', antes: srv.ramas[pr.base], ramaPr: pr.rama });
  }
}

/** Generate release notes: los PR fusionados desde la release anterior hasta la etiqueta */
function notasDeRelease(srv: Repo, tag: string, clave: string): string[] {
  const anterior = (srv.releases ?? []).filter((x) => x.tag !== tag).at(-1);
  const antes = anterior && srv.tags[anterior.tag] ? ancestros(srv, srv.tags[anterior.tag].id) : new Set<string>();
  const ahora = ancestros(srv, srv.tags[tag].id);
  return (srv.prs ?? []).filter((p) => p.estado === 'fusionado' && p.fusion && ahora.has(p.fusion) && !antes.has(p.fusion))
    .map((p) => `${p.titulo} by @${p.autor ?? duenoDe(p.desde ?? clave)} in #${p.n}`);
}

/** El dueño de un repositorio de GitHub: «ana» en https://github.com/ana/recetario */
export const duenoDe = (url: string) => claveUrl(url).replace(/^https?:\/\/[^/]+\//, '').split('/')[0];

/** Quién ejecuta: Ana, salvo en el repositorio de Luis */
const actorDe = (repo: Repo) => (repo.sal === 'luis' ? 'luis' : 'ana');

/**
 * ¿Puede escribir? Los repositorios de Ana admiten a Ana y a Luis (como en las secciones anteriores).
 * Los de cualquier otra persona, solo a su dueño y a quienes invitó.
 */
function puedeEscribir(actor: string, clave: string, srv: Repo): boolean {
  const dueno = duenoDe(clave);
  return actor === dueno || dueno === 'ana' || (srv.colaboradores ?? []).includes(actor);
}

/** La punta de la rama de un PR: la copiada desde el fork, o la rama del mismo repositorio */
export const cabezaDe = (srv: Repo, pr: PullRequest) => (pr.desde ? pr.cabeza : srv.ramas[pr.rama]);

/** Issues y pull requests comparten numeración */
const siguienteNumero = (srv: Repo) => Math.max(0, ...(srv.issues ?? []).map((x) => x.n), ...(srv.prs ?? []).map((x) => x.n)) + 1;

/** Fusión de tres vías entre dos commits del mismo repositorio: el árbol resultante, o los archivos en conflicto */
export function fusionarArboles(repo: Repo, a: string, b: string): { arbol: Archivos; conflictos: string[] } {
  const base = baseDeFusion(repo, a, b);
  const o = base ? repo.commits[base].arbol : {};
  const [x, y] = [repo.commits[a].arbol, repo.commits[b].arbol];
  const arbol: Archivos = {};
  const conflictos: string[] = [];
  for (const n of new Set([...Object.keys(o), ...Object.keys(x), ...Object.keys(y)])) {
    const [vo, va, vb] = [o[n], x[n], y[n]];
    if (va === vb || vb === vo) { if (va !== undefined) arbol[n] = va; }
    else if (va === vo) { if (vb !== undefined) arbol[n] = vb; }
    else conflictos.push(n);
  }
  return { arbol, conflictos: conflictos.sort() };
}

/** Los archivos en conflicto de un PR abierto (vacío si se puede fusionar) */
export function conflictosDePr(srv: Repo, pr: PullRequest): string[] {
  const [b, h] = [srv.ramas[pr.base], cabezaDe(srv, pr)];
  if (!b || !h || ancestros(srv, h).has(b) || ancestros(srv, b).has(h)) return [];
  return fusionarArboles(srv, b, h).conflictos;
}

/**
 * Pull requests en el GitHub simulado:
 *   github: pr <url> <rama> "título" [--base main] [--cuerpo "Closes #1"] [--borrador] [--autor luis]
 *   github: review <url> <n> --aprobar | --cambios     github: ready <url> <n>
 *   github: merge <url> <n> [--squash | --rebase] [--borrar-rama]
 *   github: protect <url> <rama> [--aprobaciones 1] [--check probar]…   (ruleset: exige PR y prohíbe force push y borrar;
 *     con --check, además, que esos checks pasen en el último commit del PR)
 */
function prEnGithub(repo: Repo, accion: string, url: string | undefined, args: string[]): Resultado {
  const b = url ? buscarServidor(repo, url) : null;
  if (!b) return falla(repo, `github: no existe el repositorio ${url ?? ''}`);
  const srv = b.srv;
  srv.prs ??= [];
  const opcion = (o: string) => { const i = args.indexOf(o); return i >= 0 ? args[i + 1] : undefined; };
  const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
  if (accion === 'protect') {
    const rama = args[0];
    if (!rama) return falla(repo, 'github: uso: github: protect <url> <rama> [--aprobaciones n]');
    const checks = args.flatMap((a, i) => (a === '--check' && args[i + 1] ? [args[i + 1]] : []));
    srv.reglas = { ...srv.reglas, [rama]: { aprobaciones: Number(opcion('--aprobaciones') ?? 0), ...(checks.length ? { checks } : {}) } };
    return ok(repo, `Ruleset activo en ${rama}: cambios solo por pull request${srv.reglas[rama].aprobaciones ? `, con ${srv.reglas[rama].aprobaciones} aprobación` : ''}${checks.length ? `; checks obligatorios: ${checks.join(', ')}` : ''}; sin force push ni borrado`);
  }
  if (accion === 'pr') {
    const [cabecera, titulo] = args.filter((a, i) => !a.startsWith('-') && !['--base', '--cuerpo', '--autor'].includes(args[i - 1]));
    const base = opcion('--base') ?? defecto;
    if (!cabecera || !titulo) return falla(repo, 'github: uso: github: pr <url> [dueño:]<rama> "título"');
    // «luis:arreglo»: la rama arreglo del fork de luis
    const [dueno, rama] = cabecera.includes(':') ? cabecera.split(':') : [null, cabecera];
    let desde: string | undefined;
    let punta = srv.ramas[rama];
    if (dueno && dueno !== duenoDe(b.clave)) {
      desde = Object.keys(repo.servidor ?? {}).find((k) => repo.servidor![k].forkDe === b.clave && duenoDe(k) === dueno);
      if (!desde) return falla(repo, `github: ${dueno} no tiene un fork de ${b.clave}`);
      const fork = repo.servidor![desde];
      punta = fork.ramas[rama];
      if (punta) copiarHistoria(fork, srv, punta);
    }
    if (!punta) return falla(repo, `github: la rama ${rama} no está en GitHub: súbela primero con git push`);
    if (!(base in srv.ramas)) return falla(repo, `github: la rama base ${base} no existe`);
    if (punta === srv.ramas[base] || ancestros(srv, srv.ramas[base]).has(punta)) return falla(repo, `github: ${base} y ${cabecera} son idénticas: no hay nada que comparar`);
    if (srv.prs.some((x) => x.rama === rama && x.desde === desde && x.base === base && x.estado === 'abierto')) return falla(repo, `github: ya hay un PR abierto de ${cabecera} a ${base}`);
    const n = siguienteNumero(srv);
    const cuerpo = opcion('--cuerpo');
    const autor = opcion('--autor');
    srv.prs.push({ n, titulo, rama, base, estado: 'abierto', ...(autor ? { autor: autor === 'luis' ? 'luis' : autor } : {}), ...(desde ? { desde, cabeza: punta } : {}), ...(cuerpo ? { cuerpo } : {}), ...(args.includes('--borrador') ? { borrador: true } : {}) });
    eventoActions(repo, b.clave, srv, 'pull_request', base, punta, { pr: n, accion: 'opened', antes: srv.ramas[base], ramaPr: rama });
    return ok(repo, `PR #${n} abierto: ${titulo} (${cabecera} → ${base})`);
  }
  const n = Number(args[0]);
  const pr = srv.prs.find((x) => x.n === n);
  if (!pr) return falla(repo, `github: no existe el PR #${args[0] ?? ''}`);
  if (pr.estado !== 'abierto') return falla(repo, `github: el PR #${n} no está abierto`);
  if (accion === 'review') {
    pr.revision = args.includes('--cambios') ? 'cambios' : 'aprobado';
    return ok(repo, `Revisión del PR #${n}: ${pr.revision === 'aprobado' ? 'aprobado' : 'cambios pedidos'}`);
  }
  if (accion === 'ready') {
    delete pr.borrador;
    return ok(repo, `PR #${n} listo para revisión`);
  }
  // merge
  if (pr.borrador) return falla(repo, `github: el PR #${n} es un borrador: márcalo como listo (Ready for review) antes de fusionar`);
  const regla = srv.reglas?.[pr.base];
  if (regla?.aprobaciones && pr.revision !== 'aprobado') return falla(repo, `github: Merging is blocked. El ruleset de ${pr.base} exige ${regla.aprobaciones} aprobación${pr.revision === 'cambios' ? ', y hay cambios pedidos' : ''}`);
  const [base, cabeza] = [srv.ramas[pr.base], cabezaDe(srv, pr)];
  if (!cabeza) return falla(repo, `github: la rama ${pr.rama} ya no existe`);
  for (const nombre of regla?.checks ?? []) {
    const e = estadoCheck(srv, cabeza, nombre);
    if (e === null) return falla(repo, `github: Merging is blocked. Required status check "${nombre}" is expected.`);
    if (e === 'falla' || e === 'cancelado') return falla(repo, `github: Merging is blocked. Required status check "${nombre}" is failing.`);
  }
  const metodo = args.includes('--squash') ? 'squash' : args.includes('--rebase') ? 'rebase' : 'merge';
  if (conflictosDePr(srv, pr).length) return falla(repo, `github: This branch has conflicts that must be resolved.\nConflictos en: ${conflictosDePr(srv, pr).join(', ')}`);
  srv.contador = Math.max(srv.contador, repo.contador, repo.luis?.contador ?? 0);
  srv.config['user.name'] = repo.config['user.name'] ?? AUTOR.nombre;
  const arbol = ancestros(srv, cabeza).has(base) ? srv.commits[cabeza].arbol : fusionarArboles(srv, base, cabeza).arbol;
  let nuevo: string;
  if (metodo === 'merge') {
    nuevo = nuevoCommit(srv, [base, cabeza], `Merge pull request #${n} from ${duenoDe(pr.desde ?? b.clave)}/${pr.rama}`, arbol);
  } else if (metodo === 'squash') {
    // Como GitHub: el commit del squash queda a nombre de quien hizo los commits del PR
    srv.config['user.name'] = srv.commits[cabeza].autor ?? srv.config['user.name'];
    nuevo = nuevoCommit(srv, [base], `${pr.titulo} (#${n})`, arbol);
  } else {
    const antes = ancestros(srv, base);
    const propios = [...ancestros(srv, cabeza)].filter((id) => !antes.has(id)).sort((x, y) => srv.commits[x].orden - srv.commits[y].orden);
    if (propios.some((id) => srv.commits[id].padres.length > 1)) return falla(repo, `github: This branch cannot be rebased: tiene commits de fusión`);
    nuevo = base;
    for (const id of propios) {
      const r = aplicarCambios(srv, id, srv.commits[nuevo].arbol);
      if (!r) return falla(repo, 'github: This branch cannot be rebased due to conflicts');
      srv.config['user.name'] = srv.commits[id].autor ?? srv.config['user.name'];
      nuevo = nuevoCommit(srv, [nuevo], srv.commits[id].mensaje, r);
    }
  }
  srv.ramas[pr.base] = nuevo;
  Object.assign(pr, { estado: 'fusionado', metodo, fusion: nuevo });
  // Fusionar es cerrar el PR (pull_request closed) y un push a la rama base
  eventoActions(repo, b.clave, srv, 'pull_request', pr.base, nuevo, { pr: pr.n, accion: 'closed', antes: base, ramaPr: pr.rama });
  trasPush(repo, b.clave, srv, pr.base, nuevo, base);
  cerrarPorPalabras(srv, pr.base, base, nuevo);
  if (pr.base === defecto) {
    for (const m of (pr.cuerpo ?? '').matchAll(PALABRAS_CIERRE)) {
      const issue = srv.issues?.find((x) => x.n === Number(m[1]));
      if (issue && issue.estado === 'abierto') Object.assign(issue, { estado: 'cerrado', motivo: 'completado', cerradoPor: nuevo });
    }
  }
  let extra = '';
  if (args.includes('--borrar-rama') && pr.desde) {
    const fork = repo.servidor![pr.desde];
    delete fork.ramas[pr.rama];
    fork.ordenRamas = fork.ordenRamas.filter((x) => x !== pr.rama);
    extra = `\nRama ${pr.rama} borrada en ${pr.desde.replace(/^https:\/\//, '')}`;
  } else if (args.includes('--borrar-rama') && pr.rama !== defecto) {
    delete srv.ramas[pr.rama];
    srv.ordenRamas = srv.ordenRamas.filter((x) => x !== pr.rama);
    // Como GitHub: los PR que apuntaban a la rama borrada pasan a apuntar a la base de este
    for (const otro of srv.prs) if (otro.estado === 'abierto' && otro.base === pr.rama) { otro.base = pr.base; extra += `\nPR #${otro.n}: la base cambió a ${pr.base}`; }
    extra = `\nRama ${pr.rama} borrada en GitHub` + extra;
  }
  const como = { merge: 'Create a merge commit', squash: 'Squash and merge', rebase: 'Rebase and merge' }[metodo];
  return ok(repo, `PR #${n} fusionado en ${pr.base} (${como})${extra}`);
}

/** Como GitHub: si el repositorio se renombró, la dirección vieja funciona pero avisa */
function avisoMovido(repo: Repo, args: string[]): string {
  const nombre = args.find((a) => !a.startsWith('-') && repo.remotos?.[a]) ?? 'origin';
  const url = repo.remotos?.[nombre];
  const b = url ? buscarServidor(repo, url) : null;
  return b?.movido ? `remote: This repository moved. Please use the new location:
remote:   ${b.clave}.git
` : '';
}

/** Un repositorio nuevo que conserva lo que no es del repositorio: GitHub, Luis, la configuración y la sal */
function conservando(repo: Repo, nuevo: Repo): Repo {
  nuevo.trabajo = repo.trabajo;
  nuevo.config = repo.config;
  if (repo.servidor) nuevo.servidor = repo.servidor;
  if (repo.luis) nuevo.luis = repo.luis;
  if (repo.sal) nuevo.sal = repo.sal;
  return nuevo;
}

/** Copia un commit y toda su historia de un repositorio a otro, y deja el contador por encima */
function copiarHistoria(de: Repo, a: Repo, id: string) {
  for (const x of ancestros(de, id)) a.commits[x] ??= structuredClone(de.commits[x]);
  a.contador = Math.max(a.contador, ...Object.values(a.commits).map((c) => c.orden));
}

/** Cuántos commits tiene a que no tiene b, y al revés */
function adelanteAtras(repo: Repo, a: string, b: string): [number, number] {
  const da = ancestros(repo, a);
  const db = ancestros(repo, b);
  return [[...da].filter((x) => !db.has(x)).length, [...db].filter((x) => !da.has(x)).length];
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// «luis: <comando>»: lo hace Luis, en su computadora. Comparte con nosotros solo el servidor
function comoLuis(repo: Repo, linea: string): Resultado {
  const suyo: Repo = repo.luis ? clonar(repo.luis) : { ...repoVacio(), config: { 'user.name': LUIS.nombre, 'user.email': LUIS.correo }, sal: 'luis' };
  suyo.servidor = repo.servidor;
  // Un solo reloj para los dos: lo que Luis hace ahora va después de lo que Ana ya hizo, y al revés
  suyo.contador = Math.max(suyo.contador, repo.contador);
  const r = ejecutar(suyo, linea);
  repo.servidor = r.repo.servidor;
  repo.contador = Math.max(repo.contador, r.repo.contador);
  const { servidor: _s, ...resto } = r.repo;
  repo.luis = resto as Repo;
  return { repo, salida: r.salida, error: r.error };
}

// «github: <acción>»: lo que se hace en la web de GitHub, sin terminal
//   github: new <url> [--readme]                          crea el repositorio (con un README, si se pide)
//   github: edit <url> <archivo> "<texto>" -m "<msj>" [--autor luis] [--rama <rama>]   edita un archivo y confirma
function enGithub(repo: Repo, linea: string): Resultado {
  const [accion, url, ...args] = separar(linea);
  repo.servidor ??= {};
  if (accion === 'new') {
    if (!url) return falla(repo, 'github: falta la URL del repositorio');
    if (servidorDe(repo, url)) return falla(repo, `github: el repositorio ${url} ya existe`);
    const srv: Repo = { ...repoVacio(), sal: 'github', config: { 'user.name': repo.config['user.name'] ?? AUTOR.nombre } };
    if (args.includes('--readme')) {
      const nombre = claveUrl(url).split('/').pop();
      const id = nuevoCommit(srv, [], 'Initial commit', { 'README.md': `# ${nombre}` });
      srv.ramas[RAMA_INICIAL] = id;
      registrarRama(srv, RAMA_INICIAL);
    }
    repo.servidor[claveUrl(url)] = srv;
    return ok(repo, `Repositorio creado en GitHub: ${claveUrl(url)}`);
  }
  if (accion === 'edit') {
    const srv = url ? servidorDe(repo, url) : null;
    if (!srv) return falla(repo, `github: no existe el repositorio ${url ?? ''}`);
    const [archivo, texto] = args.filter((a, i) => !a.startsWith('-') && !['-m', '--autor', '--rama'].includes(args[i - 1]));
    const opcion = (o: string) => { const i = args.indexOf(o); return i >= 0 ? args[i + 1] : undefined; };
    const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
    const rama = opcion('--rama') ?? defecto;
    // Como en la web («Create a new branch for this commit»): una rama que no existe nace de la rama por defecto
    const nueva = !(rama in srv.ramas) && Boolean(srv.ramas[defecto]);
    const base = srv.ramas[rama] ?? srv.ramas[defecto];
    if (!base || !archivo || texto === undefined) return falla(repo, 'github: uso: github: edit <url> <archivo> "<texto>" -m "<mensaje>"');
    if (nueva) registrarRama(srv, rama);
    const mensaje = opcion('-m') ?? `Update ${archivo}`;
    const autor = opcion('--autor');
    srv.config['user.name'] = autor === 'luis' ? LUIS.nombre : autor ?? repo.config['user.name'] ?? AUTOR.nombre;
    srv.contador = Math.max(srv.contador, repo.contador, repo.luis?.contador ?? 0);
    srv.ramas[rama] = nuevoCommit(srv, [base], mensaje, { ...srv.commits[base].arbol, [archivo]: texto.endsWith('\n') ? texto.slice(0, -1) : texto });
    cerrarPorPalabras(srv, rama, base, srv.ramas[rama]);
    trasPush(repo, buscarServidor(repo, url!)!.clave, srv, rama, srv.ramas[rama], base);
    return ok(repo, `Commit en GitHub (${rama}): ${mensaje}`);
  }
  // Issues: github: issue <url> "título" [--etiqueta a,b] · close <url> <n> [--motivo no-planificado|duplicado]
  //         reopen <url> <n> · branch <url> <n> (Development → Create a branch, desde la rama por defecto)
  if (accion === 'issue' || accion === 'close' || accion === 'reopen' || accion === 'branch') {
    const b = url ? buscarServidor(repo, url) : null;
    if (!b) return falla(repo, `github: no existe el repositorio ${url ?? ''}`);
    const srv = b.srv;
    srv.issues ??= [];
    const opcion = (o: string) => { const i = args.indexOf(o); return i >= 0 ? args[i + 1] : undefined; };
    if (accion === 'issue') {
      const titulo = args.find((a, i) => !a.startsWith('-') && !['--etiqueta', '--autor', '--hito'].includes(args[i - 1]));
      if (!titulo) return falla(repo, 'github: uso: github: issue <url> "título"');
      const n = siguienteNumero(srv);
      const etiquetas = opcion('--etiqueta')?.split(',').filter(Boolean);
      const hito = opcion('--hito');
      if (hito && !srv.hitos?.some((h) => h.titulo === hito)) return falla(repo, `github: no existe el hito «${hito}»`);
      srv.issues.push({ n, titulo, estado: 'abierto', ...(etiquetas?.length ? { etiquetas } : {}), ...(hito ? { hito } : {}) });
      return ok(repo, `Issue #${n} abierto: ${titulo}`);
    }
    const n = Number(args[0]);
    const pr = srv.prs?.find((x) => x.n === n);
    if (pr && (accion === 'close' || accion === 'reopen')) {
      if (pr.estado === 'fusionado') return falla(repo, `github: el PR #${n} ya está fusionado`);
      pr.estado = accion === 'close' ? 'cerrado' : 'abierto';
      return ok(repo, `PR #${n} ${accion === 'close' ? 'cerrado sin fusionar' : 'reabierto'}`);
    }
    const issue = srv.issues.find((x) => x.n === n);
    if (!issue) return falla(repo, `github: no existe el issue #${args[0] ?? ''}`);
    if (accion === 'close') {
      const m = opcion('--motivo');
      issue.estado = 'cerrado';
      issue.motivo = m === 'no-planificado' ? 'no planificado' : m === 'duplicado' ? 'duplicado' : 'completado';
      return ok(repo, `Issue #${n} cerrado (${issue.motivo})`);
    }
    if (accion === 'reopen') {
      issue.estado = 'abierto';
      delete issue.motivo;
      delete issue.cerradoPor;
      return ok(repo, `Issue #${n} reabierto`);
    }
    const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
    const rama = `${n}-${issue.titulo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    if (!srv.ramas[defecto]) return falla(repo, 'github: el repositorio no tiene commits');
    if (rama in srv.ramas) return falla(repo, `github: la rama ${rama} ya existe`);
    srv.ramas[rama] = srv.ramas[defecto];
    registrarRama(srv, rama);
    return ok(repo, `Rama creada en GitHub desde el issue #${n}: ${rama}`);
  }
  if (['pr', 'review', 'ready', 'merge', 'protect'].includes(accion)) return prEnGithub(repo, accion, url, args);
  if (accion === 'milestone' || accion === 'hito' || accion === 'release') {
    const b = url ? buscarServidor(repo, url) : null;
    if (!b) return falla(repo, `github: no existe el repositorio ${url ?? ''}`);
    const srv = b.srv;
    const opcion = (o: string) => { const i = args.indexOf(o); return i >= 0 ? args[i + 1] : undefined; };
    const sueltos = args.filter((a, i) => !a.startsWith('-') && !['--fecha', '--desde'].includes(args[i - 1]));
    if (accion === 'milestone') {
      // github: milestone <url> "título" [--fecha 2027-03-31] [--cerrar]
      const titulo = sueltos[0];
      if (!titulo) return falla(repo, 'github: uso: github: milestone <url> "título" [--fecha AAAA-MM-DD]');
      srv.hitos ??= [];
      const existe = srv.hitos.find((h) => h.titulo === titulo);
      if (args.includes('--cerrar')) {
        if (!existe) return falla(repo, `github: no existe el hito «${titulo}»`);
        existe.estado = 'cerrado';
        return ok(repo, `Hito cerrado: ${titulo}`);
      }
      if (existe) return falla(repo, `github: ya existe el hito «${titulo}»`);
      const fecha = opcion('--fecha');
      srv.hitos.push({ titulo, estado: 'abierto', ...(fecha ? { fecha } : {}) });
      return ok(repo, `Hito creado: ${titulo}${fecha ? ` (vence el ${fecha})` : ''}`);
    }
    if (accion === 'hito') {
      // github: hito <url> <n> "título": pone el issue #n en ese hito
      const issue = srv.issues?.find((x) => x.n === Number(sueltos[0]));
      const titulo = sueltos[1];
      if (!issue) return falla(repo, `github: no existe el issue #${sueltos[0] ?? ''}`);
      if (!titulo || !srv.hitos?.some((h) => h.titulo === titulo)) return falla(repo, `github: no existe el hito «${titulo ?? ''}»`);
      issue.hito = titulo;
      return ok(repo, `Issue #${issue.n} → hito ${titulo}`);
    }
    // github: release <url> <tag> "título" [--prerelease] [--notas]: si la etiqueta no existe, la crea en la rama por defecto
    const [tag, titulo] = sueltos;
    if (!tag) return falla(repo, 'github: uso: github: release <url> <tag> "título"');
    srv.releases ??= [];
    if (srv.releases.some((x) => x.tag === tag)) return falla(repo, `github: ya hay una release para ${tag}`);
    const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
    let creada = '';
    if (!srv.tags[tag]) {
      if (!srv.ramas[defecto]) return falla(repo, 'github: el repositorio no tiene commits');
      srv.tags[tag] = { id: srv.ramas[defecto] };
      creada = ` (etiqueta ${tag} creada en ${defecto})`;
    }
    const notas = args.includes('--notas') ? notasDeRelease(srv, tag, b.clave) : undefined;
    srv.releases.push({ tag, titulo: titulo ?? tag, ...(args.includes('--prerelease') ? { prerelease: true } : {}), ...(notas ? { notas } : {}) });
    return ok(repo, `Release publicada: ${titulo ?? tag} (${tag})${creada}${notas ? `, con notas de ${notas.length} PR` : ''}`);
  }
  // Actions en la web:
  //   github: secret <url> NOMBRE "valor"          · Settings → Secrets and variables → Actions → New repository secret
  //   github: variable <url> NOMBRE "valor"        · … → Variables → New repository variable
  //   github: run <url> <archivo> [--ref rama] [--input k=v]   · Actions → el workflow → Run workflow
  //   github: cron <url> ["cron"]                  · llega la hora de un schedule (en la rama por defecto)
  //   github: rerun <url> [n]                      · Re-run jobs de la ejecución n (la última si no se dice)
  if (accion === 'secret' || accion === 'variable' || accion === 'run' || accion === 'cron' || accion === 'rerun') {
    const b = url ? buscarServidor(repo, url) : null;
    if (!b) return falla(repo, `github: no existe el repositorio ${url ?? ''}`);
    const srv = b.srv;
    const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
    const opcion = (o: string) => { const i = args.indexOf(o); return i >= 0 ? args[i + 1] : undefined; };
    const sueltos = args.filter((a, i) => !a.startsWith('--') && !['--ref', '--input'].includes(args[i - 1]));
    if (accion === 'secret' || accion === 'variable') {
      const [nombre, valor] = sueltos;
      if (!nombre || valor === undefined) return falla(repo, `github: uso: github: ${accion} <url> NOMBRE "valor"`);
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(nombre)) return falla(repo, `github: «${nombre}»: el nombre solo puede tener letras, números y «_», y no empezar con un número`);
      if (/^GITHUB_/i.test(nombre)) return falla(repo, `github: los nombres no pueden empezar con GITHUB_`);
      if (accion === 'secret') { srv.secretos = { ...(srv.secretos ?? {}), [nombre]: valor }; return ok(repo, `Secret ${nombre} guardado en Settings → Secrets and variables → Actions`); }
      srv.variables = { ...(srv.variables ?? {}), [nombre]: valor };
      return ok(repo, `Variable ${nombre} = ${valor} guardada en Settings → Secrets and variables → Actions`);
    }
    if (accion === 'run') {
      const r = correrAMano(repo, b.clave, srv, sueltos[0] ?? '', opcion('--ref') ?? defecto, entradasDe(args, ['--input']));
      if ('error' in r) return falla(repo, `github: ${r.error}`);
      const e = srv.ejecuciones!.at(-1)!;
      return ok(repo, `Run workflow: ${e.workflow} #${e.numero} en ${e.rama}${e.entradas ? ` (${Object.entries(e.entradas).map(([k, v]) => `${k}: ${v}`).join(', ')})` : ''}`);
    }
    if (accion === 'cron') {
      const punta = srv.ramas[defecto];
      if (!punta) return falla(repo, 'github: el repositorio no tiene commits');
      const nuevas = eventoActions(repo, b.clave, srv, 'schedule', defecto, punta, sueltos[0] ? { cron: sueltos[0] } : {});
      if (!nuevas.length) return ok(repo, `Llegó la hora${sueltos[0] ? ` (${sueltos[0]})` : ''}, pero ningún workflow de ${defecto} tiene ese schedule`);
      return ok(repo, `Llegó la hora: ${nuevas.map((e) => `${e.workflow} #${e.numero} (${e.cron})`).join(', ')}`);
    }
    // rerun
    const runs = srv.ejecuciones ?? [];
    const e = sueltos[0] ? runs.find((x) => x.n === Number(sueltos[0])) : runs.at(-1);
    if (!e) return falla(repo, 'github: no hay ejecuciones para volver a correr');
    const nueva = reejecutar(srv, e, { actor: actorDe(repo), repositorio: b.clave.replace(/^https?:\/\/[^/]+\//, '') });
    if (!nueva) return falla(repo, 'github: el workflow de esa ejecución ya no es válido');
    return ok(repo, `Re-run: ${nueva.workflow} #${nueva.numero} (intento ${nueva.intento})`);
  }
  // Despliegues en la web:
  //   github: pages <url>                                  · Settings → Pages → Source: GitHub Actions
  //   github: environment <url> <nombre> [--revisor x]… [--rama patrón]… [--secret K=V]… [--variable K=V]…
  //   github: approve <url> [n] [--por x]  /  github: reject <url> [n] [--por x]   · Review deployments
  if (accion === 'pages' || accion === 'environment' || accion === 'approve' || accion === 'reject') {
    const b = url ? buscarServidor(repo, url) : null;
    if (!b) return falla(repo, `github: no existe el repositorio ${url ?? ''}`);
    const srv = b.srv;
    const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
    const valores = (o: string) => args.flatMap((a, i) => (a === o && args[i + 1] !== undefined ? [args[i + 1]] : []));
    const sueltos = args.filter((a, i) => !a.startsWith('--') && !String(args[i - 1] ?? '').startsWith('--'));
    if (accion === 'pages') {
      srv.pages ??= {};
      srv.entornos ??= {};
      // GitHub crea el environment github-pages, que solo acepta despliegues desde la rama por defecto
      srv.entornos['github-pages'] ??= { ramas: [defecto] };
      return ok(repo, `GitHub Pages: Source → GitHub Actions. Environment github-pages (solo ${defecto})`);
    }
    if (accion === 'environment') {
      const nombre = sueltos[0];
      if (!nombre) return falla(repo, 'github: uso: github: environment <url> <nombre> [--revisor x] [--rama patrón] [--secret K=V]');
      srv.entornos ??= {};
      const e = (srv.entornos[nombre] ??= {});
      const revisores = valores('--revisor');
      if (revisores.length > 6) return falla(repo, 'github: un environment admite hasta 6 revisores');
      if (revisores.length) e.revisores = [...new Set([...(e.revisores ?? []), ...revisores])];
      const ramas = valores('--rama');
      if (ramas.length) e.ramas = [...new Set([...(e.ramas ?? []), ...ramas])];
      const pares = (o: string) => Object.fromEntries(valores(o).map((x) => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }).filter(([k]) => k));
      if (valores('--secret').length) e.secretos = { ...(e.secretos ?? {}), ...pares('--secret') };
      if (valores('--variable').length) e.variables = { ...(e.variables ?? {}), ...pares('--variable') };
      const partes = [e.revisores?.length ? `revisores: ${e.revisores.join(', ')}` : '', e.ramas?.length ? `ramas: ${e.ramas.join(', ')}` : '', e.secretos ? `secrets: ${Object.keys(e.secretos).join(', ')}` : ''].filter(Boolean);
      return ok(repo, `Environment ${nombre}${partes.length ? ` (${partes.join('; ')})` : ''}`);
    }
    // approve / reject
    const runs = srv.ejecuciones ?? [];
    const e = sueltos[0] ? runs.find((x) => x.n === Number(sueltos[0])) : [...runs].reverse().find((x) => x.estado === 'esperando');
    if (!e) return falla(repo, 'github: no hay ninguna ejecución esperando una aprobación');
    const quien = valores('--por')[0] ?? duenoDe(b.clave);
    const repositorio = b.clave.replace(/^https?:\/\/[^/]+\//, '');
    const entornos = [...new Set(e.jobs.filter((j) => j.estado === 'esperando').map((j) => j.entorno))].join(', ');
    const error = revisarDespliegue(srv, e, accion === 'approve', quien, { repositorio, efectos: efectosDe(srv, b.clave, e.commit) });
    if (error) return falla(repo, `github: ${error}`);
    return ok(repo, accion === 'approve' ? `${quien} aprobó el despliegue a ${entornos}: ${e.workflow} #${e.numero} sigue (${e.estado === 'ok' ? 'pasó' : e.estado === 'falla' ? 'falló' : e.estado})` : `${quien} rechazó el despliegue a ${entornos}: ${e.workflow} #${e.numero} falló`);
  }
  if (accion === 'dependabot') {
    // github: dependabot <url> <paquete> <versión-nueva>: Dependabot sube la versión en package.json y abre un PR
    const b = url ? buscarServidor(repo, url) : null;
    if (!b) return falla(repo, `github: no existe el repositorio ${url ?? ''}`);
    const [paquete, version] = args;
    if (!paquete || !version) return falla(repo, 'github: uso: github: dependabot <url> <paquete> <versión>');
    const srv = b.srv;
    const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
    const punta = srv.ramas[defecto];
    const pkg = punta ? srv.commits[punta].arbol['package.json'] : undefined;
    const literal = paquete.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
    const m = pkg && new RegExp(`"${literal}":\\s*"([~^]?)([^"]+)"`).exec(pkg);
    if (!pkg || !m) return falla(repo, `github: Dependabot no encuentra ${paquete} en package.json`);
    const rama = `dependabot/npm_and_yarn/${paquete}-${version}`;
    if (rama in srv.ramas) return falla(repo, `github: Dependabot ya tiene la rama ${rama}`);
    srv.contador = Math.max(srv.contador, repo.contador, repo.luis?.contador ?? 0);
    srv.config['user.name'] = 'dependabot[bot]';
    const titulo = `Bump ${paquete} from ${m[2]} to ${version}`;
    srv.ramas[rama] = nuevoCommit(srv, [punta!], titulo, { ...srv.commits[punta!].arbol, 'package.json': pkg.replace(m[0], m[0].replace(`"${m[1]}${m[2]}"`, `"${m[1]}${version}"`)) });
    registrarRama(srv, rama);
    srv.prs ??= [];
    const n = siguienteNumero(srv);
    srv.prs.push({ n, titulo, rama, base: defecto, estado: 'abierto', autor: 'dependabot[bot]' });
    return ok(repo, `Dependabot abrió el PR #${n}: ${titulo}`);
  }
  if (accion === 'fork') {
    // github: fork <url> [--dueno ana] [--todas-las-ramas]: copia el repositorio a la cuenta de esa persona
    const b = url ? buscarServidor(repo, url) : null;
    if (!b) return falla(repo, `github: no existe el repositorio ${url ?? ''}`);
    const i = args.indexOf('--dueno');
    const dueno = i >= 0 ? args[i + 1] : 'ana';
    const clave = `https://github.com/${dueno}/${b.clave.split('/').pop()}`;
    if (repo.servidor[clave]) return falla(repo, `github: ya existe ${clave}`);
    const defecto = b.srv.head.tipo === 'rama' ? b.srv.head.rama : RAMA_INICIAL;
    const fork: Repo = { ...repoVacio(), sal: 'github', forkDe: b.clave, config: { ...b.srv.config }, contador: b.srv.contador, colores: { ...b.srv.colores } };
    const ramas = args.includes('--todas-las-ramas') ? Object.keys(b.srv.ramas) : [defecto];
    for (const rama of ramas) {
      if (!b.srv.ramas[rama]) continue;
      copiarHistoria(b.srv, fork, b.srv.ramas[rama]);
      fork.ramas[rama] = b.srv.ramas[rama];
      registrarRama(fork, rama);
    }
    fork.head = { tipo: 'rama', rama: defecto };
    for (const [t, e] of Object.entries(b.srv.tags)) { copiarHistoria(b.srv, fork, e.id); fork.tags[t] = { ...e }; }
    repo.servidor[clave] = fork;
    return ok(repo, `Fork creado: ${clave} (copia de ${b.clave})`);
  }
  if (accion === 'sync') {
    // github: sync <url-del-fork>: el botón Sync fork → Update branch. Solo avanza: si el fork divergió, se niega
    const b = url ? buscarServidor(repo, url) : null;
    if (!b?.srv.forkDe) return falla(repo, `github: ${url ?? ''} no es un fork`);
    const original = repo.servidor[b.srv.forkDe];
    const rama = args[0] ?? (b.srv.head.tipo === 'rama' ? b.srv.head.rama : RAMA_INICIAL);
    const [mio, suyo] = [b.srv.ramas[rama], original?.ramas[rama]];
    if (!suyo) return falla(repo, `github: ${b.srv.forkDe} no tiene la rama ${rama}`);
    if (mio === suyo || (mio && ancestros(b.srv, mio).has(suyo))) return ok(repo, `This branch is not behind the upstream ${duenoDe(b.srv.forkDe)}:${rama}.`);
    copiarHistoria(original, b.srv, suyo);
    if (mio && !ancestros(b.srv, suyo).has(mio)) return falla(repo, `github: tu ${rama} tiene commits que ${b.srv.forkDe.replace(/^https:\/\//, '')} no tiene. Sync fork solo ofrece «Discard commits»: resuélvelo en tu computadora.`);
    b.srv.ramas[rama] = suyo;
    return ok(repo, `Fork sincronizado: ${rama} → ${suyo}`);
  }
  if (accion === 'invite') {
    // github: invite <url> <usuario>: Settings → Collaborators → Add people (y la invitación aceptada)
    const b = url ? buscarServidor(repo, url) : null;
    const quien = args[0];
    if (!b || !quien) return falla(repo, 'github: uso: github: invite <url> <usuario>');
    b.srv.colaboradores = [...new Set([...(b.srv.colaboradores ?? []), quien])];
    return ok(repo, `${quien} aceptó la invitación: ahora puede escribir en ${b.clave.replace(/^https:\/\//, '')}`);
  }
  if (accion === 'rename') {
    // github: rename <url> <nombre-nuevo>: Settings → Repository name → Rename. La URL vieja redirige
    const b = url ? buscarServidor(repo, url) : null;
    const nombre = args[0];
    if (!b || !nombre) return falla(repo, 'github: uso: github: rename <url> <nombre-nuevo>');
    const nueva = b.clave.replace(/[^/]+$/, nombre);
    if (repo.servidor[nueva]) return falla(repo, `github: ya existe ${nueva}`);
    repo.servidor[nueva] = b.srv;
    repo.servidor[b.clave] = { ...repoVacio(), movidoA: nueva };
    for (const [k, v] of Object.entries(repo.servidor)) if (v.movidoA === b.clave) v.movidoA = nueva;
    return ok(repo, `Repositorio renombrado: ${nueva}`);
  }
  return falla(repo, `github: acción desconocida «${accion ?? ''}»`);
}

// ---------- GitHub CLI (gh) ----------
//
// Un subconjunto de gh que traduce cada orden a lo que ya simulan «github: …» y git. Trabaja sobre el
// repositorio de origin, como gh, y responde con su formato (en inglés, como lo verás).
//   gh auth status · gh repo create|clone|view · gh browse
//   gh issue create|list|view|close|reopen|develop · gh pr create|list|view|checkout|review|merge
//   gh release create|list

const comillas = (t: string) => `"${t.replace(/"/g, "'")}"`;

function gh(repo: Repo, args: string[]): Resultado {
  const [grupo, accion, ...resto] = args;
  const opcion = (...os: string[]): string | undefined => {
    for (const o of os) {
      const i = resto.indexOf(o);
      if (i >= 0) return resto[i + 1];
      const igual = resto.find((a) => a.startsWith(`${o}=`));
      if (igual) return igual.slice(o.length + 1);
    }
    return undefined;
  };
  const tiene = (...os: string[]) => os.some((o) => resto.includes(o) || resto.some((a) => a.startsWith(`${o}=`)));
  const conValor = ['-f', '--field', '-F', '--raw-field', '--ref', '--workflow', '--title', '-t', '--body', '-b', '--base', '-B', '--label', '-l', '--reason', '-r', '--name', '-n', '--source', '-s', '--remote', '--description', '-d'];
  const sueltos = resto.filter((a, i) => !a.startsWith('-') && !conValor.includes(resto[i - 1]));
  /** Ejecuta varias líneas seguidas; se detiene en la primera que falla */
  const correr = (r: Repo, lineas: string[]): Resultado => {
    let res: Resultado = ok(r);
    const salidas: string[] = [];
    for (const l of lineas) {
      res = ejecutar(res.repo, l);
      if (res.salida) salidas.push(res.salida);
      if (res.error) return { ...res, salida: salidas.join('\n') };
    }
    return { ...res, salida: salidas.join('\n') };
  };

  if (!grupo) return falla(repo, 'Work seamlessly with GitHub from the command line.\n\nUSAGE\n  gh <command> <subcommand> [flags]');
  if (grupo === 'auth') return accion === 'status'
    ? ok(repo, 'github.com\n  ✓ Logged in to github.com account ana (keyring)\n  - Active account: true\n  - Git operations protocol: https')
    : falla(repo, `gh auth ${accion ?? ''}: en este visualizador ya iniciaste sesión como ana`);

  if (grupo === 'repo' && accion === 'create') {
    const nombre = sueltos[0];
    if (!nombre) return falla(repo, 'X name argument required when not running interactively');
    const completo = nombre.includes('/') ? nombre : `ana/${nombre}`;
    const url = `https://github.com/${completo}.git`;
    const lineas = [`github: new ${url}`];
    const salida = [`✓ Created repository ${completo} on github.com`, `  https://github.com/${completo}`];
    if (tiene('--source', '-s')) {
      if (commitDeHead(repo) === null && tiene('--push')) return falla(repo, 'X current directory has no commits to push');
      const remoto = opcion('--remote') ?? 'origin';
      if (repo.remotos?.[remoto]) return falla(repo, `X Unable to add remote "${remoto}": ya existe`);
      lineas.push(`git remote add ${remoto} ${url}`);
      salida.push(`✓ Added remote ${url}`);
      if (tiene('--push')) {
        if (repo.head.tipo !== 'rama') return falla(repo, 'X no estás en una rama');
        lineas.push(`git push -u ${remoto} ${repo.head.rama}`);
        salida.push(`✓ Pushed commits to ${url}`);
      }
    }
    const r = correr(repo, lineas);
    return r.error ? r : ok(r.repo, salida.join('\n'));
  }
  if (grupo === 'repo' && accion === 'clone') {
    const nombre = sueltos[0];
    if (!nombre) return falla(repo, 'cannot clone: repository argument required');
    return ejecutar(repo, `git clone https://github.com/${nombre.includes('/') ? nombre : `ana/${nombre}`}.git ${sueltos[1] ?? ''}`);
  }

  // Lo demás trabaja sobre el repositorio de origin
  const url = repo.remotos?.origin ?? Object.values(repo.remotos ?? {})[0];
  if (!url) return falla(repo, 'no git remotes found');
  const b = buscarServidor(repo, url);
  if (!b) return falla(repo, `GraphQL: Could not resolve to a Repository with the name '${claveUrl(url).replace(/^https:\/\/github\.com\//, '')}'.`);
  const nombre = b.clave.replace(/^https:\/\/github\.com\//, '');
  const web = b.clave;
  const srv = b.srv;
  const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
  const actual = repo.head.tipo === 'rama' ? repo.head.rama : null;

  if (grupo === 'browse' || (grupo === 'repo' && accion === 'view' && tiene('--web', '-w'))) return ok(repo, `Opening ${web.replace(/^https:\/\//, '')} in your browser.`);
  if (grupo === 'repo' && accion === 'view') {
    const readme = srv.ramas[defecto] ? srv.commits[srv.ramas[defecto]].arbol['README.md'] : undefined;
    return ok(repo, `${nombre}\n${readme ? `\n${readme}` : '\nThis repository does not have a README'}\n\nView this repository on GitHub: ${web}`);
  }

  if (grupo === 'issue') {
    const issues = srv.issues ?? [];
    if (accion === 'create') {
      const titulo = opcion('--title', '-t');
      if (!titulo) return falla(repo, 'must provide `--title` and `--body` when not running interactively');
      const etiquetas = opcion('--label', '-l');
      const r = ejecutar(repo, `github: issue ${url} ${comillas(titulo)}${etiquetas ? ` --etiqueta ${etiquetas}` : ''}`);
      if (r.error) return r;
      const n = r.repo.servidor![b.clave].issues!.at(-1)!.n;
      return ok(r.repo, `\nCreating issue in ${nombre}\n\n${web}/issues/${n}`);
    }
    if (accion === 'list') {
      const abiertos = issues.filter((i) => i.estado === 'abierto');
      if (!abiertos.length) return ok(repo, `no open issues in ${nombre}`);
      return ok(repo, `\nShowing ${abiertos.length} of ${abiertos.length} open issues in ${nombre}\n\n${abiertos.map((i) => `#${i.n}  ${i.titulo}${i.etiquetas?.length ? `  ${i.etiquetas.join(', ')}` : ''}`).join('\n')}`);
    }
    const n = Number(String(sueltos[0] ?? '').replace(/^#/, ''));
    const issue = issues.find((i) => i.n === n);
    if (!issue) return falla(repo, `GraphQL: Could not resolve to an issue or pull request with the number of ${sueltos[0] ?? ''}.`);
    if (accion === 'view') return ok(repo, `${issue.titulo} ${nombre}#${n}\n${issue.estado === 'abierto' ? 'Open' : 'Closed'}${issue.etiquetas?.length ? `\nLabels: ${issue.etiquetas.join(', ')}` : ''}\n\nView this issue on GitHub: ${web}/issues/${n}`);
    if (accion === 'close') {
      if (issue.estado === 'cerrado') return ok(repo, `! Issue ${nombre}#${n} (${issue.titulo}) is already closed`);
      const motivo = opcion('--reason', '-r');
      const r = ejecutar(repo, `github: close ${url} ${n}${motivo === 'not planned' ? ' --motivo no-planificado' : ''}`);
      return r.error ? r : ok(r.repo, `✓ Closed issue ${nombre}#${n} (${issue.titulo})`);
    }
    if (accion === 'reopen') {
      const r = ejecutar(repo, `github: reopen ${url} ${n}`);
      return r.error ? r : ok(r.repo, `✓ Reopened issue ${nombre}#${n} (${issue.titulo})`);
    }
    if (accion === 'develop') {
      const r = ejecutar(repo, `github: branch ${url} ${n}`);
      if (r.error) return r;
      const rama = /: (\S+)$/.exec(r.salida)![1];
      let salida = `${web.replace(/^https:\/\//, '')}/tree/${rama}`;
      if (!tiene('--checkout', '-c')) return ok(r.repo, salida);
      const r2 = correr(r.repo, ['git fetch origin', `git switch ${rama}`]);
      if (r2.error) return r2;
      return ok(r2.repo, `${salida}\n${r2.salida}`.trim());
    }
    return falla(repo, `gh issue ${accion ?? ''}: subcomando aún no simulado en este visualizador`);
  }

  if (grupo === 'pr') {
    const prs = srv.prs ?? [];
    if (accion === 'create') {
      if (!actual) return falla(repo, 'could not determine the current branch');
      const base = opcion('--base', '-B') ?? defecto;
      if (actual === base) return falla(repo, `must be on a branch named differently than "${base}"`);
      // Si GitHub no tiene la rama, o no tiene tus últimos commits, gh pediría subirlos: sin terminal interactiva, se niega
      if (!srv.ramas[actual] || !ancestros(srv, srv.ramas[actual]).has(repo.ramas[actual])) return falla(repo, 'aborted: you must first push the current branch to a remote, or use the --head flag');
      let titulo = opcion('--title', '-t');
      if (!titulo && tiene('--fill', '-f')) titulo = repo.commits[repo.ramas[actual]].mensaje.split('\n')[0];
      if (!titulo) return falla(repo, 'must provide `--title` and `--body` (or `--fill`) when not running interactively');
      const cuerpo = opcion('--body', '-b');
      const r = ejecutar(repo, `github: pr ${url} ${actual} ${comillas(titulo)} --base ${base}${cuerpo ? ` --cuerpo ${comillas(cuerpo)}` : ''}${tiene('--draft', '-d') ? ' --borrador' : ''}`);
      if (r.error) return falla(repo, r.salida.replace(/^github: /, ''));
      const n = r.repo.servidor![b.clave].prs!.at(-1)!.n;
      return ok(r.repo, `\nCreating ${tiene('--draft', '-d') ? 'draft ' : ''}pull request for ${actual} into ${base} in ${nombre}\n\n${web}/pull/${n}`);
    }
    if (accion === 'list') {
      const abiertos = prs.filter((x) => x.estado === 'abierto');
      if (!abiertos.length) return ok(repo, `no open pull requests in ${nombre}`);
      return ok(repo, `\nShowing ${abiertos.length} of ${abiertos.length} open pull requests in ${nombre}\n\n${abiertos.map((x) => `#${x.n}  ${x.titulo}  ${x.desde ? `${duenoDe(x.desde)}:` : ''}${x.rama}${x.borrador ? '  (draft)' : ''}`).join('\n')}`);
    }
    // Sin número: el PR abierto de la rama actual
    const n = sueltos[0] ? Number(String(sueltos[0]).replace(/^#/, '')) : prs.find((x) => x.rama === actual && x.estado === 'abierto' && !x.desde)?.n;
    const pr = prs.find((x) => x.n === n);
    if (!pr) return falla(repo, sueltos[0] ? `GraphQL: Could not resolve to a PullRequest with the number of ${sueltos[0]}.` : `no pull requests found for branch "${actual ?? ''}"`);
    const estado = { abierto: pr.borrador ? 'Draft' : 'Open', fusionado: 'Merged', cerrado: 'Closed' }[pr.estado];
    if (accion === 'view') return ok(repo, `${pr.titulo} ${nombre}#${pr.n}\n${estado} • ${pr.autor ?? duenoDe(pr.desde ?? b.clave)} wants to merge into ${pr.base} from ${pr.rama}${pr.revision ? `\nReviews: ${pr.revision === 'aprobado' ? 'Approved' : 'Changes requested'}` : ''}${pr.cuerpo ? `\n\n  ${pr.cuerpo}` : ''}\n\nView this pull request on GitHub: ${web}/pull/${pr.n}`);
    if (accion === 'checks') {
      const cabeza = cabezaDe(srv, pr);
      const lista: { nombre: string; workflow: string; evento: string; estado: 'ok' | 'falla' | 'saltado' | 'cancelado' | 'esperando'; segundos: number }[] = cabeza ? checksDeCommit(srv, cabeza).map((c) => ({ ...c, estado: c.estado === 'pendiente' ? 'esperando' : c.estado })) : [];
      const obligatorios = srv.reglas?.[pr.base]?.checks ?? [];
      for (const o of obligatorios) if (!lista.some((c) => c.nombre === o)) lista.push({ nombre: o, workflow: '', evento: '', estado: 'esperando', segundos: 0 });
      if (!lista.length) return falla(repo, `no checks reported on the '${pr.rama}' branch`);
      const marca = { ok: '✓', falla: 'X', saltado: '-', cancelado: 'X', esperando: '*' } as const;
      const cuenta = (e: string) => lista.filter((c) => c.estado === e).length;
      const todoBien = lista.every((c) => c.estado === 'ok' || c.estado === 'saltado');
      const filas = lista.map((c) => `${marca[c.estado]}  ${c.workflow ? `${c.workflow}/` : ''}${c.nombre}${c.evento ? ` (${c.evento})` : ''}${obligatorios.includes(c.nombre) ? '  [required]' : ''}  ${c.estado === 'esperando' ? 'Expected — Waiting for status to be reported' : `${c.segundos}s`}`);
      const salida = `${todoBien ? 'All checks were successful' : 'Some checks were not successful'}\n${cuenta('cancelado')} cancelled, ${cuenta('falla')} failing, ${cuenta('ok')} successful, ${cuenta('saltado')} skipped, and ${cuenta('esperando')} pending checks\n\n${filas.join('\n')}`;
      return ok(repo, salida);
    }
    if (accion === 'checkout') {
      const lineas = pr.desde || !srv.ramas[pr.rama]
        ? [`git fetch origin pull/${pr.n}/head:${pr.rama}`, `git switch ${pr.rama}`]
        : pr.rama in repo.ramas ? ['git fetch origin', `git switch ${pr.rama}`, `git merge --ff-only origin/${pr.rama}`] : ['git fetch origin', `git switch ${pr.rama}`];
      return correr(repo, lineas);
    }
    if (accion === 'review') {
      const veredicto = tiene('--approve', '-a') ? '--aprobar' : tiene('--request-changes', '-r') ? '--cambios' : null;
      if (!veredicto) return falla(repo, 'did not understand desired review action: use --approve, --request-changes or --comment');
      const r = ejecutar(repo, `github: review ${url} ${pr.n} ${veredicto}`);
      return r.error ? r : ok(r.repo, veredicto === '--aprobar' ? `✓ Approved pull request ${nombre}#${pr.n}` : `+ Requested changes to pull request ${nombre}#${pr.n}`);
    }
    if (accion === 'ready') {
      const r = ejecutar(repo, `github: ready ${url} ${pr.n}`);
      return r.error ? r : ok(r.repo, `✓ Pull request ${nombre}#${pr.n} is marked as "ready for review"`);
    }
    if (accion === 'close') {
      const r = ejecutar(repo, `github: close ${url} ${pr.n}`);
      return r.error ? r : ok(r.repo, `✓ Closed pull request ${nombre}#${pr.n} (${pr.titulo})`);
    }
    if (accion === 'merge') {
      const metodo = tiene('--squash', '-s') ? 'squash' : tiene('--rebase', '-r') ? 'rebase' : tiene('--merge', '-m') ? 'merge' : null;
      if (!metodo) return falla(repo, '--merge, --rebase, or --squash required when not running interactively');
      const borrar = tiene('--delete-branch', '-d');
      const r = ejecutar(repo, `github: merge ${url} ${pr.n}${metodo === 'merge' ? '' : ` --${metodo}`}${borrar ? ' --borrar-rama' : ''}`);
      if (r.error) return falla(repo, `X Pull request ${nombre}#${pr.n} is not mergeable: ${r.salida.replace(/^github: /, '')}`);
      const verbo = { merge: 'Merged', squash: 'Squashed and merged', rebase: 'Rebased and merged' }[metodo];
      const salida = [`✓ ${verbo} pull request ${nombre}#${pr.n} (${pr.titulo})`];
      let res = r;
      if (borrar && !pr.desde && pr.rama in r.repo.ramas) {
        // Como gh: si estás en la rama del PR, vuelve a la base y la trae al día; luego borra la rama local
        const lineas = actual === pr.rama ? [`git switch ${pr.base}`, 'git fetch origin', `git merge --ff-only origin/${pr.base}`] : [];
        const r2 = correr(r.repo, [...lineas, `git branch -D ${pr.rama}`]);
        if (r2.error) return r2;
        res = r2;
        salida.push(actual === pr.rama ? `✓ Deleted local branch ${pr.rama} and switched to branch ${pr.base}` : `✓ Deleted local branch ${pr.rama}`);
      }
      if (borrar && !pr.desde) salida.push(`✓ Deleted remote branch ${pr.rama}`);
      return ok(res.repo, salida.join('\n'));
    }
    return falla(repo, `gh pr ${accion ?? ''}: subcomando aún no simulado en este visualizador`);
  }

  if (grupo === 'release') {
    if (accion === 'list') {
      const rel = [...(srv.releases ?? [])].reverse();
      if (!rel.length) return ok(repo, 'no releases found');
      const latest = rel.find((x) => !x.prerelease)?.tag;
      return ok(repo, `TITLE  TYPE  TAG NAME\n${rel.map((x) => `${x.titulo}  ${x.tag === latest ? 'Latest' : x.prerelease ? 'Pre-release' : ''}  ${x.tag}`).join('\n')}`);
    }
    if (accion === 'create') {
      const tag = sueltos[0];
      if (!tag) return falla(repo, 'could not create: no tag name provided');
      if (repo.tags?.[tag] && !srv.tags[tag]) return falla(repo, `tag ${tag} exists locally but has not been pushed to ${nombre}, please push it before continuing`);
      const titulo = opcion('--title', '-t') ?? tag;
      const r = ejecutar(repo, `github: release ${url} ${tag} ${comillas(titulo)}${tiene('--generate-notes') ? ' --notas' : ''}${tiene('--prerelease', '-p') ? ' --prerelease' : ''}`);
      return r.error ? r : ok(r.repo, `${web}/releases/tag/${tag}`);
    }
    return falla(repo, `gh release ${accion ?? ''}: subcomando aún no simulado en este visualizador`);
  }
  if (grupo === 'workflow' && accion === 'run') {
    // workflow_dispatch: corre a mano un workflow que lo admita, en la rama por defecto (o --ref)
    const nombreWf = sueltos[0];
    if (!nombreWf) return falla(repo, 'workflow name or ID required when not running interactively');
    const rama = opcion('--ref', '-r') ?? defecto;
    const r = correrAMano(repo, b.clave, srv, nombreWf, rama, entradasDe(args, ['-f', '--raw-field', '-F', '--field']));
    if ('error' in r) return falla(repo, r.error);
    const corto = r.archivo.split('/').pop();
    return ok(repo, `✓ Created workflow_dispatch event for ${corto} at ${rama}\n\nTo see runs for this workflow, try: gh run list --workflow=${corto}`);
  }
  if (grupo === 'workflow' && accion === 'list') {
    const punta = srv.ramas[defecto];
    const wfs = punta ? workflowsDe(srv.commits[punta].arbol) : [];
    if (!wfs.length) return ok(repo, 'no workflows found');
    return ok(repo, `NAME  STATE  ID\n${wfs.map((x, i) => `${x.workflow.nombre}  active  ${170000 + i}`).join('\n')}`);
  }
  if (grupo === 'secret' || grupo === 'variable') {
    const almacen = grupo === 'secret' ? 'secretos' : 'variables';
    if (accion === 'set') {
      const nombre = sueltos[0];
      const valor = opcion('--body', '-b');
      if (!nombre) return falla(repo, `must pass name argument`);
      if (valor === undefined) return falla(repo, `(simulador) escribe el valor con --body: gh ${grupo} set ${nombre} --body "…"`);
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(nombre) || /^GITHUB_/i.test(nombre)) return falla(repo, `HTTP 422: ${grupo === 'secret' ? 'Secret' : 'Variable'} names can only contain alphanumeric characters ([a-z], [A-Z], [0-9]) or underscores (_), and must not start with GITHUB_`);
      srv[almacen] = { ...(srv[almacen] ?? {}), [nombre.toUpperCase()]: valor };
      return ok(repo, `✓ Set Actions ${grupo} ${nombre.toUpperCase()} for ${b.clave.replace(/^https?:\/\//, '')}`);
    }
    if (accion === 'list') {
      const todos = Object.entries(srv[almacen] ?? {});
      if (!todos.length) return ok(repo, `no ${grupo}s found`);
      return ok(repo, todos.map(([k, v]) => (grupo === 'secret' ? `${k}  less than a minute ago` : `${k}  ${v}  less than a minute ago`)).join('\n'));
    }
    if (accion === 'delete' || accion === 'remove') {
      const nombre = sueltos[0];
      if (!nombre || !(nombre in (srv[almacen] ?? {}))) return falla(repo, `HTTP 404: Not Found`);
      const { [nombre]: _fuera, ...resto } = srv[almacen]!;
      srv[almacen] = resto;
      return ok(repo, `✓ Deleted ${grupo} ${nombre} from ${b.clave.replace(/^https?:\/\//, '')}`);
    }
  }
  if (grupo === 'run') {
    const filtro = opcion('--workflow', '-w');
    const runs = [...(srv.ejecuciones ?? [])].reverse().filter((e) => !filtro || e.archivo.endsWith(`/${filtro}`) || e.workflow === filtro);
    const marca = (e: { estado: string }) => (e.estado === 'ok' ? '✓' : e.estado === 'falla' ? 'X' : e.estado === 'esperando' || e.estado === 'pendiente' ? '*' : '-');
    const titulo = (e: Ejecucion) => (e.evento === 'schedule' ? e.workflow : e.evento === 'workflow_dispatch' ? e.workflow : srv.commits[e.commit]?.mensaje.split('\n')[0] ?? '');
    if (accion === 'list') {
      if (!runs.length) return ok(repo, 'no runs found');
      return ok(repo, `STATUS  TITLE  WORKFLOW  BRANCH  EVENT  ID\n${runs.map((e) => `${marca(e)}  ${titulo(e)}  ${e.workflow}  ${e.rama}  ${e.evento}  ${e.n}`).join('\n')}`);
    }
    const elegida = () => (sueltos[0] ? runs.find((x) => String(x.n) === sueltos[0]) : runs[0]);
    if (accion === 'view') {
      const e = elegida();
      if (!e) return falla(repo, sueltos[0] ? `could not find any workflow run with ID ${sueltos[0]}` : 'no runs found');
      if (e.error) return ok(repo, `X ${e.workflow} · ${e.n}\n${e.error}`);
      if (tiene('--log') || tiene('--log-failed')) {
        const solo = tiene('--log-failed');
        const lineas = e.jobs.flatMap((j) => j.pasos.filter((x) => (solo ? x.estado === 'falla' : x.estado !== 'saltado')).flatMap((x) => x.log.map((l) => `${j.nombre}\t${x.nombre}\t${l}`)));
        return ok(repo, lineas.join('\n') || (solo ? 'no failed steps' : 'no logs'));
      }
      const cab = `${marca(e)} ${e.rama} ${e.workflow} · ${e.n}${e.intento ? ` (attempt #${e.intento})` : ''}\nTriggered via ${e.evento}\n\nJOBS\n`;
      const jobs = e.jobs.map((j) => `${marca(j)} ${j.nombre}${j.estado === 'saltado' ? ' (skipped)' : j.estado === 'cancelado' ? ' (cancelled)' : j.estado === 'esperando' ? ` (waiting: ${j.entorno} needs approval)` : j.estado === 'pendiente' ? ' (waiting)' : ` in ${j.segundos}s`}`).join('\n');
      const art = e.artefactos?.length ? `\n\nARTIFACTS\n${e.artefactos.map((a) => a.nombre).join('\n')}` : '';
      return ok(repo, cab + jobs + art + (e.estado !== 'ok' ? `\n\nTo see what failed, try: gh run view ${e.n} --log-failed` : ''));
    }
    if (accion === 'rerun') {
      const e = elegida();
      if (!e) return falla(repo, 'no runs found');
      const nueva = reejecutar(srv, e, { actor: actorDe(repo), repositorio: b.clave.replace(/^https?:\/\/[^/]+\//, '') });
      if (!nueva) return falla(repo, 'run cannot be rerun; its workflow file may be broken');
      return ok(repo, `✓ Requested rerun of run ${e.n}`);
    }
    if (accion === 'download') {
      const e = elegida();
      const nombre = opcion('--name', '-n');
      const a = e?.artefactos?.find((x) => !nombre || x.nombre === nombre);
      if (!a) return falla(repo, 'no valid artifacts found to download');
      for (const [n, c] of Object.entries(a.archivos)) repo.trabajo[`${a.nombre}/${n}`] = c;
      return ok(repo);
    }
    return falla(repo, `gh run ${accion ?? ''}: subcomando aún no simulado en este visualizador`);
  }
  return falla(repo, `gh ${grupo}${accion ? ` ${accion}` : ''}: comando aún no simulado en este visualizador`);
}

function clone(repo: Repo, args: string[]): Resultado {
  const [url, carpeta] = args.filter((a) => !a.startsWith('-'));
  if (!url) return falla(repo, 'fatal: Tienes que especificar un repositorio para clonar.');
  const nombre = carpeta ?? claveUrl(url).split('/').pop()!;
  const srv = servidorDe(repo, url);
  if (!srv) return falla(repo, `Clonando en '${nombre}'...\nremote: Repository not found.\nfatal: repositorio '${url}' no encontrado`);
  const nuevo = conservando(repo, repoVacio());
  nuevo.trabajo = {};
  nuevo.remotos = { origin: url };
  nuevo.seguimiento = {};
  nuevo.upstream = {};
  for (const [rama, id] of Object.entries(srv.ramas)) {
    copiarHistoria(srv, nuevo, id);
    nuevo.seguimiento[`origin/${rama}`] = id;
  }
  for (const [t, e] of Object.entries(srv.tags)) { copiarHistoria(srv, nuevo, e.id); nuevo.tags[t] = { ...e }; }
  const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
  nuevo.head = { tipo: 'rama', rama: defecto };
  const punta = srv.ramas[defecto];
  if (!punta) return ok(nuevo, `Clonando en '${nombre}'...\nadvertencia: Pareces haber clonado un repositorio vacío.`);
  nuevo.cabezas = { origin: defecto };
  nuevo.ramas[defecto] = punta;
  registrarRama(nuevo, defecto);
  nuevo.upstream[defecto] = `origin/${defecto}`;
  nuevo.indice = { ...srv.commits[punta].arbol };
  nuevo.trabajo = { ...srv.commits[punta].arbol };
  nuevo.reflog = [{ id: punta, accion: `clone: from ${url}` }];
  return ok(nuevo, `Clonando en '${nombre}'...\nhecho.`);
}

function remote(repo: Repo, args: string[]): Resultado {
  repo.remotos ??= {};
  const [op, a, b] = args;
  const nombres = Object.keys(repo.remotos).sort();
  if (!op) return ok(repo, nombres.join('\n'));
  if (op === '-v' || op === '--verbose') return ok(repo, nombres.flatMap((n) => [`${n}\t${repo.remotos![n]} (fetch)`, `${n}\t${repo.remotos![n]} (push)`]).join('\n'));
  if (op === 'add') {
    if (!a || !b) return falla(repo, 'uso: git remote add <nombre> <url>');
    if (a in repo.remotos) return falla(repo, `error: el remoto ${a} ya existe.`);
    repo.remotos[a] = b;
    return ok(repo);
  }
  if (op === 'get-url') return a && a in repo.remotos ? ok(repo, repo.remotos[a]) : falla(repo, `error: No existe el remoto '${a ?? ''}'`);
  if (op === 'set-url') {
    if (!a || !(a in repo.remotos)) return falla(repo, `error: No existe el remoto '${a ?? ''}'`);
    if (!b) return falla(repo, 'uso: git remote set-url <nombre> <url>');
    repo.remotos[a] = b;
    return ok(repo);
  }
  if (op === 'rename') {
    if (!a || !(a in repo.remotos)) return falla(repo, `error: No existe el remoto '${a ?? ''}'`);
    if (!b) return falla(repo, 'uso: git remote rename <viejo> <nuevo>');
    if (b in repo.remotos) return falla(repo, `error: el remoto ${b} ya existe.`);
    repo.remotos[b] = repo.remotos[a];
    delete repo.remotos[a];
    const cambiar = (k: string) => (k.startsWith(`${a}/`) ? `${b}/${k.slice(a.length + 1)}` : k);
    repo.seguimiento = Object.fromEntries(Object.entries(repo.seguimiento ?? {}).map(([k, v]) => [cambiar(k), v]));
    repo.upstream = Object.fromEntries(Object.entries(repo.upstream ?? {}).map(([k, v]) => [k, cambiar(v)]));
    if (repo.cabezas?.[a]) { repo.cabezas[b] = repo.cabezas[a]; delete repo.cabezas[a]; }
    return ok(repo);
  }
  if (op === 'remove' || op === 'rm') {
    if (!a || !(a in repo.remotos)) return falla(repo, `error: No existe el remoto '${a}'`);
    delete repo.remotos[a];
    for (const k of Object.keys(repo.seguimiento ?? {})) if (k.startsWith(`${a}/`)) delete repo.seguimiento![k];
    for (const [k, v] of Object.entries(repo.upstream ?? {})) if (v.startsWith(`${a}/`)) delete repo.upstream![k];
    if (repo.cabezas) delete repo.cabezas[a];
    return ok(repo);
  }
  if (op === 'prune') {
    if (!a || !(a in repo.remotos)) return falla(repo, `error: No existe el remoto '${a ?? ''}'`);
    const srv = servidorDe(repo, repo.remotos[a]);
    if (!srv) return falla(repo, `fatal: repositorio '${repo.remotos[a]}' no encontrado`);
    const podadas = podar(repo, a, srv);
    return ok(repo, podadas.length ? `Podando ${a}\nURL: ${repo.remotos[a]}\n${podadas.map((k) => ` * [eliminada] ${k}`).join('\n')}` : '');
  }
  return falla(repo, `git remote ${op}: opción aún no simulada en este visualizador`);
}

/** Borra las ramas de seguimiento de un remoto cuya rama ya no existe allá. Devuelve cuáles */
function podar(repo: Repo, remoto: string, srv: Repo): string[] {
  const podadas: string[] = [];
  for (const k of Object.keys(repo.seguimiento ?? {}).sort()) {
    if (k.startsWith(`${remoto}/`) && !(k.slice(remoto.length + 1) in srv.ramas)) {
      delete repo.seguimiento![k];
      podadas.push(k);
    }
  }
  return podadas;
}

const sinUpstream = (rama: string) => `fatal: La rama actual ${rama} no tiene una rama upstream.\nPara empujar la rama actual y configurar el remoto como upstream, usa\n\n    git push --set-upstream origin ${rama}\n`;

function noEsRepositorio(repo: Repo, remoto: string): Resultado {
  return falla(repo, `fatal: '${remoto}' no parece ser un repositorio git\nfatal: No se pudo leer del repositorio remoto.\n\nPor favor asegúrate de que tienes los permisos de acceso correctos\ny que el repositorio existe.`);
}

function push(repo: Repo, args: string[]): Resultado {
  let fijar = false, forzar = false, conCuidado = false, borrar = false, etiquetas = false;
  const pos: string[] = [];
  for (const a of args) {
    if (a === '-u' || a === '--set-upstream') fijar = true;
    else if (a === '-f' || a === '--force') forzar = true;
    else if (a === '--force-with-lease') conCuidado = true;
    else if (a === '-d' || a === '--delete') borrar = true;
    else if (a === '--tags') etiquetas = true;
    else if (a.startsWith('-')) return falla(repo, `git push ${a}: opción aún no simulada en este visualizador`);
    else pos.push(a);
  }
  const actual = repo.head.tipo === 'rama' ? repo.head.rama : null;
  let [remoto, ...refspecs] = pos;
  if (!remoto) {
    if (!actual) return falla(repo, 'fatal: No estás en una rama.\nPara empujar el historial que lleva al HEAD actual, usa\n\n    git push origin HEAD:<nombre-de-la-rama-remota>\n');
    const up = repo.upstream?.[actual];
    if (!up) return Object.keys(repo.remotos ?? {}).length ? falla(repo, sinUpstream(actual)) : falla(repo, 'fatal: No hay un destino configurado para el push.\nEspecifica la URL desde la línea de comandos o configura un repositorio remoto usando\n\n    git remote add <nombre> <url>\n\ny luego haz push usando el nombre del remoto\n\n    git push <nombre>\n');
    remoto = up.split('/')[0];
    refspecs = [`${actual}:${up.slice(remoto.length + 1)}`];
  } else if (!refspecs.length && !etiquetas) {
    if (!actual) return falla(repo, 'fatal: No estás en una rama.');
    const up = repo.upstream?.[actual];
    if (fijar) refspecs = [actual];
    else if (up && up.startsWith(`${remoto}/`)) refspecs = [`${actual}:${up.slice(remoto.length + 1)}`];
    else return falla(repo, sinUpstream(actual));
  }
  const url = repo.remotos?.[remoto];
  if (!url) return noEsRepositorio(repo, remoto);
  const srv = servidorDe(repo, url);
  if (!srv) return falla(repo, `remote: Repository not found.\nfatal: repositorio '${url}' no encontrado`);
  const clave = buscarServidor(repo, url)!.clave;
  if (!puedeEscribir(actorDe(repo), clave, srv)) {
    const ruta = clave.replace(/^https?:\/\/[^/]+\//, '');
    return falla(repo, `remote: Permission to ${ruta}.git denied to ${actorDe(repo)}.\nfatal: no se pudo acceder a '${url}': The requested URL returned error: 403`);
  }
  repo.seguimiento ??= {};
  repo.upstream ??= {};
  const lineas: string[] = [];
  const despues: string[] = [];
  const rechazos: string[] = [];
  /** Lo que GitHub escribe con «remote:» antes del resumen */
  const remotoAvisa: string[] = [];

  if (etiquetas) refspecs.push(...Object.keys(repo.tags).filter((t) => !(t in srv.tags)));
  for (const spec of refspecs) {
    const [origen, destinoSpec] = spec.split(':');
    const destino = destinoSpec ?? (origen === 'HEAD' ? actual ?? origen : origen);
    const regla = srv.reglas?.[borrar ? origen : destino];
    if (regla && (borrar || srv.ramas[destino] !== resolverCommit(repo, origen))) {
      const motivo = borrar ? 'Cannot delete this branch' : (srv.ramas[destino] && !(srv.ramas[destino] in repo.commits && ancestros(repo, resolverCommit(repo, origen) ?? '').has(srv.ramas[destino]))) ? 'Cannot force-push to this branch' : 'Changes must be made through a pull request.';
      lineas.push(` ! [remote rejected] ${origen} -> ${borrar ? origen : destino} (push declined due to repository rule violations)`);
      rechazos.push('regla');
      remotoAvisa.push(`remote: error: GH013: Repository rule violations found for refs/heads/${borrar ? origen : destino}.`, `remote: - ${motivo}`);
      continue;
    }
    if (borrar) {
      if (!(origen in srv.ramas)) return falla(repo, `error: no se puede borrar '${origen}': la referencia remota no existe\nerror: falló el push de algunas referencias a '${url}'`);
      delete srv.ramas[origen];
      srv.ordenRamas = srv.ordenRamas.filter((r) => r !== origen);
      delete repo.seguimiento[`${remoto}/${origen}`];
      lineas.push(` - [eliminada]         ${origen}`);
      continue;
    }
    if (origen in repo.tags && !(origen in repo.ramas)) {
      const t = repo.tags[origen];
      if (srv.tags[origen]?.id === t.id) continue;
      copiarHistoria(repo, srv, t.id);
      srv.tags[origen] = { ...t };
      lineas.push(` * [nueva etiqueta]    ${origen} -> ${origen}`);
      // Un push de una etiqueta también es un evento push (ref refs/tags/…)
      eventoActions(repo, clave, srv, 'push', origen, t.id, { esTag: true });
      continue;
    }
    const local = resolverCommit(repo, origen);
    if (!local || !(origen in repo.ramas || origen === 'HEAD')) {
      return falla(repo, `error: src refspec ${origen} no concuerda con ninguno\nerror: falló el push de algunas referencias a '${url}'`);
    }
    const viejo = srv.ramas[destino];
    const k = `${remoto}/${destino}`;
    if (viejo === local) {
      repo.seguimiento[k] = local;
      if (fijar && origen in repo.ramas) repo.upstream[origen] = k;
      continue;
    }
    let forzado = false;
    if (viejo && !(viejo in repo.commits && ancestros(repo, local).has(viejo))) {
      if (forzar || (conCuidado && repo.seguimiento[k] === viejo)) forzado = true;
      else {
        const motivo = conCuidado ? 'información desactualizada' : viejo in repo.commits ? 'sin avance rápido' : 'primero haz fetch';
        lineas.push(` ! [rechazado]        ${origen} -> ${destino} (${motivo})`);
        rechazos.push(conCuidado ? 'lease' : viejo in repo.commits ? 'ff' : 'fetch');
        continue;
      }
    }
    const fuga = secretoNuevo(repo, srv, local);
    if (fuga) {
      lineas.push(` ! [remote rejected] ${origen} -> ${destino} (push declined due to repository rule violations)`);
      rechazos.push('regla');
      remotoAvisa.push(`remote: error: GH013: Repository rule violations found for refs/heads/${destino}.`, 'remote:', 'remote: - GITHUB PUSH PROTECTION', 'remote:     Resolve the following violations before pushing again', 'remote:', 'remote:     - Push cannot contain secrets', 'remote:', `remote:      —— ${fuga.tipo} ——`, 'remote:        locations:', `remote:          - commit: ${fuga.commit}`, `remote:            path: ${fuga.archivo}:${fuga.linea}`, 'remote:');
      continue;
    }
    copiarHistoria(repo, srv, local);
    if (!(destino in srv.ramas)) registrarRama(srv, destino);
    srv.ramas[destino] = local;
    cerrarPorPalabras(srv, destino, viejo, local);
    trasPush(repo, clave, srv, destino, local, viejo ?? undefined);
    // Si es un fork, los PR abiertos desde esta rama se actualizan en el repositorio original
    const original = srv.forkDe ? repo.servidor?.[srv.forkDe] : undefined;
    for (const pr of original?.prs ?? []) {
      if (pr.desde === clave && pr.rama === destino && pr.estado === 'abierto') { copiarHistoria(srv, original!, local); pr.cabeza = local; }
    }
    if (srv.head.tipo === 'rama' && !(srv.head.rama in srv.ramas)) srv.head = { tipo: 'rama', rama: destino };
    repo.seguimiento[k] = local;
    if (!viejo) {
      lineas.push(` * [nueva rama]      ${origen} -> ${destino}`);
      const defecto = srv.head.tipo === 'rama' ? srv.head.rama : RAMA_INICIAL;
      if (destino !== defecto && url.startsWith('https://github.com/')) remotoAvisa.push('remote:', `remote: Create a pull request for '${destino}' on GitHub by visiting:`, `remote:      ${claveUrl(url)}/pull/new/${destino}`, 'remote:');
    }
    else if (forzado) lineas.push(` + ${viejo}...${local} ${origen} -> ${destino} (actualización forzada)`);
    else lineas.push(`   ${viejo}..${local}  ${origen} -> ${destino}`);
    if (fijar && origen in repo.ramas) {
      repo.upstream[origen] = k;
      despues.push(`rama '${origen}' configurada para hacer seguimiento a '${k}'.`);
    }
  }
  if (!lineas.length) return ok(repo, 'Todo actualizado');
  const salida = [...remotoAvisa, `To ${url}`, ...lineas];
  if (rechazos.length) {
    salida.push(`error: falló el push de algunas referencias a '${url}'`);
    if (rechazos.every((x) => x === 'regla')) { /* GitHub ya explicó la regla */ }
    else if (rechazos.includes('fetch')) salida.push("ayuda: Las actualizaciones fueron rechazadas porque el remoto contiene trabajo que\nayuda: no tienes localmente. Esto suele pasar cuando otro repositorio empujó\nayuda: a la misma referencia. Si quieres integrar los cambios remotos, usa\nayuda: 'git pull' antes de volver a hacer push.");
    else if (rechazos.includes('ff')) salida.push("ayuda: Las actualizaciones fueron rechazadas porque la punta de tu rama actual está\nayuda: detrás de su contraparte remota. Si quieres integrar los cambios remotos,\nayuda: usa 'git pull' antes de volver a hacer push.");
    else salida.push('ayuda: La rama remota cambió desde tu último fetch: alguien empujó algo que no viste.\nayuda: Trae los cambios con git fetch, revísalos y vuelve a intentarlo.');
    return falla(repo, salida.concat(despues).join('\n'));
  }
  return ok(repo, salida.concat(despues).join('\n'));
}

/** Secretos que reconoce el secret scanning simulado (los de verdad son cientos de patrones) */
const SECRETOS: [string, RegExp][] = [
  ['GitHub Personal Access Token', /ghp_[A-Za-z0-9]{36}/],
  ['Stripe API Key', /sk_live_[A-Za-z0-9]{24,}/],
  ['Amazon AWS Access Key ID', /AKIA[0-9A-Z]{16}/],
];

/** Qué secreto es, si el texto tiene uno */
export function secretoEn(texto: string): string | null {
  return SECRETOS.find(([, re]) => re.test(texto))?.[0] ?? null;
}

/**
 * Push protection: el primer secreto que agrega alguno de los commits que GitHub todavía no tiene.
 * Mira cada commit, no solo el último: borrar la clave en un commit nuevo no basta.
 */
function secretoNuevo(repo: Repo, srv: Repo, punta: string): { tipo: string; commit: string; archivo: string; linea: number } | null {
  const nuevos = [...ancestros(repo, punta)].filter((id) => !(id in srv.commits)).sort((a, b) => repo.commits[a].orden - repo.commits[b].orden);
  for (const id of nuevos) {
    const c = repo.commits[id];
    const antes = c.padres[0] ? repo.commits[c.padres[0]].arbol : {};
    for (const [archivo, texto] of Object.entries(c.arbol)) {
      if (antes[archivo] === texto) continue;
      const lineas = texto.split('\n');
      const i = lineas.findIndex((l) => secretoEn(l) && !(antes[archivo] ?? '').split('\n').includes(l));
      if (i >= 0) return { tipo: secretoEn(lineas[i])!, commit: id, archivo, linea: i + 1 };
    }
  }
  return null;
}

function fetch(repo: Repo, args: string[]): Resultado {
  // git fetch <remoto> pull/<n>/head:<rama>: trae la punta de un PR (también de forks) a una rama local
  const pull = args.map((a) => /^pull\/(\d+)\/head:(.+)$/.exec(a)).find(Boolean);
  if (pull) {
    const remoto = args.find((a) => !a.startsWith('-') && !a.startsWith('pull/')) ?? 'origin';
    const url = repo.remotos?.[remoto];
    if (!url) return noEsRepositorio(repo, remoto);
    const srv = servidorDe(repo, url);
    const pr = srv?.prs?.find((x) => x.n === Number(pull[1]));
    const punta = srv && pr ? cabezaDe(srv, pr) : undefined;
    if (!srv || !punta) return falla(repo, `fatal: no se encontró la referencia remota pull/${pull[1]}/head`);
    const rama = pull[2];
    if (rama in repo.ramas && repo.head.tipo === 'rama' && repo.head.rama === rama) return falla(repo, `fatal: rechazando traer en la rama actual refs/heads/${rama}`);
    copiarHistoria(srv, repo, punta);
    if (!(rama in repo.ramas)) registrarRama(repo, rama);
    repo.ramas[rama] = punta;
    return ok(repo, `Desde ${claveUrl(url)}\n * [nueva referencia]  refs/pull/${pull[1]}/head -> ${rama}`);
  }
  const podarTambien = args.includes('--prune') || args.includes('-p') || repo.config['fetch.prune'] === 'true';
  const pos = args.filter((a) => !a.startsWith('-'));
  const actual = repo.head.tipo === 'rama' ? repo.head.rama : null;
  const porDefecto = (actual && repo.upstream?.[actual]?.split('/')[0]) ?? 'origin';
  const nombres = args.includes('--all') ? Object.keys(repo.remotos ?? {}).sort() : [pos[0] ?? porDefecto];
  if (!nombres.length) return ok(repo);
  repo.seguimiento ??= {};
  const salidas: string[] = [];
  for (const remoto of nombres) {
    const url = repo.remotos?.[remoto];
    if (!url) return noEsRepositorio(repo, remoto);
    const srv = servidorDe(repo, url);
    if (!srv) return falla(repo, `remote: Repository not found.\nfatal: repositorio '${url}' no encontrado`);
    const lineas: string[] = [];
    for (const rama of Object.keys(srv.ramas).sort()) {
      const nuevo = srv.ramas[rama];
      const k = `${remoto}/${rama}`;
      const viejo = repo.seguimiento[k];
      copiarHistoria(srv, repo, nuevo);
      if (viejo === nuevo) continue;
      repo.seguimiento[k] = nuevo;
      if (!viejo) lineas.push(` * [nueva rama]      ${rama.padEnd(10)} -> ${k}`);
      else if (ancestros(repo, nuevo).has(viejo)) lineas.push(`   ${viejo}..${nuevo}  ${rama.padEnd(10)} -> ${k}`);
      else lineas.push(` + ${viejo}...${nuevo} ${rama.padEnd(10)} -> ${k}  (actualización forzada)`);
    }
    for (const [t, e] of Object.entries(srv.tags)) {
      if (repo.tags[t]) continue;
      copiarHistoria(srv, repo, e.id);
      repo.tags[t] = { ...e };
      lineas.push(` * [nueva etiqueta]    ${t.padEnd(10)} -> ${t}`);
    }
    if (podarTambien) for (const k of podar(repo, remoto, srv)) lineas.push(` - [eliminada]        (nada)     -> ${k}`);
    if (lineas.length) salidas.push(`Desde ${claveUrl(url)}`, ...lineas);
  }
  return ok(repo, salidas.join('\n'));
}

/** ¿Hay cambios sin confirmar en el staging o en los archivos seguidos? */
function hayCambios(repo: Repo): boolean {
  const base = arbolDeHead(repo);
  return Object.keys({ ...repo.indice, ...base }).some((n) => repo.indice[n] !== base[n] || (n in repo.indice && repo.trabajo[n] !== repo.indice[n]));
}

function pull(repo: Repo, args: string[]): Resultado {
  let modo: 'rebase' | 'merge' | 'ff' | null = null;
  if (args.includes('--rebase') || args.includes('-r')) modo = 'rebase';
  else if (args.includes('--no-rebase')) modo = 'merge';
  else if (args.includes('--ff-only')) modo = 'ff';
  const autoStash = args.includes('--autostash') || (repo.config['rebase.autoStash'] ?? repo.config['rebase.autostash']) === 'true';
  if (repo.head.tipo !== 'rama') return falla(repo, 'Actualmente no estás en una rama.\nPor favor especifica a qué rama quieres fusionar.');
  const rama = repo.head.rama;
  const pos = args.filter((a) => !a.startsWith('-'));
  let remoto: string, deLaRama: string;
  if (pos.length) {
    remoto = pos[0];
    deLaRama = pos[1] ?? (repo.upstream?.[rama]?.startsWith(`${remoto}/`) ? repo.upstream[rama].slice(remoto.length + 1) : rama);
  } else {
    const up = repo.upstream?.[rama];
    if (!up) return falla(repo, `No hay información de seguimiento para la rama actual.\nPor favor especifica a qué rama quieres fusionar.\n\n    git pull <remoto> <rama>\n\nSi quieres configurar el seguimiento para esta rama, puedes hacerlo con:\n\n    git branch --set-upstream-to=origin/<rama> ${rama}\n`);
    remoto = up.split('/')[0];
    deLaRama = up.slice(remoto.length + 1);
  }
  const f = fetch(repo, [remoto]);
  if (f.error) return f;
  repo = f.repo;
  const traido = f.salida ? f.salida + '\n' : '';
  const k = `${remoto}/${deLaRama}`;
  const destino = repo.seguimiento?.[k];
  if (!destino) return falla(repo, `${traido}fatal: no se encontró la referencia remota ${deLaRama}`);
  const actual = commitDeHead(repo);
  if (!actual) {
    const m = actualizarArbol(repo, repo.commits[destino].arbol, 'al fusionar');
    if (m) return m;
    avanzarHead(repo, destino, `pull: Fast-forward`);
    return ok(repo, traido.trimEnd());
  }
  if (ancestros(repo, actual).has(destino)) return ok(repo, `${traido}Ya está actualizado.`);
  const urlCorta = claveUrl(repo.remotos?.[remoto] ?? remoto);
  if (ancestros(repo, destino).has(actual)) {
    const r = merge(repo, [k]);
    return { ...r, salida: traido + r.salida };
  }
  // Las ramas divergieron: hay que elegir cómo juntarlas
  modo ??= repo.config['pull.rebase'] === 'true' ? 'rebase' : repo.config['pull.rebase'] === 'false' ? 'merge' : repo.config['pull.ff'] === 'only' ? 'ff' : null;
  if (modo === null) {
    return falla(repo, `${traido}ayuda: Tienes ramas divergentes y necesitas especificar cómo reconciliarlas.\nayuda: Puedes hacerlo ejecutando uno de los siguientes comandos antes de\nayuda: tu próximo pull:\nayuda:\nayuda:   git config pull.rebase false  # fusionar (merge)\nayuda:   git config pull.rebase true   # rebase\nayuda:   git config pull.ff only       # solo avance rápido (fast-forward)\nayuda:\nayuda: Puedes reemplazar "git config" con "git config --global" para aplicarlo\nayuda: en todos tus repositorios. También puedes pasar --rebase, --no-rebase\nayuda: o --ff-only en la línea de comandos para elegir solo esta vez.\nfatal: Necesitas especificar cómo reconciliar las ramas divergentes.`);
  }
  if (modo === 'ff') return falla(repo, `${traido}ayuda: Divergiste de la rama remota: no se puede avanzar rápido.\nfatal: No es posible hacer fast-forward, abortando.`);
  if (modo === 'merge') {
    const r = merge(repo, [k, '-m', `Merge branch '${deLaRama}' of ${urlCorta}`]);
    return { ...r, salida: traido + r.salida };
  }
  // rebase, guardando antes lo que esté a medias si rebase.autoStash está activo
  const guardar = hayCambios(repo);
  if (guardar && !autoStash) return falla(repo, `${traido}error: no se puede hacer pull con rebase: tienes cambios sin confirmar.\nerror: por favor, confírmalos o guárdalos en un stash.`);
  let trabajo = repo;
  let pre = '';
  if (guardar) {
    const s = stash(trabajo, ['push']);
    if (s.error) return s;
    trabajo = s.repo;
    pre = 'Autostash creado\n';
  }
  const r = rebase(trabajo, [k], null);
  if (r.error) return { ...r, salida: traido + pre + r.salida };
  if (!guardar) return { ...r, salida: traido + r.salida };
  const p = stash(r.repo, ['pop']);
  return { repo: p.repo, salida: `${traido}${pre}${r.salida}\nAutostash aplicado.`, error: p.error };
}

/** Las líneas de git status sobre la rama de seguimiento */
function infoSeguimiento(repo: Repo): string[] {
  if (repo.head.tipo !== 'rama') return [];
  const up = repo.upstream?.[repo.head.rama];
  if (!up) return [];
  const t = repo.seguimiento?.[up];
  if (!t) return [`Tu rama está basada en '${up}', pero upstream ha desaparecido.\n  (usa "git branch --unset-upstream" para arreglar)`];
  const l = commitDeHead(repo);
  if (!l) return [];
  const [adelante, atras] = adelanteAtras(repo, l, t);
  if (!adelante && !atras) return [`Tu rama está actualizada con '${up}'.`];
  if (adelante && !atras) return [`Tu rama está adelantada a '${up}' por ${plural(adelante, 'commit', 'commits')}.\n  (usa "git push" para publicar tus commits locales)`];
  if (atras && !adelante) return [`Tu rama está detrás de '${up}' por ${plural(atras, 'commit', 'commits')}, y puede ser avanzada rápido.\n  (usa "git pull" para actualizar tu rama local)`];
  return [`Tu rama y '${up}' han divergido,\ny tienen ${adelante} y ${atras} commits diferentes cada una respectivamente.\n  (usa "git pull" si quieres integrar la rama remota con la tuya)`];
}

/** git branch -r, -a, -v, -vv y la rama de seguimiento (-u, --set-upstream-to, --unset-upstream) */
function branchRemotas(repo: Repo, args: string[]): Resultado | null {
  const seg = repo.seguimiento ?? {};
  const remotas = () => [
    ...Object.entries(repo.cabezas ?? {}).map(([r, rama]) => `${r}/HEAD -> ${r}/${rama}`),
    ...Object.keys(seg),
  ].sort();
  if (args[0] === '-r' && (args[1] === '-d' || args[1] === '-D')) {
    const k = args[2];
    if (!k || !(k in seg)) return falla(repo, `error: rama de rastreo remoto '${k ?? ''}' no encontrada`);
    const id = seg[k];
    delete repo.seguimiento![k];
    return ok(repo, `Eliminada la rama de rastreo remoto ${k} (era ${id}).`);
  }
  if (args.length === 1 && (args[0] === '-r' || args[0] === '--remotes')) return ok(repo, remotas().map((r) => `  ${r}`).join('\n'));
  if (args.length === 1 && (args[0] === '-a' || args[0] === '--all')) {
    const locales = branch(repo, []).salida;
    return ok(repo, [locales, ...remotas().map((r) => `  remotes/${r}`)].filter(Boolean).join('\n'));
  }
  if (args.length === 1 && (args[0] === '-v' || args[0] === '-vv')) {
    const doble = args[0] === '-vv';
    const actual = repo.head.tipo === 'rama' ? repo.head.rama : null;
    const nombres = [...repo.ordenRamas].sort();
    const ancho = Math.max(...nombres.map((n) => n.length));
    return ok(repo, nombres.map((n) => {
      const id = repo.ramas[n];
      const up = repo.upstream?.[n];
      let marca = '';
      if (up) {
        const t = seg[up];
        if (!t) marca = `[${doble ? `${up}: ` : ''}desaparecido] `;
        else {
          const [a, b] = adelanteAtras(repo, id, t);
          const partes = [a ? `adelante ${a}` : '', b ? `detrás ${b}` : ''].filter(Boolean).join(', ');
          marca = doble ? `[${up}${partes ? `: ${partes}` : ''}] ` : partes ? `[${partes}] ` : '';
        }
      }
      return `${n === actual ? '*' : ' '} ${n.padEnd(ancho)} ${id} ${marca}${repo.commits[id].mensaje}`;
    }).join('\n'));
  }
  const fijar = args.find((a) => a.startsWith('--set-upstream-to='))?.slice(18) ?? (args[0] === '-u' || args[0] === '--set-upstream-to' ? args[1] : undefined);
  if (fijar !== undefined) {
    const rama = (args[0] === '-u' || args[0] === '--set-upstream-to' ? args[2] : args[1]) ?? (repo.head.tipo === 'rama' ? repo.head.rama : undefined);
    if (!rama || !(rama in repo.ramas)) return falla(repo, `fatal: la rama '${rama ?? 'HEAD'}' no existe`);
    if (!(fijar in seg)) return falla(repo, `error: la petición de upstream '${fijar}' no es una rama\nayuda: Si planeas empujar una nueva rama local que seguirá a su contraparte\nayuda: remota, tal vez quieras usar "git push -u" para configurar el upstream.`);
    repo.upstream ??= {};
    repo.upstream[rama] = fijar;
    return ok(repo, `rama '${rama}' configurada para hacer seguimiento a '${fijar}'.`);
  }
  if (args[0] === '--unset-upstream') {
    const rama = args[1] ?? (repo.head.tipo === 'rama' ? repo.head.rama : '');
    if (!repo.upstream?.[rama]) return falla(repo, `fatal: la rama '${rama}' no tiene información de upstream`);
    delete repo.upstream[rama];
    return ok(repo);
  }
  return null;
}

// ---------- shell ----------

function echo(repo: Repo, args: string[]): Resultado {
  const i = args.findIndex((a) => a === '>' || a === '>>');
  if (i < 0) return ok(repo, args.join(' '));
  const texto = args.slice(0, i).join(' ');
  const archivo = args[i + 1];
  if (!archivo) return falla(repo, 'bash: error sintáctico cerca del elemento inesperado «newline»');
  if (args[i] === '>>' && archivo in repo.trabajo && repo.trabajo[archivo] !== '') repo.trabajo[archivo] += `\n${texto}`;
  else repo.trabajo[archivo] = texto;
  return ok(repo);
}

const noExiste = (cmd: string, n: string) => `${cmd}: '${n}': No existe el archivo o el directorio`;

function borrarArchivo(repo: Repo, args: string[]): Resultado {
  for (const a of args.filter((x) => !x.startsWith('-'))) {
    if (!(a in repo.trabajo)) return falla(repo, `rm: no se puede borrar '${a}': No existe el archivo o el directorio`);
    delete repo.trabajo[a];
  }
  return ok(repo);
}

function cat(repo: Repo, args: string[]): Resultado {
  const r: string[] = [];
  for (const a of args) {
    const interno = leerGit(repo, a);
    if (interno !== null) { r.push(interno); continue; }
    if (!(a in repo.trabajo)) return falla(repo, noExiste('cat', a));
    r.push(repo.trabajo[a]);
  }
  return ok(repo, r.join('\n'));
}

/** Los pocos archivos de .git que el temario abre: HEAD y las referencias */
function leerGit(repo: Repo, ruta: string): string | null {
  const r = ruta.replace(/^\.\//, '');
  if (r === '.git/HEAD') return repo.head.tipo === 'rama' ? `ref: refs/heads/${repo.head.rama}` : repo.head.commit;
  const m = /^\.git\/refs\/(heads|tags)\/(.+)$/.exec(r);
  if (m) {
    const id = m[1] === 'heads' ? repo.ramas[m[2]] : repo.tags?.[m[2]]?.id;
    return id ?? null;
  }
  return null;
}

function moverArchivo(repo: Repo, de?: string, a?: string): Resultado {
  if (!de || !a) return falla(repo, 'mv: falta un archivo como operando');
  if (!(de in repo.trabajo)) return falla(repo, `mv: no se puede efectuar \`stat' sobre '${de}': No existe el archivo o el directorio`);
  repo.trabajo[a] = repo.trabajo[de];
  delete repo.trabajo[de];
  return ok(repo);
}

// ---------- git config ----------

function config(repo: Repo, args: string[]): Resultado {
  const resto = args.filter((a) => a !== '--global' && a !== '--local');
  if (resto[0] === '--list' || resto[0] === '-l') {
    return ok(repo, Object.entries(repo.config).map(([k, v]) => `${k}=${v}`).join('\n'));
  }
  const [clave, valor] = resto;
  if (!clave) return falla(repo, 'uso: git config [<opciones>]');
  if (valor === undefined) {
    return clave in repo.config ? ok(repo, repo.config[clave]) : { repo, salida: '', error: false };
  }
  repo.config[clave] = valor;
  return ok(repo);
}

// ---------- git add ----------

function add(repo: Repo, args: string[]): Resultado {
  const forzar = args.includes('-f') || args.includes('--force');
  const rutas = args.filter((a) => !['-f', '--force'].includes(a));
  if (rutas.length === 0) return falla(repo, 'Nada especificado, nada agregado.\nayuda: ¿Tal vez quisiste decir \'git add .\'?');
  const todos = rutas.some((a) => a === '.' || a === '-A' || a === '--all');
  const nombres = todos
    ? [...new Set([...Object.keys(repo.trabajo), ...Object.keys(repo.indice)])].filter((n) => !ignorado(repo, n))
    : rutas.flatMap((r) => {
      // Una carpeta: todos sus archivos
      const dentro = Object.keys(repo.trabajo).filter((n) => n.startsWith(r.endsWith('/') ? r : `${r}/`));
      return dentro.length ? dentro.filter((n) => !ignorado(repo, n)) : [r];
    });
  const bloqueados = forzar ? [] : nombres.filter((n) => ignorado(repo, n));
  if (bloqueados.length) {
    return falla(repo, `Las siguientes rutas son ignoradas por uno de tus archivos .gitignore:\n${bloqueados.join('\n')}\nayuda: Usa -f si realmente quieres agregarlos.`);
  }
  for (const n of nombres) {
    if (!(n in repo.trabajo) && !(n in repo.indice)) return falla(repo, `fatal: ruta especificada '${n}' no concordó con ningún archivo`);
  }
  for (const n of nombres) {
    if (n in repo.trabajo) repo.indice[n] = repo.trabajo[n];
    else delete repo.indice[n];
    if (repo.fusion) repo.fusion.conflictos = repo.fusion.conflictos.filter((c) => c !== n);
  }
  return ok(repo);
}

// ---------- git commit ----------

function nuevoCommit(repo: Repo, padres: string[], mensaje: string, arbol: Archivos): string {
  repo.contador++;
  const id = hash(`${repo.contador}|${mensaje}|${padres.join(',')}|${JSON.stringify(arbol)}${repo.sal ? `|${repo.sal}` : ''}`);
  repo.commits[id] = { id, padres, mensaje, arbol: { ...arbol }, orden: repo.contador, autor: repo.config['user.name'] ?? AUTOR.nombre };
  return id;
}

/** Hace avanzar lo que apunta HEAD (la rama, o HEAD mismo si está desacoplado) */
function avanzarHead(repo: Repo, id: string, accion: string) {
  if (repo.head.tipo === 'rama') {
    const rama = repo.head.rama;
    if (!(rama in repo.ramas)) registrarRama(repo, rama);
    repo.ramas[rama] = id;
  } else {
    repo.head = { tipo: 'suelto', commit: id };
  }
  repo.reflog.unshift({ id, accion });
}

function registrarRama(repo: Repo, rama: string) {
  repo.ordenRamas.push(rama);
  if (!(rama in repo.colores)) repo.colores[rama] = Object.keys(repo.colores).length;
}

function commit(repo: Repo, args: string[]): Resultado {
  let mensaje: string | null = null;
  let todo = false;
  let enmendar = false;
  let sinEditar = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-m' || a === '--message') mensaje = args[++i] ?? null;
    else if (a === '-a' || a === '--all') todo = true;
    else if (a === '-am') { todo = true; mensaje = args[++i] ?? null; }
    else if (a === '--amend') enmendar = true;
    else if (a === '--no-edit') sinEditar = true;
  }
  if (todo) {
    for (const n of Object.keys(repo.indice)) {
      if (n in repo.trabajo) repo.indice[n] = repo.trabajo[n];
      else delete repo.indice[n];
    }
  }

  if (repo.fusion) {
    if (repo.fusion.conflictos.length) {
      return falla(repo, `error: No es posible hacer commit porque tienes archivos sin fusionar.\nayuda: Corrígelos en el árbol de trabajo y entonces usa 'git add <archivo>'\nayuda: como sea apropiado para marcar la resolución y realiza un commit.\nfatal: Saliendo porque existe un conflicto sin resolver.`);
    }
    const { commit: otro, rama } = repo.fusion;
    const msj = mensaje ?? mensajeFusion(repo, rama);
    const id = nuevoCommit(repo, [commitDeHead(repo)!, otro], msj, repo.indice);
    avanzarHead(repo, id, 'commit (merge): ' + msj);
    repo.fusion = null;
    return ok(repo, `[${repo.head.tipo === 'rama' ? repo.head.rama : 'HEAD desacoplado'} ${id}] ${msj}`);
  }

  if (enmendar) {
    const actual = commitDeHead(repo);
    if (!actual) return falla(repo, 'fatal: no tienes nada que enmendar.');
    const viejo = repo.commits[actual];
    const msj = sinEditar || mensaje === null ? viejo.mensaje : mensaje;
    const id = nuevoCommit(repo, viejo.padres, msj, repo.indice);
    avanzarHead(repo, id, `commit (amend): ${msj}`);
    return ok(repo, `[${repo.head.tipo === 'rama' ? repo.head.rama : 'HEAD desacoplado'} ${id}] ${msj}`);
  }

  if (mensaje === null) return falla(repo, 'Este visualizador necesita el mensaje con -m "…"');
  const padre = commitDeHead(repo);
  if (padre && iguales(repo.indice, repo.commits[padre].arbol)) {
    return falla(repo, `${encabezadoRama(repo)}\nnada para hacer commit, el árbol de trabajo está limpio`);
  }
  if (!padre && Object.keys(repo.indice).length === 0) {
    return falla(repo, `${encabezadoRama(repo)}\n\nNo hay commits todavía\n\nno hay nada agregado para confirmar (crea/copia archivos y usa "git add" para hacerles seguimiento)`);
  }
  const id = nuevoCommit(repo, padre ? [padre] : [], mensaje, repo.indice);
  avanzarHead(repo, id, `commit${padre ? '' : ' (initial)'}: ${mensaje}`);
  const donde = repo.head.tipo === 'rama' ? (padre ? repo.head.rama : `${repo.head.rama} (commit-raíz)`) : 'HEAD desacoplado';
  return ok(repo, `[${donde} ${id}] ${mensaje}`);
}

// ---------- git branch ----------

const nombreValido = (n: string) => /^(?!-)(?!.*\.\.)[A-Za-z0-9._\/-]+$/.test(n) && !n.endsWith('/') && !n.endsWith('.lock') && n !== 'HEAD';

function branch(repo: Repo, args: string[]): Resultado {
  if (args.length && args[0].startsWith('-') && !['-d', '--delete', '-D', '-m', '-M'].includes(args[0])) {
    const r = branchRemotas(repo, args);
    if (r) return r;
  }
  if (args.length === 0) {
    const actual = repo.head.tipo === 'rama' ? repo.head.rama : null;
    const lineas = [...repo.ordenRamas].sort().map((r) => (r === actual ? `* ${r}` : `  ${r}`));
    if (repo.head.tipo === 'suelto') lineas.unshift(`* (HEAD desacoplada en ${repo.head.commit})`);
    return ok(repo, lineas.join('\n'));
  }
  const [op, ...resto] = args;
  if (op === '-d' || op === '--delete' || op === '-D') return borrarRama(repo, resto[0], op === '-D');
  if (op === '-m' || op === '-M') {
    const [a, b] = resto;
    if (!a) return falla(repo, 'fatal: falta el nombre nuevo de la rama');
    if (b === undefined) {
      if (repo.head.tipo !== 'rama') return falla(repo, 'fatal: no se puede renombrar la rama actual mientras no estés en ninguna.');
      return renombrarRama(repo, repo.head.rama, a);
    }
    return renombrarRama(repo, a, b);
  }
  if (op.startsWith('-')) return falla(repo, `git branch ${op}: opción aún no simulada en este visualizador`);
  return crearRama(repo, op, resto[0]);
}

function crearRama(repo: Repo, nombre: string, desde?: string): Resultado {
  if (!nombreValido(nombre)) return falla(repo, `fatal: '${nombre}' no es un nombre de rama válido`);
  if (nombre in repo.ramas) return falla(repo, `fatal: ya existe una rama llamada '${nombre}'`);
  const base = desde ? resolverCommit(repo, desde) : commitDeHead(repo);
  if (!base) {
    if (desde) return falla(repo, `fatal: no es un nombre de objeto válido: '${desde}'`);
    return falla(repo, `fatal: no es un nombre de objeto válido: '${RAMA_INICIAL}'`);
  }
  repo.ramas[nombre] = base;
  registrarRama(repo, nombre);
  return ok(repo);
}

function borrarRama(repo: Repo, nombre: string | undefined, forzar: boolean): Resultado {
  if (!nombre) return falla(repo, 'fatal: el nombre de la rama es necesario');
  if (!(nombre in repo.ramas)) return falla(repo, `error: rama '${nombre}' no encontrada`);
  if (repo.head.tipo === 'rama' && repo.head.rama === nombre) {
    return falla(repo, `error: no se puede borrar la rama '${nombre}': es la rama en la que estás.\nCámbiate a otra rama con git switch y vuelve a intentarlo.`);
  }
  const punta = repo.ramas[nombre];
  const h = commitDeHead(repo);
  if (!forzar && !(h && ancestros(repo, h).has(punta))) {
    return falla(repo, `error: la rama '${nombre}' no está fusionada por completo.\nayuda: Si estás seguro de querer borrarla, ejecuta 'git branch -D ${nombre}'`);
  }
  delete repo.ramas[nombre];
  repo.ordenRamas = repo.ordenRamas.filter((r) => r !== nombre);
  return ok(repo, `Eliminada la rama ${nombre} (era ${punta}).`);
}

function renombrarRama(repo: Repo, de: string, a: string): Resultado {
  if (!(de in repo.ramas) && !(repo.head.tipo === 'rama' && repo.head.rama === de)) return falla(repo, `error: no hay una rama llamada '${de}'`);
  if (!nombreValido(a)) return falla(repo, `fatal: '${a}' no es un nombre de rama válido`);
  if (a in repo.ramas) return falla(repo, `fatal: ya existe una rama llamada '${a}'`);
  if (de in repo.ramas) {
    repo.ramas[a] = repo.ramas[de];
    delete repo.ramas[de];
    repo.ordenRamas = repo.ordenRamas.map((r) => (r === de ? a : r));
    repo.colores[a] = repo.colores[de];
  }
  if (repo.head.tipo === 'rama' && repo.head.rama === de) repo.head = { tipo: 'rama', rama: a };
  return ok(repo);
}

// ---------- git switch y git checkout ----------

function cambiar(repo: Repo, args: string[]): Resultado {
  if (repo.fusion) return falla(repo, 'fatal: no puedes cambiar de rama en medio de una fusión\nayuda: termínala con git commit o cancélala con git merge --abort');
  const [op, ...resto] = args;
  if (op === '-c' || op === '--create') {
    const nombre = resto[0];
    if (!nombre) return falla(repo, "error: la opción 'create' requiere un valor");
    if (commitDeHead(repo) === null) {
      // En una rama sin commits, switch -c solo renombra la rama por nacer
      repo.head = { tipo: 'rama', rama: nombre };
      return ok(repo, `Cambiado a nueva rama '${nombre}'`);
    }
    const r = crearRama(repo, nombre, resto[1]);
    if (r.error) return r;
    // Si parte de una rama de seguimiento (origin/postres), la sigue
    const desde = resto[1]?.replace(/^(refs\/)?remotes\//, '');
    let aviso = '';
    if (desde && desde in (repo.seguimiento ?? {})) {
      repo.upstream = { ...repo.upstream, [nombre]: desde };
      aviso = `rama '${nombre}' configurada para hacer seguimiento a '${desde}'.
`;
    }
    return irARama(repo, nombre, `${aviso}Cambiado a nueva rama '${nombre}'`);
  }
  if (op === '--detach' || op === '-d') {
    const id = resolverCommit(repo, resto[0] ?? 'HEAD');
    if (!id) return falla(repo, `fatal: referencia no válida: ${resto[0]}`);
    return irACommit(repo, id, resto[0] ?? 'HEAD');
  }
  if (op === '-') {
    if (!repo.anterior) return falla(repo, 'fatal: no hay una rama anterior a la que volver');
    return cambiar(repo, [repo.anterior]);
  }
  const nombre = op;
  if (!nombre) return falla(repo, 'fatal: falta el nombre de la rama; prueba con -c');
  if (repo.head.tipo === 'rama' && repo.head.rama === nombre) return ok(repo, `Ya en '${nombre}'`);
  if (!(nombre in repo.ramas)) {
    // git switch postres, si solo existe origin/postres: crea la rama local y la deja siguiendo a la remota
    const remotas = Object.keys(repo.seguimiento ?? {}).filter((k) => k.slice(k.indexOf('/') + 1) === nombre);
    if (remotas.length === 1) return cambiar(repo, ['-c', nombre, remotas[0]]);
    const id = resolverCommit(repo, nombre);
    if (id) return falla(repo, `fatal: se esperaba una rama, se obtuvo el commit '${nombre}'\nayuda: Si quieres desacoplar HEAD en ese commit, prueba de nuevo con la opción --detach.`);
    return falla(repo, `fatal: referencia no válida: ${nombre}`);
  }
  return irARama(repo, nombre, `Cambiado a rama '${nombre}'`);
}

function checkout(repo: Repo, args: string[]): Resultado {
  const [op, ...resto] = args;
  if (op === '-b') return cambiar(repo, ['-c', ...resto]);
  if (op === '--') return restore(repo, resto);
  if (!op) return ok(repo);
  if (op in repo.ramas) return cambiar(repo, [op]);
  const id = resolverCommit(repo, op);
  if (id) {
    if (repo.fusion) return cambiar(repo, [op]);
    return irACommit(repo, id, op);
  }
  if (op in repo.indice || op in repo.trabajo) return restore(repo, args);
  return falla(repo, `error: especificación de ruta '${op}' no concordó con ningún archivo conocido por git`);
}

/** Aviso de git al dejar commits sueltos atrás, que solo el reflog recuerda */
function avisoAbandonados(repo: Repo, antes: Repo): string {
  if (antes.head.tipo !== 'suelto') return '';
  const quedan = alcanzables(repo);
  const perdidos = [...ancestros(antes, antes.head.commit)].filter((id) => !quedan.has(id))
    .map((id) => antes.commits[id]).sort((a, b) => b.orden - a.orden);
  if (!perdidos.length) return '';
  const n = perdidos.length;
  return `Advertencia: estás dejando ${n} ${n === 1 ? 'commit' : 'commits'} atrás, no ${n === 1 ? 'conectado' : 'conectados'} a ninguna rama:\n\n${perdidos.map((c) => `  ${c.id} ${c.mensaje}`).join('\n')}\n\nSi quieres conservarlos, ahora es buen momento para crear una rama:\n\n git branch <nombre-de-rama> ${perdidos[0].id}\n\n`;
}

function irARama(repo: Repo, nombre: string, salida: string): Resultado {
  const antes = clonar(repo);
  const desde = repo.head.tipo === 'rama' ? repo.head.rama : repo.head.commit;
  const m = actualizarArbol(repo, repo.ramas[nombre] ? repo.commits[repo.ramas[nombre]].arbol : {}, 'al cambiar de rama');
  if (m) return m;
  repo.head = { tipo: 'rama', rama: nombre };
  if (antes.head.tipo === 'rama') repo.anterior = antes.head.rama;
  repo.reflog.unshift({ id: repo.ramas[nombre], accion: `checkout: moving from ${desde} to ${nombre}` });
  return ok(repo, avisoAbandonados(repo, antes) + salida);
}

function irACommit(repo: Repo, id: string, ref: string): Resultado {
  const antes = clonar(repo);
  const desde = repo.head.tipo === 'rama' ? repo.head.rama : repo.head.commit;
  const m = actualizarArbol(repo, repo.commits[id].arbol, 'al cambiar de rama');
  if (m) return m;
  repo.head = { tipo: 'suelto', commit: id };
  if (antes.head.tipo === 'rama') repo.anterior = antes.head.rama;
  repo.reflog.unshift({ id, accion: `checkout: moving from ${desde} to ${ref}` });
  return ok(repo, `${avisoAbandonados(repo, antes)}Nota: cambiando a '${ref}'.\n\nTe encuentras en estado 'HEAD desacoplado'. Puedes mirar, hacer cambios experimentales\ny confirmarlos, y puedes descartar cualquier commit que hagas en este estado\nsin afectar a ninguna rama volviendo a una rama.\n\nSi quieres crear una rama nueva para conservar los commits que crees,\npuedes hacerlo (ahora o después) usando -c con el comando switch:\n\n  git switch -c <nombre-de-rama-nueva>\n\nHEAD está ahora en ${id} ${repo.commits[id].mensaje}`);
}

/**
 * Pone el índice y el directorio de trabajo como el árbol de destino, igual que git: los cambios
 * sin confirmar viajan contigo, salvo que el archivo también cambie entre los dos árboles (entonces
 * se niega y devuelve el error; si todo va bien devuelve null).
 */
function actualizarArbol(repo: Repo, despues: Archivos, cuando: string): Resultado | null {
  const antes = arbolDeHead(repo);
  const nombres = new Set([...Object.keys(antes), ...Object.keys(despues), ...Object.keys(repo.indice), ...Object.keys(repo.trabajo)]);
  const bloqueados: string[] = [];
  for (const n of nombres) {
    const cambiaEntreArboles = antes[n] !== despues[n];
    const tocadoEnIndice = repo.indice[n] !== antes[n];
    const tocadoEnTrabajo = repo.trabajo[n] !== (n in repo.indice ? repo.indice[n] : antes[n]);
    const sinSeguimiento = !(n in repo.indice) && !(n in antes) && n in repo.trabajo;
    if (cambiaEntreArboles && (tocadoEnIndice || tocadoEnTrabajo)) {
      // Un archivo sin seguimiento solo estorba si el destino trae uno con el mismo nombre
      if (sinSeguimiento && !(n in despues)) continue;
      bloqueados.push(n);
    }
  }
  if (bloqueados.length) {
    const accion = cuando === 'al fusionar' ? 'fusionar' : 'cambiar de rama';
    return falla(repo, `error: Los cambios locales de los siguientes archivos serían sobrescritos ${cuando}:\n${bloqueados.map((b) => `\t${b}`).join('\n')}\nPor favor confirma tus cambios o guárdalos en un stash antes de ${accion}.\nAbortando`);
  }
  for (const n of nombres) {
    if (antes[n] === despues[n]) continue; // mismo contenido en ambos: lo local se queda tal cual
    if (n in despues) { repo.indice[n] = despues[n]; repo.trabajo[n] = despues[n]; }
    else { delete repo.indice[n]; delete repo.trabajo[n]; }
  }
  return null;
}

// ---------- git restore, rm y mv ----------

function restore(repo: Repo, args: string[]): Resultado {
  let preparado = false;
  let trabajo = false;
  let fuente: string | null = null;
  const rutas: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--staged' || a === '-S') preparado = true;
    else if (a === '--worktree' || a === '-W') trabajo = true;
    else if (a === '--source' || a === '-s') fuente = args[++i];
    else if (a.startsWith('--source=')) fuente = a.slice(9);
    else if (a !== '--') rutas.push(a);
  }
  if (!preparado) trabajo = true;
  if (!rutas.length) return falla(repo, 'fatal: debes especificar la(s) ruta(s) a restaurar');
  let origen: Archivos;
  if (fuente) {
    const id = resolverCommit(repo, fuente);
    if (!id) return falla(repo, `fatal: no se pudo resolver '${fuente}'`);
    origen = repo.commits[id].arbol;
  }
  const todos = rutas.includes('.');
  const nombres = todos ? [...new Set([...Object.keys(repo.trabajo), ...Object.keys(repo.indice)])].filter((n) => n in repo.indice || n in arbolDeHead(repo)) : rutas;
  for (const n of nombres) {
    if (preparado) {
      const base = fuente ? origen! : arbolDeHead(repo);
      if (!(n in base) && !(n in repo.indice)) return falla(repo, `error: especificación de ruta '${n}' no concordó con ningún archivo conocido por git`);
      if (n in base) repo.indice[n] = base[n]; else delete repo.indice[n];
    }
    if (trabajo) {
      // Sin --staged, el directorio de trabajo vuelve a como está en el índice
      const base = fuente ? origen! : repo.indice;
      if (!(n in base) && !(n in repo.trabajo)) return falla(repo, `error: especificación de ruta '${n}' no concordó con ningún archivo conocido por git`);
      if (!(n in base)) {
        if (!fuente && !(n in repo.indice)) return falla(repo, `error: especificación de ruta '${n}' no concordó con ningún archivo conocido por git`);
        delete repo.trabajo[n];
      } else repo.trabajo[n] = base[n];
    }
  }
  return ok(repo);
}

function gitRm(repo: Repo, args: string[]): Resultado {
  const soloIndice = args.includes('--cached');
  const rutas = args.filter((a) => !a.startsWith('-'));
  if (!rutas.length) return falla(repo, 'uso: git rm [<opciones>] [--] <archivo>...');
  const salida: string[] = [];
  for (const n of rutas) {
    if (!(n in repo.indice)) return falla(repo, `fatal: ruta especificada '${n}' no concordó con ningún archivo`);
    if (!soloIndice && n in repo.trabajo && repo.trabajo[n] !== repo.indice[n]) {
      return falla(repo, `error: el siguiente archivo tiene modificaciones locales:\n    ${n}\n(usa --cached para conservar el archivo, o -f para forzar la eliminación)`);
    }
    delete repo.indice[n];
    if (!soloIndice) delete repo.trabajo[n];
    salida.push(`rm '${n}'`);
  }
  return ok(repo, salida.join('\n'));
}

function gitMv(repo: Repo, args: string[]): Resultado {
  const [de, a] = args.filter((x) => !x.startsWith('-'));
  if (!de || !a) return falla(repo, 'uso: git mv [<opciones>] <origen>... <destino>');
  if (!(de in repo.indice)) return falla(repo, `fatal: no está bajo control de versiones, origen=${de}, destino=${a}`);
  if (a in repo.trabajo) return falla(repo, `fatal: el destino existe, origen=${de}, destino=${a}`);
  repo.indice[a] = repo.indice[de];
  delete repo.indice[de];
  repo.trabajo[a] = repo.trabajo[de];
  delete repo.trabajo[de];
  return ok(repo);
}

// ---------- git reset y git revert ----------

function reset(repo: Repo, args: string[]): Resultado {
  const modos = ['--soft', '--mixed', '--hard'];
  const modo = args.find((a) => modos.includes(a)) ?? '--mixed';
  const resto = args.filter((a) => !modos.includes(a) && a !== '--');
  // git reset <archivo> (o git reset HEAD <archivo>): saca del staging, como restore --staged
  const archivos = resto.filter((a) => !resolverCommit(repo, a));
  if (archivos.length && !args.some((a) => modos.includes(a))) {
    const base = resto[0] && resolverCommit(repo, resto[0]) ? resto[0] : 'HEAD';
    const r = restore(repo, ['--staged', `--source=${base}`, ...archivos]);
    return r.error ? r : ok(r.repo, `Cambios fuera del área de stage tras el reset:\n${archivos.map((n) => `M\t${n}`).join('\n')}`);
  }
  const ref = resto[0] ?? 'HEAD';
  const id = resolverCommit(repo, ref);
  if (!id) return falla(repo, `fatal: argumento ambiguo '${ref}': revisión desconocida o ruta fuera del árbol de trabajo.`);
  const destino = repo.commits[id];
  const antesIndice = { ...repo.indice };
  avanzarHead(repo, id, `reset: moving to ${ref}`);
  repo.fusion = null;
  if (modo === '--soft') return ok(repo);
  repo.indice = { ...destino.arbol };
  if (modo === '--mixed') {
    const fuera = Object.entries(estadoTrabajo(repo)).filter(([, e]) => e === 'modificado' || e === 'eliminado');
    return ok(repo, fuera.length ? `Cambios fuera del área de stage tras el reset:\n${fuera.map(([n, e]) => `${e === 'eliminado' ? 'D' : 'M'}\t${n}`).join('\n')}` : '');
  }
  // --hard: el directorio de trabajo también; lo que nunca tuvo seguimiento se queda
  for (const n of Object.keys(repo.trabajo)) if (n in antesIndice || n in destino.arbol) delete repo.trabajo[n];
  Object.assign(repo.trabajo, destino.arbol);
  return ok(repo, `HEAD está ahora en ${id} ${destino.mensaje}`);
}

function revert(repo: Repo, args: string[]): Resultado {
  const ref = args.find((a) => !a.startsWith('-'));
  if (!ref) return falla(repo, 'uso: git revert [<opciones>] <commit>...');
  const id = resolverCommit(repo, ref);
  if (!id) return falla(repo, `fatal: argumento ambiguo '${ref}': revisión desconocida`);
  const c = repo.commits[id];
  if (c.padres.length > 1) return falla(repo, `error: el commit ${id} es una fusión pero no se dio la opción -m.`);
  if (!iguales(repo.indice, arbolDeHead(repo))) return falla(repo, 'error: tus cambios locales serían sobrescritos por revert.\nayuda: confirma tus cambios o guárdalos en un stash para continuar.\nfatal: revert falló');
  const padre = c.padres[0] ? repo.commits[c.padres[0]].arbol : {};
  const nuevo = { ...arbolDeHead(repo) };
  for (const n of Object.keys(diferencias(padre, c.arbol))) {
    if (nuevo[n] !== c.arbol[n]) {
      return falla(repo, `error: no se pudo revertir ${id}... ${c.mensaje}\n(este visualizador no simula conflictos de revert)`);
    }
    if (n in padre) nuevo[n] = padre[n]; else delete nuevo[n];
  }
  const msj = `Revert "${c.mensaje}"`;
  const nid = nuevoCommit(repo, [commitDeHead(repo)!], msj, nuevo);
  repo.indice = { ...nuevo };
  for (const n of Object.keys(diferencias(arbolDeHead(repo), nuevo))) {
    if (n in nuevo) repo.trabajo[n] = nuevo[n]; else delete repo.trabajo[n];
  }
  avanzarHead(repo, nid, `revert: ${msj}`);
  return ok(repo, `[${repo.head.tipo === 'rama' ? repo.head.rama : 'HEAD desacoplado'} ${nid}] ${msj}`);
}

// ---------- git merge ----------

/** El ancestro común más reciente de dos commits */
export function baseDeFusion(repo: Repo, a: string, b: string): string | null {
  const deA = ancestros(repo, a);
  const comunes = [...ancestros(repo, b)].filter((id) => deA.has(id));
  if (!comunes.length) return null;
  return comunes.sort((x, y) => repo.commits[y].orden - repo.commits[x].orden)[0];
}

function mensajeFusion(repo: Repo, rama: string): string {
  const actual = repo.head.tipo === 'rama' ? repo.head.rama : null;
  return actual === RAMA_INICIAL || !actual ? `Merge branch '${rama}'` : `Merge branch '${rama}' into ${actual}`;
}

function merge(repo: Repo, args: string[]): Resultado {
  if (args.includes('--abort')) {
    if (!repo.fusion) return falla(repo, 'fatal: no hay una fusión que abortar (falta MERGE_HEAD).');
    const arbol = arbolDeHead(repo);
    for (const n of Object.keys({ ...repo.indice, ...arbol })) {
      if (n in arbol) { repo.indice[n] = arbol[n]; repo.trabajo[n] = arbol[n]; } else { delete repo.indice[n]; delete repo.trabajo[n]; }
    }
    repo.fusion = null;
    return ok(repo);
  }
  if (args.includes('--continue')) return commit(repo, ['--no-edit']);
  if (repo.fusion) return falla(repo, 'error: No has concluido la fusión (existe MERGE_HEAD).\nayuda: Por favor, realiza un commit con los cambios antes de fusionar.\nfatal: Saliendo por una fusión no concluida.');
  const sinFf = args.includes('--no-ff');
  // -m "mensaje": el mensaje del commit de fusión; no es la rama a fusionar
  const im = args.indexOf('-m');
  const propio = im >= 0 ? args[im + 1] : undefined;
  const ref = args.find((a, i) => !a.startsWith('-') && !(im >= 0 && i === im + 1));
  if (!ref) return falla(repo, 'fatal: no se especificó ningún commit para fusionar');
  const otro = resolverCommit(repo, ref);
  if (!otro) return falla(repo, `merge: ${ref} - no es algo que podamos fusionar`);
  const actual = commitDeHead(repo);
  if (!actual) return falla(repo, 'fatal: tu rama actual no tiene commits todavía');
  if (ancestros(repo, actual).has(otro)) return ok(repo, 'Ya está actualizado.');

  // Fast-forward: la rama actual está entera dentro de la otra; basta con mover la etiqueta
  if (ancestros(repo, otro).has(actual) && !sinFf) {
    const m = actualizarArbol(repo, repo.commits[otro].arbol, 'al fusionar');
    if (m) return m;
    avanzarHead(repo, otro, `merge ${ref}: Fast-forward`);
    const cambiados = Object.keys(diferencias(repo.commits[actual].arbol, repo.commits[otro].arbol));
    return ok(repo, `Actualizando ${actual}..${otro}\nFast-forward\n${cambiados.map((n) => ` ${n}`).join('\n')}`);
  }

  if (args.includes('--ff-only')) return falla(repo, 'ayuda: Tu rama tiene commits que la otra no tiene.\nfatal: No es posible hacer fast-forward, abortando.');
  const base = baseDeFusion(repo, actual, otro);
  const o = base ? repo.commits[base].arbol : {};
  const a = repo.commits[actual].arbol;
  const b = repo.commits[otro].arbol;
  const resultado: Archivos = {};
  const conflictos: string[] = [];
  const marcados: Archivos = {};
  for (const n of [...new Set([...Object.keys(o), ...Object.keys(a), ...Object.keys(b)])].sort()) {
    const [vo, va, vb] = [o[n], a[n], b[n]];
    if (va === vb) { if (va !== undefined) resultado[n] = va; }
    else if (va === vo) { if (vb !== undefined) resultado[n] = vb; }
    else if (vb === vo) { if (va !== undefined) resultado[n] = va; }
    else {
      conflictos.push(n);
      marcados[n] = `<<<<<<< HEAD\n${va ?? ''}\n=======\n${vb ?? ''}\n>>>>>>> ${ref}`;
      if (va !== undefined) resultado[n] = va;
    }
  }
  const m = actualizarArbol(repo, resultado, 'al fusionar');
  if (m) return m;
  if (conflictos.length) {
    for (const n of conflictos) repo.trabajo[n] = marcados[n];
    repo.fusion = { commit: otro, rama: ref, conflictos };
    return falla(repo, `${conflictos.map((n) => `Auto-fusionando ${n}\nCONFLICTO (contenido): Conflicto de fusión en ${n}`).join('\n')}\nFusión automática falló; arregla los conflictos y luego realiza un commit con el resultado.`);
  }
  const msj = propio ?? mensajeFusion(repo, ref);
  const id = nuevoCommit(repo, [actual, otro], msj, resultado);
  avanzarHead(repo, id, `merge ${ref}: Merge made by the 'ort' strategy.`);
  return ok(repo, `Merge hecho por la estrategia 'ort'.`);
}

// ---------- copiar commits: cherry-pick y rebase ----------

/**
 * Aplica sobre un árbol los cambios que introdujo un commit (respecto de su primer padre).
 * Devuelve null si choca con lo que ya hay: ese archivo cambió también en el árbol de destino.
 */
function aplicarCambios(repo: Repo, id: string, sobre: Archivos): Archivos | null {
  const c = repo.commits[id];
  const padre = c.padres[0] ? repo.commits[c.padres[0]].arbol : {};
  const r = { ...sobre };
  for (const n of Object.keys(diferencias(padre, c.arbol))) {
    if (r[n] === c.arbol[n]) continue; // el cambio ya estaba
    if (r[n] !== padre[n]) return null;
    if (n in c.arbol) r[n] = c.arbol[n]; else delete r[n];
  }
  return r;
}

const nombreDeHead = (repo: Repo) => (repo.head.tipo === 'rama' ? repo.head.rama : 'HEAD desacoplado');

function cherryPick(repo: Repo, args: string[]): Resultado {
  const refs = args.filter((a) => !a.startsWith('-'));
  if (!refs.length) return falla(repo, 'uso: git cherry-pick [<opciones>] <commit>...');
  if (repo.fusion) return falla(repo, 'error: hay una fusión a medias. Termínala o cancélala antes.');
  if (!commitDeHead(repo)) return falla(repo, 'fatal: tu rama actual no tiene commits todavía');
  if (!iguales(repo.indice, arbolDeHead(repo))) return falla(repo, 'error: tus cambios locales serían sobrescritos por cherry-pick.\nayuda: confirma tus cambios o guárdalos en un stash para continuar.\nfatal: cherry-pick falló');
  const salidas: string[] = [];
  for (const ref of refs) {
    const id = resolverCommit(repo, ref);
    if (!id) return falla(repo, `fatal: argumento ambiguo '${ref}': revisión desconocida`);
    const c = repo.commits[id];
    if (c.padres.length > 1) return falla(repo, `error: el commit ${id} es una fusión pero no se dio la opción -m.`);
    const arbol = aplicarCambios(repo, id, arbolDeHead(repo));
    if (!arbol) return falla(repo, `error: no se pudo aplicar ${id}... ${c.mensaje}\n(este visualizador no simula conflictos de cherry-pick)`);
    if (iguales(arbol, arbolDeHead(repo))) return falla(repo, `En la rama ${nombreDeHead(repo)}\nEl cherry-pick anterior ahora está vacío, posiblemente debido a la resolución de conflictos.`);
    const m = actualizarArbol(repo, arbol, 'al hacer cherry-pick');
    if (m) return m;
    const nid = nuevoCommit(repo, [commitDeHead(repo)!], c.mensaje, arbol);
    avanzarHead(repo, nid, `cherry-pick: ${c.mensaje}`);
    salidas.push(`[${nombreDeHead(repo)} ${nid}] ${c.mensaje}`);
  }
  return ok(repo, salidas.join('\n'));
}

interface PasoPlan { accion: 'pick' | 'reword' | 'squash' | 'fixup' | 'drop'; id: string; mensaje?: string }

/** «pick 1; squash 3; reword 2 Mensaje nuevo; drop 4»: los números son la posición en la lista */
function leerPlan(texto: string, lista: string[]): PasoPlan[] | string {
  const pasos: PasoPlan[] = [];
  const alias: Record<string, PasoPlan['accion']> = { p: 'pick', r: 'reword', s: 'squash', f: 'fixup', d: 'drop' };
  for (const parte of texto.split(';').map((x) => x.trim()).filter(Boolean)) {
    const m = parte.match(/^(\w+)\s+(\d+)(?:\s+(.+))?$/);
    if (!m) return `línea del plan no válida: ${parte}`;
    const accion = (alias[m[1]] ?? m[1]) as PasoPlan['accion'];
    if (!['pick', 'reword', 'squash', 'fixup', 'drop'].includes(accion)) return `acción desconocida: ${m[1]}`;
    const id = lista[Number(m[2]) - 1];
    if (!id) return `no hay commit número ${m[2]} en la lista`;
    pasos.push({ accion, id, mensaje: m[3] });
  }
  return pasos;
}

function rebase(repo: Repo, args: string[], plan: string | null): Resultado {
  if (args.includes('--abort') || args.includes('--continue')) return falla(repo, 'fatal: no hay un rebase en progreso');
  if (repo.fusion) return falla(repo, 'error: hay una fusión a medias. Termínala o cancélala antes.');
  const interactivo = args.includes('-i') || args.includes('--interactive');
  // --onto <nueva-base> <desde> [<rama>]: los commits de <rama> que no están en <desde>, sobre <nueva-base>
  const io = args.indexOf('--onto');
  const onto = io >= 0 ? args[io + 1] : undefined;
  if (io >= 0 && !onto) return falla(repo, "error: la opción '--onto' requiere un valor");
  const refs = args.filter((a, i) => !a.startsWith('-') && !(io >= 0 && i === io + 1));
  if (!refs.length) return falla(repo, 'uso: git rebase [-i] [--onto <nueva-base>] <rama-base> [<rama>]');
  if (refs[1]) {
    const r = cambiar(repo, [refs[1]]);
    if (r.error) return r;
    repo = r.repo;
  }
  if (repo.head.tipo !== 'rama') return falla(repo, 'fatal: este visualizador solo simula rebase estando en una rama');
  const rama = repo.head.rama;
  const actual = commitDeHead(repo);
  const desde = resolverCommit(repo, refs[0]);
  const destino = onto ? resolverCommit(repo, onto) : desde;
  if (!actual) return falla(repo, 'fatal: tu rama actual no tiene commits todavía');
  if (!desde) return falla(repo, `fatal: upstream inválido '${refs[0]}'`);
  if (!destino) return falla(repo, `fatal: No existe tal referencia: '${onto}'`);
  const tocados = Object.keys({ ...repo.indice, ...arbolDeHead(repo) }).some((n) => repo.indice[n] !== arbolDeHead(repo)[n] || repo.trabajo[n] !== repo.indice[n]);
  if (tocados) return falla(repo, 'error: no se puede hacer rebase: tienes cambios sin confirmar.\nerror: por favor, confírmalos o guárdalos en un stash.');
  const respaldo = clonar(repo);

  // Commits propios de la rama: alcanzables desde ella pero no desde el destino, del más viejo al más nuevo
  const delDestino = new Set([...ancestros(repo, destino), ...ancestros(repo, desde)]);
  const propios = [...ancestros(repo, actual)].filter((id) => !delDestino.has(id) && repo.commits[id].padres.length < 2)
    .sort((a, b) => repo.commits[a].orden - repo.commits[b].orden);

  if (!interactivo && ancestros(repo, actual).has(destino) && (!onto || ancestros(repo, desde).has(destino))) return ok(repo, `La rama actual ${rama} está actualizada.`);

  let pasos: PasoPlan[];
  let mostrarPlan = '';
  if (interactivo) {
    if (!plan) return falla(repo, 'git rebase -i abre un editor con la lista de commits.\n(en este visualizador, escribe el plan al final: # plan: pick 1; squash 2; …)');
    const leido = leerPlan(plan, propios);
    if (typeof leido === 'string') return falla(repo, `error: ${leido}`);
    pasos = leido;
    mostrarPlan = '# Plan guardado en el editor:\n' + pasos.map((x) => `${x.accion} ${x.id} ${x.accion === 'reword' && x.mensaje ? x.mensaje : repo.commits[x.id].mensaje}`).join('\n') + '\n';
  } else {
    pasos = propios.map((id) => ({ accion: 'pick' as const, id }));
  }

  // Reproducir los commits encima del destino. Si un commit queda con el mismo padre y sin cambios, se reutiliza
  let base = destino;
  let arbol = repo.commits[destino].arbol;
  const salidas: string[] = [];
  const reflog: EntradaReflog[] = [{ id: destino, accion: `rebase (start): checkout ${onto ?? refs[0]}` }];
  let reescrito = false;
  for (const paso of pasos) {
    const c = repo.commits[paso.id];
    if (paso.accion === 'drop') { reescrito = true; continue; }
    const nuevoArbol = aplicarCambios(repo, paso.id, arbol);
    if (!nuevoArbol) return falla(respaldo, `error: no se pudo aplicar ${paso.id}... ${c.mensaje}\n(este visualizador no simula conflictos durante un rebase)`);
    if (paso.accion === 'squash' || paso.accion === 'fixup') {
      const previo = repo.commits[base];
      if (base === destino) return falla(respaldo, `error: no se puede hacer '${paso.accion}' sin un commit previo`);
      const mensaje = paso.accion === 'fixup' ? previo.mensaje : (paso.mensaje ?? `${previo.mensaje}\n\n${c.mensaje}`);
      base = nuevoCommit(repo, previo.padres, mensaje, nuevoArbol);
      reflog.unshift({ id: base, accion: `rebase (${paso.accion}): ${mensaje.split('\n')[0]}` });
      arbol = nuevoArbol;
      reescrito = true;
      continue;
    }
    const mensaje = paso.accion === 'reword' && paso.mensaje ? paso.mensaje : c.mensaje;
    if (!reescrito && c.padres[0] === base && mensaje === c.mensaje) {
      base = paso.id; // no cambia nada: git lo deja tal cual
    } else {
      if (iguales(nuevoArbol, arbol)) { salidas.push(`omitiendo ${paso.id}: su contenido ya está en ${onto ?? refs[0]}`); continue; }
      base = nuevoCommit(repo, [base], mensaje, nuevoArbol);
      reescrito = true;
      reflog.unshift({ id: base, accion: `rebase (${paso.accion}): ${mensaje}` });
    }
    arbol = nuevoArbol;
  }

  const m = actualizarArbol(repo, arbol, 'al hacer rebase');
  if (m) return m;
  repo.ramas[rama] = base;
  repo.reflog.unshift(...reflog);
  repo.reflog.unshift({ id: base, accion: `rebase (finish): returning to refs/heads/${rama}` });
  return ok(repo, `${mostrarPlan}${salidas.map((x) => x + '\n').join('')}Rebase aplicado satisfactoriamente y actualizado refs/heads/${rama}.`);
}

// ---------- git tag ----------

function tag(repo: Repo, args: string[]): Resultado {
  if (!args.length || args[0] === '-l' || args[0] === '--list') return ok(repo, Object.keys(repo.tags).sort().join('\n'));
  if (args[0] === '-d' || args[0] === '--delete') {
    const salidas: string[] = [];
    for (const n of args.slice(1)) {
      if (!repo.tags[n]) return falla(repo, `error: etiqueta '${n}' no encontrada.`);
      salidas.push(`Etiqueta '${n}' eliminada (era ${repo.tags[n].id})`);
      delete repo.tags[n];
    }
    return ok(repo, salidas.join('\n'));
  }
  let mensaje: string | undefined;
  let anotada = false;
  const resto: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-a' || a === '--annotate') anotada = true;
    else if (a === '-m' || a === '--message') { mensaje = args[++i]; anotada = true; }
    else if (a === '-am') { anotada = true; mensaje = args[++i]; }
    else resto.push(a);
  }
  const [nombre, ref = 'HEAD'] = resto;
  if (!nombre) return falla(repo, 'uso: git tag [-a] [-m <mensaje>] <nombre> [<commit>]');
  if (!/^[\w.\-/]+$/.test(nombre) || nombre.includes('..')) return falla(repo, `fatal: '${nombre}' no es un nombre de etiqueta válido.`);
  if (repo.tags[nombre]) return falla(repo, `fatal: la etiqueta '${nombre}' ya existe`);
  if (anotada && !mensaje) return falla(repo, 'git tag -a abre un editor para el mensaje.\n(en este visualizador, añade -m "mensaje")');
  const id = resolverCommit(repo, ref);
  if (!id) return falla(repo, `fatal: Nombre de objeto no válido: '${ref}'.`);
  repo.tags[nombre] = mensaje ? { id, mensaje } : { id };
  return ok(repo);
}

// ---------- git stash ----------

function stash(repo: Repo, args: string[]): Resultado {
  const [sub = 'push', ...resto] = args[0]?.startsWith('-') ? ['push', ...args] : args;
  const cual = (ref?: string): number | null => {
    if (!ref) return 0;
    const m = /^(?:stash@\{(\d+)\}|(\d+))$/.exec(ref);
    return m ? Number(m[1] ?? m[2]) : null;
  };
  const etiqueta = (i: number) => `stash@{${i}}`;
  const rama = nombreDeHead(repo);
  switch (sub) {
    case 'push': case 'save': {
      if (repo.fusion) return falla(repo, 'error: no se puede guardar en el stash en medio de una fusión');
      const head = commitDeHead(repo);
      if (!head) return falla(repo, 'Aún no se puede guardar el stash: tu rama no tiene commits');
      let mensaje: string | null = null;
      let conNuevos = false;
      for (let i = 0; i < resto.length; i++) {
        if (resto[i] === '-m' || resto[i] === '--message') mensaje = resto[++i] ?? null;
        else if (resto[i] === '-u' || resto[i] === '--include-untracked') conNuevos = true;
        else if (sub === 'save' && !resto[i].startsWith('-')) mensaje = resto[i];
      }
      const arbol = arbolDeHead(repo);
      const seguidos = new Set([...Object.keys(arbol), ...Object.keys(repo.indice)]);
      const nuevos = Object.keys(repo.trabajo).filter((n) => !seguidos.has(n) && !ignorado(repo, n));
      const cambios = [...seguidos].some((n) => repo.indice[n] !== arbol[n] || repo.trabajo[n] !== repo.indice[n]);
      if (!cambios && !(conNuevos && nuevos.length)) return ok(repo, 'No hay cambios locales para guardar');
      const trabajo: Archivos = {};
      for (const n of [...seguidos, ...(conNuevos ? nuevos : [])]) if (n in repo.trabajo) trabajo[n] = repo.trabajo[n];
      const texto = mensaje ? `On ${rama}: ${mensaje}` : `WIP on ${rama}: ${head} ${repo.commits[head].mensaje}`;
      repo.contador++;
      repo.stash.unshift({ mensaje: texto, base: head, indice: { ...repo.indice }, trabajo, id: hash(`stash|${repo.contador}|${texto}`) });
      // Staging y archivos con seguimiento vuelven al último commit; lo nuevo se queda salvo con -u
      for (const n of seguidos) {
        if (n in arbol) { repo.indice[n] = arbol[n]; repo.trabajo[n] = arbol[n]; }
        else { delete repo.indice[n]; delete repo.trabajo[n]; }
      }
      if (conNuevos) for (const n of nuevos) delete repo.trabajo[n];
      return ok(repo, `Directorio de trabajo y estado de índice guardados ${texto}`);
    }
    case 'list':
      return ok(repo, repo.stash.map((g, i) => `${etiqueta(i)}: ${g.mensaje}`).join('\n'));
    case 'show': {
      const i = cual(resto.find((a) => !a.startsWith('-')));
      const g = i === null ? undefined : repo.stash[i];
      if (!g) return falla(repo, 'error: no hay entradas en el stash');
      const base = repo.commits[g.base].arbol;
      return ok(repo, Object.keys(diferencias(base, g.trabajo)).sort().map((n) => ` ${n}`).join('\n'));
    }
    case 'apply': case 'pop': {
      const ref = resto.find((a) => !a.startsWith('-'));
      const i = cual(ref);
      const g = i === null ? undefined : repo.stash[i];
      if (!g || i === null) return falla(repo, ref ? `error: ${ref} no es una referencia válida` : 'No se encontraron entradas en el stash.');
      const base = repo.commits[g.base].arbol;
      const arbol = arbolDeHead(repo);
      const tocados = Object.keys(diferencias(base, g.trabajo));
      const pisados = tocados.filter((n) => repo.trabajo[n] !== arbol[n] && repo.trabajo[n] !== g.trabajo[n] && (n in arbol || n in repo.trabajo));
      if (pisados.length) return falla(repo, `error: Los cambios locales de los siguientes archivos serían sobrescritos al aplicar el stash:\n${pisados.map((n) => `\t${n}`).join('\n')}\nPor favor confirma tus cambios o guárdalos en un stash antes.\nAbortando`);
      const choques = tocados.filter((n) => arbol[n] !== base[n] && arbol[n] !== g.trabajo[n]);
      if (choques.length) return falla(repo, `CONFLICTO (contenido): Conflicto de fusión en ${choques[0]}\n(este visualizador no simula conflictos al aplicar un stash)`);
      for (const n of tocados) {
        if (n in g.trabajo) repo.trabajo[n] = g.trabajo[n]; else delete repo.trabajo[n];
        // Sin --index, lo preparado vuelve sin preparar, salvo los archivos nuevos, que siguen en el staging
        if (!(n in base) && n in g.indice) repo.indice[n] = g.indice[n];
      }
      let salida = status(repo);
      if (sub === 'pop') {
        repo.stash.splice(i, 1);
        salida += `\nDescartado refs/stash@{${i}} (${g.id})`;
      }
      return ok(repo, salida);
    }
    case 'drop': {
      const ref = resto.find((a) => !a.startsWith('-'));
      const i = cual(ref);
      const g = i === null ? undefined : repo.stash[i];
      if (!g || i === null) return falla(repo, ref ? `error: ${ref} no es una referencia válida` : 'No se encontraron entradas en el stash.');
      repo.stash.splice(i, 1);
      return ok(repo, `Descartado refs/stash@{${i}} (${g.id})`);
    }
    case 'clear':
      repo.stash = [];
      return ok(repo);
    default:
      return falla(repo, `git stash ${sub}: subcomando aún no simulado en este visualizador`);
  }
}

// ---------- git blame ----------

/** Para cada línea del archivo en HEAD, el commit que la escribió tal como está */
function blame(repo: Repo, args: string[]): Resultado {
  const archivo = args.filter((a) => !a.startsWith('-')).pop();
  if (!archivo) return falla(repo, 'uso: git blame <archivo>');
  const head = commitDeHead(repo);
  if (!head || !(archivo in repo.commits[head].arbol)) return falla(repo, `fatal: no existe la ruta ${archivo} en HEAD`);
  const lineas = repo.commits[head].arbol[archivo].split('\n');
  const origen: (string | null)[] = lineas.map(() => null);
  // mapa[k] = posición en el archivo final de la línea k de la versión que estamos mirando (-1: ya no está)
  let mapa = lineas.map((_, i) => i);
  let c: string | undefined = head;
  while (c && mapa.some((x) => x >= 0)) {
    const commit: Commit = repo.commits[c];
    const texto = commit.arbol[archivo].split('\n');
    const padre: string | undefined = commit.padres[0];
    const enPadre = padre !== undefined && archivo in repo.commits[padre].arbol ? repo.commits[padre].arbol[archivo].split('\n') : null;
    if (!enPadre) { for (const f of mapa) if (f >= 0 && origen[f] === null) origen[f] = c; break; }
    const siguiente = new Array<number>(enPadre.length).fill(-1);
    let i = 0, j = 0;
    for (const l of diffLineas(enPadre, texto)) {
      if (l[0] === ' ') { siguiente[i++] = mapa[j++]; }
      else if (l[0] === '-') i++;
      else { const f = mapa[j++]; if (f >= 0 && origen[f] === null) origen[f] = c; }
    }
    mapa = siguiente;
    c = padre;
  }
  const raices = new Set(Object.values(repo.commits).filter((x) => x.padres.length === 0).map((x) => x.id));
  const autores = origen.map((id) => repo.commits[id!].autor ?? AUTOR.nombre);
  const ancho = Math.max(...autores.map((a) => a.length));
  const anchoN = String(lineas.length).length;
  return ok(repo, lineas.map((l, k) => {
    const id = origen[k]!;
    return `${raices.has(id) ? '^' : ''}${id}${raices.has(id) ? '' : ' '} (${autores[k].padEnd(ancho)} 2026-12-07 ${horaDe(repo.commits[id])} -0500 ${String(k + 1).padStart(anchoN)}) ${l}`;
  }).join('\n'));
}

// ---------- git grep ----------

/** Busca texto en los archivos con seguimiento (o en los de un commit) */
function grep(repo: Repo, args: string[]): Resultado {
  let numeros = false, sinMayus = false, contar = false, soloNombres = false;
  const resto: string[] = [];
  for (const a of args) {
    if (a === '-n' || a === '--line-number') numeros = true;
    else if (a === '-i' || a === '--ignore-case') sinMayus = true;
    else if (a === '-c' || a === '--count') contar = true;
    else if (a === '-l' || a === '--files-with-matches') soloNombres = true;
    else if (a === '--') continue;
    else if (a.startsWith('-')) return falla(repo, `git grep ${a}: opción aún no simulada en este visualizador`);
    else resto.push(a);
  }
  const [aguja, ...otros] = resto;
  if (aguja === undefined) return falla(repo, 'uso: git grep [<opciones>] <texto> [<commit>] [-- <ruta>...]');
  let prefijo = '';
  let archivos: Archivos;
  const ref = otros[0] && resolverCommit(repo, otros[0]) ? otros.shift()! : null;
  if (ref) { prefijo = `${ref}:`; archivos = repo.commits[resolverCommit(repo, ref)!].arbol; }
  else {
    archivos = {};
    for (const n of new Set([...Object.keys(repo.indice), ...Object.keys(arbolDeHead(repo))])) if (n in repo.trabajo) archivos[n] = repo.trabajo[n];
  }
  const dentro = (n: string) => !otros.length || otros.some((r) => n === r || n.startsWith(r.replace(/\/?$/, '/')));
  const casa = (l: string) => (sinMayus ? l.toLowerCase().includes(aguja.toLowerCase()) : l.includes(aguja));
  const r: string[] = [];
  for (const n of Object.keys(archivos).sort()) {
    if (!dentro(n)) continue;
    const lineas = archivos[n].split('\n');
    const hits = lineas.map((l, i) => [l, i + 1] as const).filter(([l]) => casa(l));
    if (!hits.length) continue;
    if (soloNombres) r.push(`${prefijo}${n}`);
    else if (contar) r.push(`${prefijo}${n}:${hits.length}`);
    else for (const [l, i] of hits) r.push(`${prefijo}${n}:${numeros ? `${i}:` : ''}${l}`);
  }
  return ok(repo, r.join('\n'));
}

// ---------- git bisect ----------

function bisect(repo: Repo, args: string[]): Resultado {
  const [sub, ...resto] = args;
  const b = repo.bisect ?? null;
  if (sub === 'start') {
    if (!commitDeHead(repo)) return falla(repo, 'fatal: no hay commits todavía');
    repo.bisect = { malo: null, buenos: [], inicio: structuredClone(repo.head) };
    const [malo, ...buenos] = resto;
    if (malo) { const r = bisect(repo, ['bad', malo]); if (r.error) return r; repo = r.repo; }
    for (const g of buenos) { const r = bisect(repo, ['good', g]); if (r.error || !repo.bisect) return r; repo = r.repo; }
    return siguientePaso(repo, 'estado: esperando commits buenos y malos');
  }
  if (sub === 'reset') {
    if (!b) return ok(repo, 'No estamos biseccionando.');
    repo.bisect = null;
    if (b.inicio.tipo === 'rama') {
      const destino = b.inicio.rama;
      const m = actualizarArbol(repo, repo.commits[repo.ramas[destino]].arbol, 'al cambiar de rama');
      if (m) return m;
      const desde = commitDeHead(repo)!;
      repo.head = { tipo: 'rama', rama: destino };
      repo.reflog.unshift({ id: repo.ramas[destino], accion: `checkout: moving from ${desde} to ${destino}` });
      return ok(repo, `La posición previa de HEAD era ${desde} ${repo.commits[desde].mensaje}\nCambiado a rama '${destino}'`);
    }
    return irACommit(repo, b.inicio.commit, b.inicio.commit);
  }
  if (sub === 'bad' || sub === 'new' || sub === 'good' || sub === 'old') {
    if (!b) return falla(repo, 'Primero tienes que empezar con "git bisect start"');
    const id = resolverCommit(repo, resto[0] ?? 'HEAD');
    if (!id) return falla(repo, `fatal: argumento ambiguo '${resto[0]}': revisión desconocida`);
    if (sub === 'bad' || sub === 'new') b.malo = id; else if (!b.buenos.includes(id)) b.buenos.push(id);
    return siguientePaso(repo, '');
  }
  if (sub === 'log') {
    if (!b) return falla(repo, 'No estamos biseccionando.');
    return ok(repo, [...b.buenos.map((g) => `# good: [${g}] ${repo.commits[g].mensaje}\ngit bisect good ${g}`), b.malo ? `# bad: [${b.malo}] ${repo.commits[b.malo].mensaje}\ngit bisect bad ${b.malo}` : ''].filter(Boolean).join('\n'));
  }
  return falla(repo, `git bisect ${sub ?? ''}: subcomando aún no simulado en este visualizador`);
}

/** Con un malo y al menos un bueno, salta al commit del medio o anuncia el culpable */
function siguientePaso(repo: Repo, sinDatos: string): Resultado {
  const b = repo.bisect!;
  if (!b.malo || !b.buenos.length) {
    const falta = !b.malo ? 'malo' : 'bueno';
    return ok(repo, sinDatos || `estado: esperando un commit ${falta}`);
  }
  const buenos = new Set<string>();
  for (const g of b.buenos) for (const x of ancestros(repo, g)) buenos.add(x);
  if (buenos.has(b.malo)) return falla(repo, 'Algunos commits buenos no son ancestros del malo.\nRevisa: ¿marcaste al revés algún good o bad?');
  const candidatos = [...ancestros(repo, b.malo)].filter((x) => !buenos.has(x)).sort((x, y) => repo.commits[x].orden - repo.commits[y].orden);
  if (candidatos.length === 1) {
    const c = repo.commits[b.malo];
    return ok(repo, `${b.malo} es el primer commit malo\ncommit ${b.malo}\nAuthor: ${c.autor ?? AUTOR.nombre}\n\n    ${c.mensaje}`);
  }
  // El del medio entre los candidatos (sin contar el malo, que ya sabemos que falla)
  const resto = candidatos.filter((x) => x !== b.malo);
  const medio = resto[Math.floor((resto.length - 1) / 2)];
  const m = actualizarArbol(repo, repo.commits[medio].arbol, 'al cambiar de rama');
  if (m) return m;
  const desde = commitDeHead(repo)!;
  repo.head = { tipo: 'suelto', commit: medio };
  repo.reflog.unshift({ id: medio, accion: `checkout: moving from ${desde} to ${medio}` });
  const quedan = Math.floor(resto.length / 2);
  const pasos = Math.max(0, Math.ceil(Math.log2(resto.length + 1)) - 1);
  return ok(repo, `Biseccionando: ${quedan === 1 ? "falta 1 revisión" : `faltan ${quedan} revisiones`} por probar después de esta (aproximadamente ${pasos} ${pasos === 1 ? 'paso' : 'pasos'})\n[${medio}] ${repo.commits[medio].mensaje}`);
}

// ---------- objetos por dentro (cat-file, ls-tree) ----------

interface Objeto { tipo: 'blob' | 'tree' | 'commit'; contenido: string }

const idBlob = (texto: string) => hash(`blob|${texto}`);

/** Árbol (tree) de una carpeta: sus archivos y subcarpetas, con ids derivados del contenido */
function arbolObjeto(archivos: Archivos, objetos: Map<string, Objeto>, prefijo = ''): string {
  const hijos = new Map<string, { tipo: 'blob' | 'tree'; id: string }>();
  const carpetas = new Set<string>();
  for (const ruta of Object.keys(archivos)) {
    if (!ruta.startsWith(prefijo)) continue;
    const resto = ruta.slice(prefijo.length);
    const i = resto.indexOf('/');
    if (i >= 0) carpetas.add(resto.slice(0, i));
    else { const id = idBlob(archivos[ruta]); objetos.set(id, { tipo: 'blob', contenido: archivos[ruta] }); hijos.set(resto, { tipo: 'blob', id }); }
  }
  for (const c of carpetas) hijos.set(c, { tipo: 'tree', id: arbolObjeto(archivos, objetos, `${prefijo}${c}/`) });
  const lineas = [...hijos.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([n, h]) => `${h.tipo === 'tree' ? '040000' : '100644'} ${h.tipo} ${h.id}\t${n}`);
  const contenido = lineas.join('\n');
  const id = hash(`tree|${contenido}`);
  objetos.set(id, { tipo: 'tree', contenido });
  return id;
}

/** Todos los objetos alcanzables desde los commits del repositorio */
function objetosDe(repo: Repo): Map<string, Objeto> {
  const objetos = new Map<string, Objeto>();
  for (const c of Object.values(repo.commits)) {
    const arbol = arbolObjeto(c.arbol, objetos);
    const autor = `${c.autor ?? AUTOR.nombre} <${repo.config['user.email'] ?? AUTOR.correo}> ${1796652000 + c.orden * 420} -0500`;
    objetos.set(c.id, { tipo: 'commit', contenido: [`tree ${arbol}`, ...c.padres.map((p) => `parent ${p}`), `author ${autor}`, `committer ${autor}`, '', c.mensaje].join('\n') });
  }
  return objetos;
}

/** Acepta un id, una referencia, <ref>^{tree} y <ref>:<archivo> */
function resolverObjeto(repo: Repo, ref: string, objetos: Map<string, Objeto>): string | null {
  if (objetos.has(ref)) return ref;
  const arbol = /^(.+)\^\{tree\}$/.exec(ref);
  if (arbol) {
    const c = resolverCommit(repo, arbol[1]);
    return c ? /^tree (\w+)/.exec(objetos.get(c)!.contenido)![1] : null;
  }
  const ruta = /^([^:]*):(.+)$/.exec(ref);
  if (ruta) {
    const c = resolverCommit(repo, ruta[1] || 'HEAD');
    if (!c) return null;
    const arbol = repo.commits[c].arbol;
    const nombre = ruta[2].replace(/\/$/, '');
    if (nombre in arbol) return idBlob(arbol[nombre]);
    // Una carpeta: su tree
    return Object.keys(arbol).some((n) => n.startsWith(`${nombre}/`)) ? arbolObjeto(arbol, objetos, `${nombre}/`) : null;
  }
  return resolverCommit(repo, ref);
}

function catFile(repo: Repo, args: string[]): Resultado {
  const modo = args.find((a) => ['-t', '-p', '-s'].includes(a));
  const ref = args.find((a) => !a.startsWith('-'));
  if (!modo || !ref) return falla(repo, 'uso: git cat-file (-t | -s | -p) <objeto>');
  const objetos = objetosDe(repo);
  const id = resolverObjeto(repo, ref, objetos);
  const o = id ? objetos.get(id) : undefined;
  if (!o) return falla(repo, `fatal: no es un nombre de objeto válido: ${ref}`);
  if (modo === '-t') return ok(repo, o.tipo);
  if (modo === '-s') return ok(repo, String(new TextEncoder().encode(o.contenido + (o.tipo === 'blob' ? '\n' : '')).length));
  return ok(repo, o.contenido);
}

function lsTree(repo: Repo, args: string[]): Resultado {
  const ref = args.find((a) => !a.startsWith('-')) ?? 'HEAD';
  const objetos = objetosDe(repo);
  let id = resolverObjeto(repo, ref, objetos);
  if (id && objetos.get(id)?.tipo === 'commit') id = /^tree (\w+)/.exec(objetos.get(id)!.contenido)![1];
  const o = id ? objetos.get(id) : undefined;
  if (!o || o.tipo !== 'tree') return falla(repo, `fatal: no es un objeto tree válido: ${ref}`);
  return ok(repo, o.contenido);
}

// ---------- diferencias ----------

/** Archivos que cambian entre dos árboles */
export function diferencias(a: Archivos, b: Archivos): Record<string, true> {
  const r: Record<string, true> = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[n] !== b[n]) r[n] = true;
  return r;
}

/** Diferencia línea a línea (subsecuencia común más larga), con las marcas de git */
export function diffLineas(a: string[], b: string[]): string[] {
  const m = a.length, n = b.length;
  const t = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) {
    t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  }
  const r: string[] = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) { r.push(` ${a[i]}`); i++; j++; }
    else if (t[i + 1][j] >= t[i][j + 1]) r.push(`-${a[i++]}`);
    else r.push(`+${b[j++]}`);
  }
  while (i < m) r.push(`-${a[i++]}`);
  while (j < n) r.push(`+${b[j++]}`);
  return r;
}

function diffArchivo(nombre: string, a: string | undefined, b: string | undefined): string {
  const la = a === undefined ? [] : a.split('\n');
  const lb = b === undefined ? [] : b.split('\n');
  const cab = [`diff --git a/${nombre} b/${nombre}`];
  if (a === undefined) cab.push('new file mode 100644');
  if (b === undefined) cab.push('deleted file mode 100644');
  cab.push(`--- ${a === undefined ? '/dev/null' : `a/${nombre}`}`, `+++ ${b === undefined ? '/dev/null' : `b/${nombre}`}`);
  cab.push(`@@ -${la.length ? 1 : 0},${la.length} +${lb.length ? 1 : 0},${lb.length} @@`);
  return [...cab, ...diffLineas(la, lb)].join('\n');
}

function diffArboles(a: Archivos, b: Archivos): string {
  return Object.keys(diferencias(a, b)).sort().map((n) => diffArchivo(n, a[n], b[n])).join('\n');
}

function diff(repo: Repo, args: string[]): Resultado {
  const preparado = args.includes('--staged') || args.includes('--cached');
  const soloNombres = args.includes('--stat') || args.includes('--name-only');
  const sep = args.indexOf('--');
  const rutas = sep >= 0 ? args.slice(sep + 1) : [];
  const refs = (sep >= 0 ? args.slice(0, sep) : args).filter((a) => !a.startsWith('-'));
  let a: Archivos, b: Archivos;
  if (refs.length === 1 && refs[0].includes('..')) refs.splice(0, 1, ...refs[0].split('..'));
  if (refs.length >= 2) {
    const [x, y] = refs.map((r) => resolverCommit(repo, r));
    if (!x || !y) return falla(repo, `fatal: argumento ambiguo '${!x ? refs[0] : refs[1]}': revisión desconocida`);
    a = repo.commits[x].arbol; b = repo.commits[y].arbol;
  } else if (refs.length === 1) {
    const x = resolverCommit(repo, refs[0]);
    if (!x) return falla(repo, `fatal: argumento ambiguo '${refs[0]}': revisión desconocida`);
    a = repo.commits[x].arbol; b = preparado ? repo.indice : seguidos(repo);
  } else if (preparado) {
    a = arbolDeHead(repo); b = repo.indice;
  } else {
    // Sin opciones: lo que cambiaste y aún no preparaste (los archivos sin seguimiento no salen)
    a = repo.indice; b = seguidos(repo);
  }
  if (rutas.length) {
    const filtro = (x: Archivos) => Object.fromEntries(Object.entries(x).filter(([n]) => rutas.includes(n)));
    a = filtro(a); b = filtro(b);
  }
  if (soloNombres) return ok(repo, Object.keys(diferencias(a, b)).sort().join('\n'));
  return ok(repo, diffArboles(a, b));
}

/** El directorio de trabajo sin los archivos que Git no sigue */
function seguidos(repo: Repo): Archivos {
  const r: Archivos = {};
  for (const n of Object.keys(repo.indice)) if (n in repo.trabajo) r[n] = repo.trabajo[n];
  return r;
}

// ---------- salidas informativas ----------

function encabezadoRama(repo: Repo): string {
  return repo.head.tipo === 'rama' ? `En la rama ${repo.head.rama}` : `HEAD desacoplada en ${repo.head.commit}`;
}

function status(repo: Repo): string {
  const l = [encabezadoRama(repo), ...infoSeguimiento(repo)];
  if (!commitDeHead(repo)) l.push('', 'No hay commits todavía');
  const prep = Object.entries(cambiosPreparados(repo));
  const trab = Object.entries(estadoTrabajo(repo));
  const mod = trab.filter(([, e]) => e === 'modificado' || e === 'eliminado');
  const nuevos = trab.filter(([, e]) => e === 'sin-seguimiento');
  const conflicto = trab.filter(([, e]) => e === 'conflicto');
  const nombre: Record<string, string> = { nuevo: 'nuevos archivos', modificado: 'modificados', eliminado: 'borrados' };
  if (repo.fusion) {
    l.push(conflicto.length ? 'Tienes rutas no fusionadas.\n  (arregla los conflictos y ejecuta "git commit")\n  (usa "git merge --abort" para abortar la fusion)' : 'Todos los conflictos resueltos pero sigues fusionando.\n  (usa "git commit" para concluir la fusión)');
  }
  if (prep.length) l.push('', 'Cambios a ser confirmados:', '  (usa "git restore --staged <archivo>..." para sacar del área de stage)', ...prep.map(([n, e]) => `\t${(nombre[e] + ':').padEnd(17)}${n}`));
  if (conflicto.length) l.push('', 'Rutas no fusionadas:', '  (usa "git add <archivo>..." para marcar una resolución)', ...conflicto.map(([n]) => `\t${'ambos modificados:'.padEnd(19)}${n}`));
  if (mod.length) l.push('', 'Cambios no rastreados para el commit:', '  (usa "git add <archivo>..." para actualizar lo que será confirmado)', '  (usa "git restore <archivo>..." para descartar los cambios en el directorio de trabajo)', ...mod.map(([n, e]) => `\t${(nombre[e] + ':').padEnd(17)}${n}`));
  if (nuevos.length) l.push('', 'Archivos sin seguimiento:', '  (usa "git add <archivo>..." para incluirlo a lo que será confirmado)', ...nuevos.map(([n]) => `\t${n}`));
  if (!prep.length && !mod.length && !nuevos.length && !conflicto.length) l.push(repo.fusion ? '' : 'nada para hacer commit, el árbol de trabajo está limpio');
  return l.join('\n').replace(/\n+$/, '');
}

function statusCorto(repo: Repo): string {
  const prep = cambiosPreparados(repo);
  const trab = estadoTrabajo(repo);
  const letra: Record<string, string> = { nuevo: 'A', modificado: 'M', eliminado: 'D' };
  const r: string[] = [];
  for (const n of [...new Set([...Object.keys(prep), ...Object.keys(trab)])].sort()) {
    const t = trab[n];
    if (t === 'ignorado') continue;
    if (t === 'conflicto') { r.push(`UU ${n}`); continue; }
    if (t === 'sin-seguimiento') { r.push(`?? ${n}`); continue; }
    const x = prep[n] ? letra[prep[n]] : ' ';
    const y = t === 'modificado' ? 'M' : t === 'eliminado' ? 'D' : ' ';
    if (x !== ' ' || y !== ' ') r.push(`${x}${y} ${n}`);
  }
  return r.join('\n');
}

function decoracion(repo: Repo, id: string): string {
  const r = repo.ordenRamas.filter((n) => repo.ramas[n] === id).sort();
  const actual = repo.head.tipo === 'rama' ? repo.head.rama : null;
  const partes = r.filter((n) => n !== actual);
  if (actual && repo.ramas[actual] === id) partes.unshift(`HEAD -> ${actual}`);
  if (repo.head.tipo === 'suelto' && repo.head.commit === id) partes.unshift('HEAD');
  for (const k of Object.keys(repo.seguimiento ?? {}).sort()) if (repo.seguimiento![k] === id) partes.push(k);
  for (const [r, rama] of Object.entries(repo.cabezas ?? {})) if (repo.seguimiento?.[`${r}/${rama}`] === id) partes.push(`${r}/HEAD`);
  for (const t of Object.keys(repo.tags ?? {}).sort()) if (repo.tags[t].id === id) partes.push(`tag: ${t}`);
  return partes.length ? ` (${partes.join(', ')})` : '';
}

const DIAS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Fecha inventada pero estable: un commit cada pocos minutos de un lunes de diciembre */
function horaDe(c: Commit): string {
  const min = c.orden * 7;
  return `${String(9 + Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}:00`;
}

function cabeceraLarga(repo: Repo, c: Commit): string {
  const hora = horaDe(c);
  const nombre = c.autor ?? repo.config['user.name'] ?? AUTOR.nombre;
  const correo = repo.config['user.email'] ?? AUTOR.correo;
  const l = [`commit ${c.id}${decoracion(repo, c.id)}`];
  if (c.padres.length > 1) l.push(`Merge: ${c.padres.join(' ')}`);
  l.push(`Author: ${nombre} <${correo}>`, `Date:   ${DIAS[0]} Dec 7 ${hora} 2026 -0500`, '', `    ${c.mensaje}`);
  return l.join('\n');
}

/** git log: por defecto el formato largo; también --oneline, -n, --all y una rama o commit de inicio */
function log(repo: Repo, args: string[]): Resultado {
  let corto = false;
  let limite = Infinity;
  let todas = false;
  let grafo = false;
  let buscaMensaje: string | null = null;
  let buscaTexto: string | null = null;
  let autor: string | null = null;
  let sinMayus = false;
  let rutas: string[] = [];
  const refs: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') { rutas = args.slice(i + 1); break; }
    if (a === '--grep') buscaMensaje = args[++i] ?? '';
    else if (a.startsWith('--grep=')) buscaMensaje = a.slice(7);
    else if (a === '-S') buscaTexto = args[++i] ?? '';
    else if (a.startsWith('-S')) buscaTexto = a.slice(2);
    else if (a === '--author') autor = args[++i] ?? '';
    else if (a.startsWith('--author=')) autor = a.slice(9);
    else if (a === '-i' || a === '--regexp-ignore-case') sinMayus = true;
    else if (a === '--oneline') corto = true;
    else if (a === '--all') todas = true;
    else if (a === '--graph') grafo = true;
    else if (a === '-n') limite = Number(args[++i]);
    else if (/^-\d+$/.test(a)) limite = Number(a.slice(1));
    else if (a.startsWith('-')) return falla(repo, `git log ${a}: opción aún no simulada en este visualizador`);
    else refs.push(a);
  }
  const inicios: string[] = [];
  if (todas) inicios.push(...Object.values(repo.ramas), ...Object.values(repo.seguimiento ?? {}));
  for (const r of refs) {
    const id = resolverCommit(repo, r);
    if (!id) return falla(repo, `fatal: argumento ambiguo '${r}': revisión desconocida o ruta fuera del árbol de trabajo.`);
    inicios.push(id);
  }
  if (!inicios.length) {
    const h = commitDeHead(repo);
    if (!h) return falla(repo, `fatal: tu rama actual '${repo.head.tipo === 'rama' ? repo.head.rama : 'HEAD'}' no tiene ningún commit todavía`);
    inicios.push(h);
  } else if (todas && commitDeHead(repo)) inicios.push(commitDeHead(repo)!);
  const vistos = new Set<string>();
  for (const i of inicios) for (const id of ancestros(repo, i)) vistos.add(id);
  const contiene = (texto: string, aguja: string) => (sinMayus ? texto.toLowerCase().includes(aguja.toLowerCase()) : texto.includes(aguja));
  const veces = (arbol: Archivos, aguja: string) => Object.values(arbol).reduce((n, t) => n + t.split(aguja).length - 1, 0);
  const lista = [...vistos].map((id) => repo.commits[id]).sort((a, b) => b.orden - a.orden).filter((c) => {
    const padre = c.padres[0] ? repo.commits[c.padres[0]].arbol : {};
    if (buscaMensaje !== null && !contiene(c.mensaje, buscaMensaje)) return false;
    if (autor !== null && !contiene(c.autor ?? AUTOR.nombre, autor)) return false;
    // -S (pico): commits que cambian cuántas veces aparece el texto
    if (buscaTexto !== null && veces(padre, buscaTexto) === veces(c.arbol, buscaTexto)) return false;
    if (rutas.length && !Object.keys(diferencias(padre, c.arbol)).some((n) => rutas.some((r) => n === r || n.startsWith(r.replace(/\/?$/, '/'))))) return false;
    return true;
  }).slice(0, limite);
  const filtrado = buscaMensaje !== null || buscaTexto !== null || autor !== null || rutas.length > 0;
  const lineal = filtrado || (lista.every((c) => c.padres.length <= 1) && new Set(lista.map((c) => c.padres[0])).size === lista.length);
  if (grafo && !lineal) return falla(repo, 'git log --graph: este visualizador solo lo dibuja en historias sin bifurcaciones');
  const pre = grafo ? '* ' : '';
  if (corto) return ok(repo, lista.map((c) => `${pre}${c.id}${decoracion(repo, c.id)} ${c.mensaje}`).join('\n'));
  return ok(repo, lista.map((c) => cabeceraLarga(repo, c)).join('\n\n'));
}

function show(repo: Repo, args: string[]): Resultado {
  const ref = args.find((a) => !a.startsWith('-')) ?? 'HEAD';
  // git show <commit>:<archivo> muestra ese archivo tal como estaba en ese commit
  const dos = /^(.+):(.+)$/.exec(ref);
  if (dos) {
    const id = resolverCommit(repo, dos[1]);
    if (!id) return falla(repo, `fatal: argumento ambiguo '${dos[1]}': revisión desconocida`);
    const arbol = repo.commits[id].arbol;
    if (!(dos[2] in arbol)) return falla(repo, `fatal: la ruta '${dos[2]}' no existe en '${dos[1]}'`);
    return ok(repo, arbol[dos[2]]);
  }
  const id = resolverCommit(repo, ref);
  if (!id) return falla(repo, `fatal: argumento ambiguo '${ref}': revisión desconocida o ruta fuera del árbol de trabajo.`);
  const c = repo.commits[id];
  const padre = c.padres[0] ? repo.commits[c.padres[0]].arbol : {};
  const cambios = c.padres.length > 1 ? '' : diffArboles(padre, c.arbol);
  return ok(repo, cabeceraLarga(repo, c) + (cambios ? `\n\n${cambios}` : ''));
}
