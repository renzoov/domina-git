// Temario v2 (docs/temario.html). Cada bloque es una línea de metro; cada sección, una estación.
// Las lecciones con `slug` tienen o tendrán página en /<bloque>/<seccion>/<slug>.

export interface Leccion { slug: string; titulo: string }
export interface Seccion { n: number; slug: string; titulo: string; opcional?: boolean; lecciones: Leccion[] }
export interface Bloque { slug: 'git' | 'github' | 'actions'; titulo: string; color: string; disponible: boolean; secciones: Seccion[] }

export const BLOQUES: Bloque[] = [
  {
    slug: 'git', titulo: 'Git', color: '#F5A524', disponible: true, secciones: [
      { n: 0, slug: 'terminal-minima', titulo: 'Terminal mínima', opcional: true, lecciones: [
        { slug: 'que-es-una-terminal', titulo: 'Qué es una terminal y por qué usarla' },
        { slug: 'moverse', titulo: 'Moverse: pwd, ls y cd' },
        { slug: 'archivos-y-carpetas', titulo: 'Crear, mover y borrar' },
        { slug: 'abrir-el-editor', titulo: 'Abrir tu editor desde la terminal' },
      ] },
      { n: 1, slug: 'primeros-commits', titulo: 'Primeros commits', lecciones: [
        { slug: 'control-de-versiones', titulo: 'Qué es el control de versiones' },
        { slug: 'instalar-y-configurar', titulo: 'Instalar y configurar Git' },
        { slug: 'tu-primer-repositorio', titulo: 'Tu primer repositorio' },
        { slug: 'las-tres-areas', titulo: 'Las tres áreas' },
        { slug: 'tu-primer-commit', titulo: 'Tu primer commit' },
        { slug: 'que-es-un-commit', titulo: 'Qué es de verdad un commit' },
        { slug: 'buenos-mensajes', titulo: 'Buenos mensajes de commit' },
        { slug: 'gitignore', titulo: 'Ignorar archivos: .gitignore' },
      ] },
      { n: 2, slug: 'ver-la-historia', titulo: 'Ver la historia', lecciones: [
        { slug: 'git-log', titulo: 'git log y sus formatos' },
        { slug: 'git-show', titulo: 'git show: abrir un commit' },
        { slug: 'git-diff', titulo: 'git diff: ver diferencias' },
        { slug: 'nombrar-commits', titulo: 'Nombrar commits: HEAD~1 y compañía' },
      ] },
      { n: 3, slug: 'deshacer', titulo: 'Deshacer sin miedo', lecciones: [
        { slug: 'descartar-cambios', titulo: 'Descartar cambios: git restore' },
        { slug: 'sacar-del-staging', titulo: 'Sacar del staging' },
        { slug: 'corregir-el-ultimo-commit', titulo: 'Corregir el último commit' },
        { slug: 'borrar-y-renombrar', titulo: 'Borrar y renombrar archivos' },
        { slug: 'revert', titulo: 'Deshacer publicando: git revert' },
        { slug: 'reset', titulo: 'Deshacer reescribiendo: git reset' },
        { slug: 'reflog', titulo: 'reflog: la red de seguridad' },
      ] },
      { n: 4, slug: 'ramas', titulo: 'Ramas', lecciones: [
        { slug: 'que-es-una-rama', titulo: 'Qué es una rama' },
        { slug: 'crear-y-cambiar', titulo: 'Crear y cambiar de rama' },
        { slug: 'head-desacoplado', titulo: 'HEAD desacoplado' },
        { slug: 'fast-forward', titulo: 'Fusionar: fast-forward' },
        { slug: 'commit-de-fusion', titulo: 'Fusionar: commit de fusión' },
        { slug: 'conflictos', titulo: 'Conflictos de fusión' },
        { slug: 'borrar-y-renombrar-ramas', titulo: 'Borrar y renombrar ramas' },
      ] },
      { n: 5, slug: 'reescribir-la-historia', titulo: 'Reescribir la historia', lecciones: [
        { slug: 'rebase', titulo: 'Rebase' },
        { slug: 'merge-o-rebase', titulo: 'Merge o rebase' },
        { slug: 'rebase-interactivo', titulo: 'Rebase interactivo' },
        { slug: 'cherry-pick', titulo: 'cherry-pick' },
        { slug: 'regla-de-oro', titulo: 'La regla de oro' },
      ] },
      { n: 6, slug: 'herramientas', titulo: 'Herramientas del día a día', lecciones: [
        { slug: 'stash', titulo: 'stash' },
        { slug: 'etiquetas', titulo: 'Etiquetas' },
        { slug: 'alias', titulo: 'Alias' },
        { slug: 'blame', titulo: 'git blame' },
        { slug: 'buscar', titulo: 'Buscar en el código y la historia' },
        { slug: 'bisect', titulo: 'git bisect' },
        { slug: 'hooks', titulo: 'Hooks locales' },
        { slug: 'configuracion-util', titulo: 'Configuración útil' },
      ] },
      { n: 7, slug: 'por-dentro', titulo: 'Por dentro de Git', opcional: true, lecciones: [
        { slug: 'objetos', titulo: 'Objetos: blob, tree y commit' },
        { slug: 'referencias', titulo: 'Referencias por dentro' },
        { slug: 'submodulos-y-worktrees', titulo: 'Submódulos y worktrees' },
      ] },
    ],
  },
  {
    slug: 'github', titulo: 'GitHub', color: '#5B9DFF', disponible: false, secciones: [
      { n: 8, slug: 'remotos', titulo: 'Remotos con GitHub', lecciones: [] },
      { n: 9, slug: 'pestanas', titulo: 'Tu repo pestaña a pestaña', lecciones: [] },
      { n: 10, slug: 'issues', titulo: 'Issues', lecciones: [] },
      { n: 11, slug: 'pull-requests', titulo: 'Pull requests', lecciones: [] },
      { n: 12, slug: 'colaborar', titulo: 'Colaborar en repos ajenos', lecciones: [] },
      { n: 13, slug: 'organizar', titulo: 'Organizar el trabajo', lecciones: [] },
      { n: 14, slug: 'seguridad', titulo: 'Seguridad y calidad', lecciones: [] },
      { n: 15, slug: 'a-fondo', titulo: 'GitHub a fondo', lecciones: [] },
    ],
  },
  {
    slug: 'actions', titulo: 'Actions', color: '#45C08A', disponible: false, secciones: [
      { n: 16, slug: 'fundamentos', titulo: 'Fundamentos de Actions', lecciones: [] },
      { n: 17, slug: 'disparadores', titulo: 'Disparadores y control', lecciones: [] },
      { n: 18, slug: 'datos-y-secretos', titulo: 'Datos y secretos', lecciones: [] },
      { n: 19, slug: 'integracion-continua', titulo: 'Integración continua', lecciones: [] },
      { n: 20, slug: 'despliegue-continuo', titulo: 'Despliegue continuo', lecciones: [] },
      { n: 21, slug: 'mas-alla', titulo: 'Más allá', opcional: true, lecciones: [] },
    ],
  },
];

export const bloque = (slug: string) => BLOQUES.find((b) => b.slug === slug);
export const seccion = (b: string, s: string) => bloque(b)?.secciones.find((x) => x.slug === s);
export const ruta = (b: string, s: string, l: string) => `/${b}/${s}/${l}`;

// ── Fin de línea ──
// Cada sección puede cerrar con un reto en /<bloque>/<seccion>/fin-de-linea. No es una lección del
// temario: va después de la última y solo aparece si existe su archivo (una lección con reto: true).
export const SLUG_RETO = 'fin-de-linea';
export const TITULO_RETO = 'Fin de línea';

export interface Parada { slug: string; titulo: string; seccion: Seccion; ruta: string; reto: boolean }

/** Todas las paradas de la línea en orden: las lecciones de cada sección y, si existe, su reto al final */
export function paradas(b: Bloque, retos: Set<string>): Parada[] {
  return b.secciones.flatMap((sec) => [
    ...sec.lecciones.map((l) => ({ ...l, seccion: sec, ruta: ruta(b.slug, sec.slug, l.slug), reto: false })),
    ...(retos.has(ruta(b.slug, sec.slug, SLUG_RETO))
      ? [{ slug: SLUG_RETO, titulo: `${TITULO_RETO}: ${sec.titulo}`, seccion: sec, ruta: ruta(b.slug, sec.slug, SLUG_RETO), reto: true }]
      : []),
  ]);
}
