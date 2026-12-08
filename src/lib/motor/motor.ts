// Motor de git simulado: un modelo pequeño y determinista de un repositorio.
// No toca el DOM ni el disco: recibe un estado y una línea de comando y devuelve el estado
// siguiente y la salida de la terminal. Lo usan el visualizador, los ejercicios y sus pruebas.
// Solo implementa los comandos que el temario necesita; los demás responden con un aviso.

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
}

export type Head = { tipo: 'rama'; rama: string } | { tipo: 'suelto'; commit: string };

export interface Repo {
  commits: Record<string, Commit>;
  /** Rama → id del commit al que apunta */
  ramas: Record<string, string>;
  /** Ramas en orden de creación (main primero): decide carriles y colores */
  ordenRamas: string[];
  head: Head;
  /** Área de preparación (staging): la foto del próximo commit */
  indice: Archivos;
  /** Directorio de trabajo */
  trabajo: Archivos;
  /** Contador para el orden y los hashes */
  contador: number;
}

export interface Resultado {
  repo: Repo;
  salida: string;
  error: boolean;
}

export const RAMA_INICIAL = 'main';

export function repoVacio(): Repo {
  return { commits: {}, ramas: {}, ordenRamas: [], head: { tipo: 'rama', rama: RAMA_INICIAL }, indice: {}, trabajo: {}, contador: 0 };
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

// ---------- estado de los archivos ----------

export type EstadoTrabajo = 'sin-seguimiento' | 'modificado' | 'eliminado' | 'igual';
export type EstadoIndice = 'nuevo' | 'modificado' | 'eliminado';

/** Cómo está cada archivo del directorio de trabajo respecto al índice */
export function estadoTrabajo(repo: Repo): Record<string, EstadoTrabajo> {
  const r: Record<string, EstadoTrabajo> = {};
  const nombres = new Set([...Object.keys(repo.trabajo), ...Object.keys(repo.indice)]);
  for (const n of [...nombres].sort()) {
    if (!(n in repo.indice)) r[n] = 'sin-seguimiento';
    else if (!(n in repo.trabajo)) r[n] = 'eliminado';
    else r[n] = repo.trabajo[n] === repo.indice[n] ? 'igual' : 'modificado';
  }
  return r;
}

/** Cambios preparados: lo que el próximo commit cambiaría respecto a HEAD */
export function cambiosPreparados(repo: Repo): Record<string, EstadoIndice> {
  const r: Record<string, EstadoIndice> = {};
  const base = arbolDeHead(repo);
  const nombres = new Set([...Object.keys(base), ...Object.keys(repo.indice)]);
  for (const n of [...nombres].sort()) {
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

// ---------- hashes ----------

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

/** Busca un commit por hash completo o por prefijo (mínimo 4 caracteres) */
export function resolverCommit(repo: Repo, ref: string): string | null {
  if (ref === 'HEAD') return commitDeHead(repo);
  if (ref in repo.ramas) return repo.ramas[ref];
  if (ref.length >= 4) {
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
export function ejecutar(original: Repo, linea: string): Resultado {
  const repo = clonar(original);
  const p = separar(linea);
  if (p.length === 0) return ok(repo);

  // Comandos de shell que el temario usa para editar archivos
  if (p[0] === 'echo') return echo(repo, p.slice(1));
  if (p[0] === 'rm') return borrarArchivo(repo, p.slice(1));
  if (p[0] !== 'git') return falla(repo, `${p[0]}: este visualizador solo simula git y echo`);

  const [sub, ...args] = p.slice(1);
  switch (sub) {
    case 'init': return ok(repoVacio(), 'Inicializado repositorio Git vacío en .git/');
    case 'add': return add(repo, args);
    case 'commit': return commit(repo, args);
    case 'branch': return branch(repo, args);
    case 'switch': return cambiar(repo, args);
    case 'status': return ok(repo, status(repo));
    case 'log': return ok(repo, log(repo));
    default: return falla(repo, `git ${sub ?? ''}: comando aún no simulado en este visualizador`);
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

// ---------- shell ----------

function echo(repo: Repo, args: string[]): Resultado {
  const i = args.findIndex((a) => a === '>' || a === '>>');
  if (i < 0) return ok(repo, args.join(' '));
  const texto = args.slice(0, i).join(' ');
  const archivo = args[i + 1];
  if (!archivo) return falla(repo, 'bash: error sintáctico cerca del elemento inesperado «newline»');
  if (args[i] === '>>' && archivo in repo.trabajo) repo.trabajo[archivo] += `\n${texto}`;
  else repo.trabajo[archivo] = texto;
  return ok(repo);
}

function borrarArchivo(repo: Repo, args: string[]): Resultado {
  for (const a of args) {
    if (!(a in repo.trabajo)) return falla(repo, `rm: no se puede borrar '${a}': No existe el archivo o el directorio`);
    delete repo.trabajo[a];
  }
  return ok(repo);
}

// ---------- git add ----------

function add(repo: Repo, args: string[]): Resultado {
  if (args.length === 0) return falla(repo, 'Nada especificado, nada agregado.');
  const todos = args.some((a) => a === '.' || a === '-A' || a === '--all');
  const nombres = todos
    ? [...new Set([...Object.keys(repo.trabajo), ...Object.keys(repo.indice)])]
    : args;
  for (const n of nombres) {
    if (n in repo.trabajo) repo.indice[n] = repo.trabajo[n];
    else if (n in repo.indice) delete repo.indice[n];
    else return falla(repo, `fatal: ruta especificada '${n}' no concordó con ningún archivo`);
  }
  return ok(repo);
}

// ---------- git commit ----------

function commit(repo: Repo, args: string[]): Resultado {
  let mensaje: string | null = null;
  let todo = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-m' || a === '--message') mensaje = args[++i] ?? null;
    else if (a === '-a' || a === '--all') todo = true;
    else if (a === '-am') { todo = true; mensaje = args[++i] ?? null; }
  }
  if (mensaje === null) return falla(repo, 'Este visualizador necesita el mensaje con -m "…"');
  if (todo) {
    for (const n of Object.keys(repo.indice)) {
      if (n in repo.trabajo) repo.indice[n] = repo.trabajo[n];
      else delete repo.indice[n];
    }
  }
  const padre = commitDeHead(repo);
  if (padre && iguales(repo.indice, repo.commits[padre].arbol)) {
    return falla(repo, `${encabezadoRama(repo)}\nnada para hacer commit, el árbol de trabajo está limpio`);
  }
  if (!padre && Object.keys(repo.indice).length === 0) {
    return falla(repo, `${encabezadoRama(repo)}\n\nNo hay commits todavía\n\nno hay nada agregado para confirmar (crea/copia archivos y usa "git add" para hacerles seguimiento)`);
  }
  repo.contador++;
  const padres = padre ? [padre] : [];
  const id = hash(`${repo.contador}|${mensaje}|${padres.join(',')}|${JSON.stringify(repo.indice)}`);
  repo.commits[id] = { id, padres, mensaje, arbol: { ...repo.indice }, orden: repo.contador };
  let donde: string;
  if (repo.head.tipo === 'rama') {
    const rama = repo.head.rama;
    if (!(rama in repo.ramas)) repo.ordenRamas.push(rama);
    repo.ramas[rama] = id;
    donde = padre ? rama : `${rama} (commit-raíz)`;
  } else {
    repo.head = { tipo: 'suelto', commit: id };
    donde = 'HEAD desacoplado';
  }
  return ok(repo, `[${donde} ${id}] ${mensaje}`);
}

// ---------- git branch ----------

const nombreValido = (n: string) => /^(?!-)(?!.*\.\.)[A-Za-z0-9._\/-]+$/.test(n) && !n.endsWith('/') && !n.endsWith('.lock');

function branch(repo: Repo, args: string[]): Resultado {
  if (args.length === 0) {
    const actual = repo.head.tipo === 'rama' ? repo.head.rama : null;
    const lineas = repo.ordenRamas.map((r) => (r === actual ? `* ${r}` : `  ${r}`));
    if (repo.head.tipo === 'suelto') lineas.unshift(`* (HEAD desacoplada en ${repo.head.commit})`);
    return ok(repo, lineas.join('\n'));
  }
  const [nombre, desde] = args;
  if (nombre.startsWith('-')) return falla(repo, `git branch ${nombre}: opción aún no simulada en este visualizador`);
  return crearRama(repo, nombre, desde);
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
  repo.ordenRamas.push(nombre);
  return ok(repo);
}

// ---------- git switch ----------

function cambiar(repo: Repo, args: string[]): Resultado {
  if (args[0] === '-c' || args[0] === '--create') {
    const nombre = args[1];
    if (!nombre) return falla(repo, "error: la opción 'create' requiere un valor");
    const sinCommits = commitDeHead(repo) === null;
    if (sinCommits) {
      // En una rama sin commits, switch -c solo renombra la rama por nacer
      repo.head = { tipo: 'rama', rama: nombre };
      return ok(repo, `Cambiado a nueva rama '${nombre}'`);
    }
    const r = crearRama(repo, nombre, args[2]);
    if (r.error) return r;
    const m = moverHead(repo, { tipo: 'rama', rama: nombre });
    return m.error ? m : ok(m.repo, `Cambiado a nueva rama '${nombre}'`);
  }
  if (args[0] === '-' ) return falla(repo, 'git switch -: aún no simulado en este visualizador');
  const nombre = args[0];
  if (!nombre) return falla(repo, 'fatal: falta el nombre de la rama; prueba con -c');
  if (repo.head.tipo === 'rama' && repo.head.rama === nombre) return ok(repo, `Ya en '${nombre}'`);
  if (!(nombre in repo.ramas)) return falla(repo, `fatal: referencia no válida: ${nombre}`);
  const m = moverHead(repo, { tipo: 'rama', rama: nombre });
  return m.error ? m : ok(m.repo, `Cambiado a rama '${nombre}'`);
}

/**
 * Mueve HEAD y actualiza índice y directorio de trabajo, como git: los cambios sin confirmar
 * viajan contigo, salvo que el archivo también cambie entre los dos commits (entonces se niega).
 */
function moverHead(repo: Repo, destino: Head): Resultado {
  const antes = arbolDeHead(repo);
  const idDestino = destino.tipo === 'rama' ? repo.ramas[destino.rama] : destino.commit;
  const despues = idDestino ? repo.commits[idDestino].arbol : {};
  const nombres = new Set([...Object.keys(antes), ...Object.keys(despues), ...Object.keys(repo.indice), ...Object.keys(repo.trabajo)]);
  const bloqueados: string[] = [];
  for (const n of nombres) {
    const cambiaEntreCommits = antes[n] !== despues[n];
    const tocadoEnIndice = repo.indice[n] !== antes[n];
    const tocadoEnTrabajo = repo.trabajo[n] !== (n in repo.indice ? repo.indice[n] : antes[n]);
    const sinSeguimiento = !(n in repo.indice) && !(n in antes) && n in repo.trabajo;
    if (cambiaEntreCommits && (tocadoEnIndice || tocadoEnTrabajo)) {
      // Un archivo sin seguimiento solo estorba si el destino trae uno con el mismo nombre
      if (sinSeguimiento && !(n in despues)) continue;
      bloqueados.push(n);
    }
  }
  if (bloqueados.length) {
    return falla(repo, `error: Los cambios locales de los siguientes archivos serían sobrescritos al cambiar de rama:\n${bloqueados.map((b) => `\t${b}`).join('\n')}\nPor favor confirma tus cambios o guárdalos en un stash antes de cambiar de rama.\nAbortando`);
  }
  for (const n of nombres) {
    if (antes[n] === despues[n]) continue; // mismo contenido en ambos commits: lo local se queda tal cual
    if (n in despues) { repo.indice[n] = despues[n]; repo.trabajo[n] = despues[n]; }
    else { delete repo.indice[n]; delete repo.trabajo[n]; }
  }
  repo.head = destino;
  return ok(repo);
}

// ---------- salidas informativas ----------

function encabezadoRama(repo: Repo): string {
  return repo.head.tipo === 'rama' ? `En la rama ${repo.head.rama}` : `HEAD desacoplada en ${repo.head.commit}`;
}

function status(repo: Repo): string {
  const l = [encabezadoRama(repo)];
  if (!commitDeHead(repo)) l.push('', 'No hay commits todavía');
  const prep = Object.entries(cambiosPreparados(repo));
  const trab = Object.entries(estadoTrabajo(repo));
  const mod = trab.filter(([, e]) => e === 'modificado' || e === 'eliminado');
  const nuevos = trab.filter(([, e]) => e === 'sin-seguimiento');
  const nombre: Record<string, string> = { nuevo: 'nuevos archivos', modificado: 'modificados', eliminado: 'borrados' };
  if (prep.length) l.push('', 'Cambios a ser confirmados:', ...prep.map(([n, e]) => `\t${(nombre[e] + ':').padEnd(17)}${n}`));
  if (mod.length) l.push('', 'Cambios no rastreados para el commit:', ...mod.map(([n, e]) => `\t${(nombre[e] + ':').padEnd(17)}${n}`));
  if (nuevos.length) l.push('', 'Archivos sin seguimiento:', ...nuevos.map(([n]) => `\t${n}`));
  if (!prep.length && !mod.length && !nuevos.length) l.push('nada para hacer commit, el árbol de trabajo está limpio');
  return l.join('\n');
}

/** Equivale a git log --oneline desde HEAD (solo primeros padres y fusiones, en orden de creación) */
function log(repo: Repo): string {
  const inicio = commitDeHead(repo);
  if (!inicio) return `fatal: tu rama actual '${repo.head.tipo === 'rama' ? repo.head.rama : 'HEAD'}' no tiene ningún commit todavía`;
  const vistos = new Set<string>();
  const pila = [inicio];
  while (pila.length) {
    const id = pila.pop()!;
    if (vistos.has(id)) continue;
    vistos.add(id);
    pila.push(...repo.commits[id].padres);
  }
  const etiquetas = (id: string) => {
    const r = repo.ordenRamas.filter((n) => repo.ramas[n] === id);
    const partes = r.map((n) => (repo.head.tipo === 'rama' && repo.head.rama === n ? `HEAD -> ${n}` : n));
    if (repo.head.tipo === 'suelto' && repo.head.commit === id) partes.unshift('HEAD');
    return partes.length ? ` (${partes.join(', ')})` : '';
  };
  return [...vistos]
    .map((id) => repo.commits[id])
    .sort((a, b) => b.orden - a.orden)
    .map((c) => `${c.id}${etiquetas(c.id)} ${c.mensaje}`)
    .join('\n');
}
