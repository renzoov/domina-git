// Temario v2 (docs/temario.html). Cada bloque es una línea de metro; cada sección, una estación.
// Las lecciones con `slug` tienen o tendrán página en /<bloque>/<seccion>/<slug>.

export interface Leccion { slug: string; titulo: string }
export interface Seccion { n: number; slug: string; titulo: string; opcional?: boolean; lecciones: Leccion[] }
export interface Bloque {
  slug: 'git' | 'github' | 'actions'; titulo: string; color: string; disponible: boolean;
  /** Qué recorre la línea, para la portada de su temario: «de … a …» */
  recorrido: string;
  secciones: Seccion[];
}

export const BLOQUES: Bloque[] = [
  {
    slug: 'git', titulo: 'Git', color: '#F5A524', disponible: true,
    recorrido: 'de tu primera terminal a cómo funciona Git por dentro', secciones: [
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
    slug: 'github', titulo: 'GitHub', color: '#5B9DFF', disponible: true,
    recorrido: 'de tu primer push a colaborar en proyectos ajenos', secciones: [
      { n: 8, slug: 'remotos', titulo: 'Remotos con GitHub', lecciones: [
        { slug: 'cuenta-y-primer-repositorio', titulo: 'Cuenta y primer repositorio en GitHub' },
        { slug: 'autenticacion', titulo: 'Autenticación: gh, Credential Manager o SSH' },
        { slug: 'clone-remote-y-push', titulo: 'clone, remote y push -u' },
        { slug: 'fetch-y-pull', titulo: 'fetch y pull' },
        { slug: 'ramas-de-seguimiento', titulo: 'Ramas de seguimiento: origin/main' },
        { slug: 'push-rechazado', titulo: 'Push rechazado y cómo resolverlo' },
        { slug: 'prune', titulo: 'Limpiar ramas remotas: prune' },
      ] },
      { n: 9, slug: 'pestanas', titulo: 'Tu repo pestaña a pestaña', lecciones: [
        { slug: 'recorrido', titulo: 'Recorrido por las pestañas' },
        { slug: 'code', titulo: 'Code: navegar, README, historial y blame' },
        { slug: 'editar-en-la-web', titulo: 'Editar archivos desde la web' },
        { slug: 'settings', titulo: 'Settings esencial' },
        { slug: 'wiki-y-discussions', titulo: 'Wiki y Discussions' },
        { slug: 'insights', titulo: 'Insights' },
      ] },
      { n: 10, slug: 'issues', titulo: 'Issues', lecciones: [
        { slug: 'que-es-un-issue', titulo: 'Qué es un issue y cómo escribir uno bueno' },
        { slug: 'etiquetas-asignados-hitos', titulo: 'Etiquetas, asignados e hitos' },
        { slug: 'plantillas', titulo: 'Plantillas y formularios de issue' },
        { slug: 'sub-issues-y-tipos', titulo: 'Sub-issues y tipos de issue' },
        { slug: 'cerrar-y-reabrir', titulo: 'Editar, cerrar, reabrir y transferir' },
        { slug: 'resolver-un-issue', titulo: 'Resolver un issue: rama y «Closes #12»' },
        { slug: 'triage', titulo: 'Del reporte a la solución' },
      ] },
      { n: 11, slug: 'pull-requests', titulo: 'Pull requests', lecciones: [
        { slug: 'github-flow', titulo: 'GitHub Flow' },
        { slug: 'abrir-un-pr', titulo: 'Abrir un buen PR' },
        { slug: 'revisar-codigo', titulo: 'Revisar código' },
        { slug: 'fusionar-en-github', titulo: 'Merge, squash o rebase en GitHub' },
        { slug: 'proteger-ramas', titulo: 'Proteger ramas con rulesets' },
        { slug: 'conflictos-en-un-pr', titulo: 'Conflictos dentro de un PR' },
        { slug: 'pr-apilados', titulo: 'PR apilados' },
      ] },
      { n: 12, slug: 'colaborar', titulo: 'Colaborar en repos ajenos', lecciones: [
        { slug: 'dos-caminos', titulo: 'Colaborador invitado o fork' },
        { slug: 'repo-de-un-amigo', titulo: 'En el repo de un amigo' },
        { slug: 'codigo-abierto', titulo: 'En código abierto: antes de empezar' },
        { slug: 'fork-y-upstream', titulo: 'Fork, clone y el remoto upstream' },
        { slug: 'primer-pr-ajeno', titulo: 'Tu primer PR a un proyecto ajeno' },
        { slug: 'responder-revision', titulo: 'Responder a la revisión' },
        { slug: 'mantener-al-dia', titulo: 'Mantener tu fork y tu PR al día' },
        { slug: 'cortesia', titulo: 'Normas de cortesía' },
        { slug: 'recibir-pr', titulo: 'Del otro lado: recibir PR' },
      ] },
      { n: 13, slug: 'organizar', titulo: 'Organizar el trabajo', lecciones: [
        { slug: 'projects', titulo: 'Projects: tablero, tabla y roadmap' },
        { slug: 'projects-a-fondo', titulo: 'Campos, vistas y automatizaciones' },
        { slug: 'milestones', titulo: 'Milestones' },
        { slug: 'releases', titulo: 'Releases y changelog' },
      ] },
      { n: 14, slug: 'seguridad', titulo: 'Seguridad y calidad', lecciones: [
        { slug: 'la-pestana', titulo: 'La pestaña «Security and quality»' },
        { slug: 'dependabot', titulo: 'Dependabot' },
        { slug: 'secret-scanning', titulo: 'Secret scanning y push protection' },
        { slug: 'code-scanning', titulo: 'Code scanning' },
        { slug: 'security-md', titulo: 'SECURITY.md y reportes privados' },
      ] },
      { n: 15, slug: 'a-fondo', titulo: 'GitHub a fondo', lecciones: [
        { slug: 'github-cli', titulo: 'GitHub CLI (gh)' },
        { slug: 'github-pages', titulo: 'GitHub Pages' },
        { slug: 'agents', titulo: 'Agents: delegar tareas a la IA' },
        { slug: 'estrategias-de-ramas', titulo: 'Estrategias de ramas' },
      ] },
    ],
  },
  {
    slug: 'actions', titulo: 'Actions', color: '#45C08A', disponible: true,
    recorrido: 'de tu primer workflow a publicar tu proyecto solo', secciones: [
      { n: 16, slug: 'fundamentos', titulo: 'Fundamentos de Actions', lecciones: [
        { slug: 'que-es-ci-cd', titulo: 'Qué son CI/CD y GitHub Actions' },
        { slug: 'anatomia', titulo: 'Anatomía de un workflow' },
        { slug: 'tu-primer-workflow', titulo: 'Tu primer workflow' },
        { slug: 'marketplace', titulo: 'Acciones del Marketplace (fijadas por SHA)' },
        { slug: 'logs', titulo: 'Leer logs y depurar' },
      ] },
      { n: 17, slug: 'disparadores', titulo: 'Disparadores y control', lecciones: [
        { slug: 'eventos', titulo: 'Eventos: push, pull_request, schedule y workflow_dispatch' },
        { slug: 'filtros', titulo: 'Filtros por rama y por ruta' },
        { slug: 'condiciones', titulo: 'Condiciones con if' },
        { slug: 'matrices', titulo: 'Matrices' },
        { slug: 'concurrencia', titulo: 'Concurrencia' },
      ] },
      { n: 18, slug: 'datos-y-secretos', titulo: 'Datos y secretos', lecciones: [
        { slug: 'contextos', titulo: 'Contextos y variables' },
        { slug: 'secrets', titulo: 'Secrets y variables de configuración' },
        { slug: 'permisos', titulo: 'Permisos y GITHUB_TOKEN' },
        { slug: 'artefactos', titulo: 'Artefactos y caché' },
        { slug: 'salidas', titulo: 'Salidas entre pasos y jobs' },
      ] },
      { n: 19, slug: 'integracion-continua', titulo: 'Integración continua', lecciones: [
        { slug: 'tests-y-linters', titulo: 'Tests y linters en cada PR' },
        { slug: 'checks-obligatorios', titulo: 'Checks obligatorios con rulesets' },
        { slug: 'insignias', titulo: 'Insignias de estado' },
        { slug: 'ci-del-recetario', titulo: 'Proyecto: el CI de tu recetario' },
      ] },
      { n: 20, slug: 'despliegue-continuo', titulo: 'Despliegue continuo', lecciones: [
        { slug: 'github-pages', titulo: 'Desplegar a GitHub Pages' },
        { slug: 'cloudflare-pages', titulo: 'Desplegar a Cloudflare Pages' },
        { slug: 'environments', titulo: 'Environments y aprobaciones' },
        { slug: 'releases-automaticas', titulo: 'Releases automáticas' },
        { slug: 'publicar-el-recetario', titulo: 'Proyecto: el recetario se publica solo' },
      ] },
      { n: 21, slug: 'mas-alla', titulo: 'Más allá', opcional: true, lecciones: [
        { slug: 'acciones-propias', titulo: 'Acciones propias (composite)' },
        { slug: 'workflows-reutilizables', titulo: 'Workflows reutilizables' },
        { slug: 'seguridad', titulo: 'Seguridad: OIDC y pull_request_target' },
        { slug: 'runners-y-costos', titulo: 'Runners: alojados, propios y cuánto cuestan' },
      ] },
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
