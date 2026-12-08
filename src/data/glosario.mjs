// Glosario de domina-git: términos, su definición corta y dónde se explican.
//
//   termino  → como se dice en el curso
//   en       → el nombre en inglés, si es distinto (el que verás en la documentación y en los errores)
//   alias    → otras formas de decirlo: el filtro de la página las encuentra y las lecciones las enlazan
//   def      → definición corta en HTML simple (<code>, <b>, <i>)
//   ver      → lecciones donde se explica: 'seccion/tema' (del bloque Git)
//   rel      → otros términos relacionados (su id)
//
// Es .mjs (no .ts) porque también lo carga astro.config.mjs, para enlazar los términos en las lecciones.
// La página /glosario comprueba al compilar que cada lección y cada término relacionado existan.

/**
 * @typedef {object} Termino
 * @property {string} termino
 * @property {string} [en]
 * @property {string[]} [alias]
 * @property {string} def
 * @property {string[]} ver
 * @property {string[]} [rel]
 */

/** @type {Termino[]} */
export const glosario = [
  { termino: 'Alias', def: 'Un nombre corto que creas para un comando de Git, con sus opciones. Con <code>git config --global alias.st "status -s"</code>, <code>git st</code> equivale a <code>git status -s</code>.', ver: ['herramientas/alias'], rel: ['configuracion'] },
  { termino: 'Amend', alias: ['--amend', 'enmendar'], def: 'Rehacer el último commit con <code>git commit --amend</code>: cambia su mensaje o le suma lo que preparaste. Crea un commit nuevo que reemplaza al anterior, así que solo conviene si aún no lo compartiste.', ver: ['deshacer/corregir-el-ultimo-commit'], rel: ['commit', 'regla-de-oro'] },
  { termino: 'Ancestro', en: 'ancestor', def: 'Un commit es ancestro de otro si se llega a él siguiendo los padres hacia atrás. Una rama «contiene» todos los ancestros de su último commit.', ver: ['ver-la-historia/nombrar-commits', 'ramas/fast-forward'], rel: ['padre', 'historia'] },
  { termino: 'Antídoto', def: 'En este curso, el comando que deshace lo que hizo otro. Aparece en la ficha «Comandos de esta lección» y en la página Comandos.', ver: ['deshacer/reflog'] },
  { termino: 'Área de preparación', en: 'staging area', alias: ['staging', 'índice', 'index'], def: 'La foto del próximo commit. Con <code>git add</code> pones ahí los cambios que quieres confirmar; <code>git commit</code> guarda exactamente lo que hay en ella. Por dentro es el archivo <code>.git/index</code>.', ver: ['primeros-commits/las-tres-areas', 'deshacer/sacar-del-staging'], rel: ['directorio-de-trabajo', 'repositorio', 'commit'] },
  { termino: 'Archivo sin seguimiento', en: 'untracked file', alias: ['sin seguimiento', 'untracked'], def: 'Un archivo que está en tu carpeta pero que Git todavía no conoce: nunca hiciste <code>git add</code> de él. No entra en los commits hasta que lo prepares.', ver: ['primeros-commits/las-tres-areas'], rel: ['area-de-preparacion', 'gitignore'] },
  { termino: 'Base de fusión', en: 'merge base', def: 'El último commit que dos ramas tienen en común. Git compara cada rama con él para decidir qué cambió en cada lado al fusionar.', ver: ['ramas/commit-de-fusion'], rel: ['fusion', 'ancestro'] },
  { termino: 'Bisect', alias: ['git bisect', 'bisección'], def: 'Búsqueda binaria en la historia: marcas un commit bueno y uno malo, y Git te lleva al del medio una y otra vez hasta encontrar el primero que introdujo un error.', ver: ['herramientas/bisect'], rel: ['commit', 'head-desacoplado'] },
  { termino: 'Blame', alias: ['git blame'], def: 'Muestra, para cada línea de un archivo, el último commit que la cambió, con su autor y fecha.', ver: ['herramientas/blame'], rel: ['commit', 'mensaje-de-commit'] },
  { termino: 'Blob', def: 'El objeto en el que Git guarda el contenido de un archivo, sin su nombre. Dos archivos con el mismo contenido comparten el mismo blob.', ver: ['por-dentro/objetos'], rel: ['objeto', 'tree', 'hash'] },
  { termino: 'Cherry-pick', alias: ['git cherry-pick'], def: 'Copiar un commit concreto de otra rama a la actual. Se aplican sus cambios y se crea un commit nuevo, con otro hash.', ver: ['reescribir-la-historia/cherry-pick'], rel: ['commit', 'rebase'] },
  { termino: 'Commit', alias: ['confirmar'], def: 'Una foto completa del proyecto en un momento, con su autor, fecha, mensaje y el commit anterior (su padre). La historia de un repositorio es una cadena de commits.', ver: ['primeros-commits/tu-primer-commit', 'primeros-commits/que-es-un-commit'], rel: ['hash', 'padre', 'mensaje-de-commit', 'area-de-preparacion'] },
  { termino: 'Commit de fusión', en: 'merge commit', def: 'Un commit con dos padres: une la historia de dos ramas que se habían separado.', ver: ['ramas/commit-de-fusion'], rel: ['fusion', 'fast-forward', 'padre'] },
  { termino: 'Configuración', alias: ['git config'], def: 'Las opciones de Git (tu nombre, tu correo, el editor…). Se guardan en tres niveles: sistema, global (<code>~/.gitconfig</code>, tuya) y local (<code>.git/config</code>, del repositorio). Gana la más cercana al proyecto.', ver: ['primeros-commits/instalar-y-configurar', 'herramientas/configuracion-util'], rel: ['alias'] },
  { termino: 'Conflicto', en: 'merge conflict', alias: ['conflicto de fusión', 'conflictos'], def: 'Lo que pasa cuando dos ramas cambiaron la misma parte de un archivo y Git no puede decidir solo. Marca el archivo con <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code>, <code>=======</code> y <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code> y espera a que lo resuelvas.', ver: ['ramas/conflictos'], rel: ['fusion', 'rebase'] },
  { termino: 'Control de versiones', en: 'version control', def: 'Guardar la historia de los cambios de un proyecto para poder ver qué cambió, quién y cuándo, y volver atrás. Git es un sistema de control de versiones.', ver: ['primeros-commits/control-de-versiones'], rel: ['repositorio', 'sistema-distribuido'] },
  { termino: 'Diff', alias: ['git diff', 'diferencias'], def: 'Las diferencias entre dos versiones de unos archivos, línea por línea: con <code>-</code> lo que se quitó y con <code>+</code> lo que se añadió.', ver: ['ver-la-historia/git-diff'], rel: ['commit'] },
  { termino: 'Directorio de trabajo', en: 'working directory', alias: ['working tree', 'árbol de trabajo'], def: 'Tu carpeta del proyecto, con los archivos como los ves y editas. Es una de las tres áreas de Git, junto al staging y el repositorio.', ver: ['primeros-commits/las-tres-areas'], rel: ['area-de-preparacion', 'repositorio'] },
  { termino: 'Editor', def: 'El programa que Git abre cuando necesita un texto tuyo, como el mensaje de un commit o el plan de un rebase interactivo. Se elige con <code>core.editor</code>.', ver: ['terminal-minima/abrir-el-editor', 'primeros-commits/instalar-y-configurar'] },
  { termino: 'Etiqueta', en: 'tag', alias: ['tag', 'git tag'], def: 'Un nombre fijo para un commit, como <code>v1.0</code>. A diferencia de una rama, no se mueve nunca. Las <b>anotadas</b> guardan además autor, fecha y mensaje.', ver: ['herramientas/etiquetas'], rel: ['rama', 'referencia', 'versionado-semantico'] },
  { termino: 'Fast-forward', alias: ['avance rápido'], def: 'Una fusión en la que la rama actual no avanzó desde que se separó la otra: basta con mover su etiqueta hacia adelante, sin crear un commit de fusión.', ver: ['ramas/fast-forward'], rel: ['fusion', 'commit-de-fusion'] },
  { termino: 'Fin de línea', alias: ['CRLF', 'LF', 'autocrlf'], def: 'El carácter invisible que termina cada línea: <code>LF</code> en macOS y Linux, <code>CRLF</code> en Windows. <code>core.autocrlf</code> decide cómo los convierte Git para que no aparezcan cambios fantasma.', ver: ['primeros-commits/instalar-y-configurar'] },
  { termino: 'Fusión', en: 'merge', alias: ['fusionar', 'merge', 'git merge'], def: 'Unir en la rama actual los cambios de otra rama. Si una no avanzó, es un fast-forward; si las dos avanzaron, Git crea un commit de fusión.', ver: ['ramas/fast-forward', 'ramas/commit-de-fusion', 'reescribir-la-historia/merge-o-rebase'], rel: ['commit-de-fusion', 'fast-forward', 'conflicto', 'rebase'] },
  { termino: 'Git Bash', def: 'La terminal que se instala con Git en Windows. Entiende los mismos comandos que la de macOS y Linux, por eso es la que usa el curso en Windows.', ver: ['terminal-minima/que-es-una-terminal', 'primeros-commits/instalar-y-configurar'], rel: ['terminal'] },
  { termino: '.gitignore', alias: ['gitignore'], def: 'Archivo con nombres o patrones de archivos que Git debe ignorar: no los muestra como nuevos ni los incluye con <code>git add .</code>. No saca de la historia lo que ya se confirmó.', ver: ['primeros-commits/gitignore'], rel: ['archivo-sin-seguimiento'] },
  { termino: 'Hash', en: 'commit hash', alias: ['SHA', 'SHA-1', 'identificador'], def: 'El nombre de un commit (o de cualquier objeto): 40 caracteres calculados a partir de su contenido, como <code>3c7e0b2…</code>. Suelen bastar los 7 primeros.', ver: ['primeros-commits/que-es-un-commit', 'por-dentro/objetos'], rel: ['commit', 'objeto'] },
  { termino: 'HEAD', def: 'Dónde estás: normalmente apunta a una rama, y esa rama al commit en el que trabajas. Tu próximo commit tendrá a HEAD como padre.', ver: ['ramas/que-es-una-rama', 'por-dentro/referencias'], rel: ['rama', 'head-desacoplado', 'referencia-relativa'] },
  { termino: 'HEAD desacoplado', en: 'detached HEAD', alias: ['HEAD suelto', 'detached HEAD'], def: 'Cuando HEAD apunta directamente a un commit en vez de a una rama. Puedes mirar y probar, pero los commits que hagas no tendrán rama que los guarde.', ver: ['ramas/head-desacoplado'], rel: ['head', 'rama', 'reflog'] },
  { termino: 'Historia', en: 'history', alias: ['historial'], def: 'La cadena de commits de un repositorio, cada uno enlazado con su padre. <code>git log</code> la muestra.', ver: ['ver-la-historia/git-log'], rel: ['commit', 'historia-lineal'] },
  { termino: 'Historia lineal', def: 'Una historia sin commits de fusión, en línea recta. Se consigue con rebase en vez de merge.', ver: ['reescribir-la-historia/merge-o-rebase'], rel: ['rebase', 'fusion'] },
  { termino: 'Hook', alias: ['hooks', 'gancho'], def: 'Un script que Git ejecuta solo en ciertos momentos, como antes de un commit (<code>pre-commit</code>). Si termina con error, cancela la operación.', ver: ['herramientas/hooks'], rel: ['configuracion'] },
  { termino: 'Mensaje de commit', en: 'commit message', def: 'El texto que explica qué cambia un commit y por qué. Se escribe en imperativo y con una primera línea corta: «Añade la receta de ceviche».', ver: ['primeros-commits/buenos-mensajes'], rel: ['commit', 'amend'] },
  { termino: 'Objeto', en: 'object', def: 'Cada pieza que Git guarda en <code>.git/objects</code>: blobs (contenido), trees (carpetas), commits y etiquetas anotadas. Su nombre es el hash de su contenido y nunca cambian.', ver: ['por-dentro/objetos'], rel: ['blob', 'tree', 'hash'] },
  { termino: 'Padre', en: 'parent', def: 'El commit anterior a otro, del que parte. Los commits normales tienen uno; los de fusión, dos; el primero del repositorio, ninguno.', ver: ['primeros-commits/que-es-un-commit', 'ver-la-historia/nombrar-commits'], rel: ['commit', 'ancestro', 'commit-de-fusion'] },
  { termino: 'Rama', en: 'branch', alias: ['ramas', 'branch'], def: 'Un nombre que apunta al último commit de una línea de trabajo y avanza con cada commit nuevo. Crear una rama es instantáneo: por dentro es un archivo con un hash.', ver: ['ramas/que-es-una-rama', 'ramas/crear-y-cambiar'], rel: ['head', 'fusion', 'etiqueta'] },
  { termino: 'Rebase', alias: ['git rebase', 'reorganizar'], def: 'Mover tus commits para que partan de otro punto, normalmente del último commit de otra rama. Los commits se copian (con hashes nuevos), y la historia queda en línea recta.', ver: ['reescribir-la-historia/rebase', 'reescribir-la-historia/merge-o-rebase'], rel: ['rebase-interactivo', 'fusion', 'regla-de-oro'] },
  { termino: 'Rebase interactivo', alias: ['rebase -i'], def: 'Un rebase en el que decides qué hacer con cada commit: dejarlo (<code>pick</code>), cambiar su mensaje (<code>reword</code>), unirlo al anterior (<code>squash</code>, <code>fixup</code>) o quitarlo (<code>drop</code>).', ver: ['reescribir-la-historia/rebase-interactivo'], rel: ['rebase', 'squash'] },
  { termino: 'Referencia', en: 'ref', alias: ['ref', 'refs'], def: 'Un nombre que apunta a un commit: una rama, una etiqueta o HEAD. Por dentro son archivos pequeños en <code>.git/refs</code> y <code>.git/HEAD</code>.', ver: ['por-dentro/referencias'], rel: ['rama', 'etiqueta', 'head'] },
  { termino: 'Referencia relativa', alias: ['HEAD~1', 'HEAD~2', 'HEAD^'], def: 'Nombrar un commit a partir de otro: <code>HEAD~1</code> es el anterior a HEAD, <code>main~3</code> el que está tres atrás de main y <code>HEAD^2</code> el segundo padre de una fusión.', ver: ['ver-la-historia/nombrar-commits'], rel: ['head', 'ancestro'] },
  { termino: 'Reflog', alias: ['git reflog'], def: 'El historial de por dónde pasó HEAD en tu repositorio. Recuerda commits que ya ninguna rama alcanza, por eso sirve para rescatarlos después de un reset o de borrar una rama.', ver: ['deshacer/reflog'], rel: ['head', 'reset'] },
  { termino: 'Regla de oro', def: 'No reescribas commits que otros ya tienen: amend, rebase y reset crean commits nuevos y le rompen la historia a quien trabajaba sobre los viejos.', ver: ['reescribir-la-historia/regla-de-oro'], rel: ['rebase', 'amend', 'reset'] },
  { termino: 'Repositorio', en: 'repository', alias: ['repo', 'repositorios'], def: 'Un proyecto con su historia guardada por Git. Por dentro, la carpeta oculta <code>.git</code>; se crea con <code>git init</code>.', ver: ['primeros-commits/tu-primer-repositorio'], rel: ['commit', 'directorio-de-trabajo'] },
  { termino: 'Reset', alias: ['git reset'], def: 'Mover la rama actual a otro commit. Con <code>--soft</code> conserva tus cambios preparados; con <code>--mixed</code> (por defecto), sin preparar; con <code>--hard</code> los descarta.', ver: ['deshacer/reset'], rel: ['revert', 'reflog', 'regla-de-oro'] },
  { termino: 'Restore', alias: ['git restore'], def: 'Devolver archivos a como estaban: descartar cambios del directorio de trabajo (<code>git restore archivo</code>) o sacarlos del staging (<code>--staged</code>).', ver: ['deshacer/descartar-cambios', 'deshacer/sacar-del-staging'], rel: ['area-de-preparacion', 'directorio-de-trabajo'] },
  { termino: 'Revert', alias: ['git revert'], def: 'Deshacer un commit creando otro que aplica los cambios al revés. No reescribe la historia, así que es seguro con commits ya compartidos.', ver: ['deshacer/revert'], rel: ['reset', 'regla-de-oro'] },
  { termino: 'Sistema distribuido', en: 'distributed version control', def: 'Un control de versiones en el que cada copia del repositorio tiene toda la historia y puede trabajar sin conexión. Git es distribuido.', ver: ['primeros-commits/control-de-versiones'], rel: ['control-de-versiones', 'repositorio'] },
  { termino: 'Squash', alias: ['fixup'], def: 'Unir varios commits en uno, normalmente con un rebase interactivo. <code>squash</code> junta también los mensajes; <code>fixup</code> descarta el del commit que se une.', ver: ['reescribir-la-historia/rebase-interactivo'], rel: ['rebase-interactivo'] },
  { termino: 'Stash', alias: ['git stash'], def: 'Un cajón para guardar cambios a medias sin hacer un commit: deja la carpeta limpia y los recuperas después con <code>git stash pop</code>.', ver: ['herramientas/stash'], rel: ['directorio-de-trabajo'] },
  { termino: 'Submódulo', en: 'submodule', alias: ['submódulos'], def: 'Otro repositorio incluido dentro del tuyo, fijado en un commit concreto. Tu repositorio guarda solo su URL y ese hash.', ver: ['por-dentro/submodulos-y-worktrees'], rel: ['repositorio', 'worktree'] },
  { termino: 'Terminal', alias: ['consola', 'línea de comandos'], def: 'El programa donde escribes comandos de texto en vez de usar ventanas y botones. Git se usa desde ahí.', ver: ['terminal-minima/que-es-una-terminal'], rel: ['git-bash'] },
  { termino: 'Tree', alias: ['árbol'], def: 'El objeto que representa una carpeta: lista nombres que apuntan a blobs (archivos) y a otros trees (subcarpetas). Cada commit apunta a un tree.', ver: ['por-dentro/objetos'], rel: ['blob', 'objeto', 'commit'] },
  { termino: 'Versionado semántico', en: 'semantic versioning', alias: ['semver'], def: 'La convención <code>vMAYOR.MENOR.PARCHE</code> para nombrar versiones: el PARCHE sube con arreglos, el MENOR con novedades compatibles y el MAYOR con cambios que rompen lo anterior.', ver: ['herramientas/etiquetas'], rel: ['etiqueta'] },
  { termino: 'Worktree', alias: ['worktrees', 'git worktree'], def: 'Otra carpeta de trabajo del mismo repositorio, con otra rama abierta. Permite tener dos ramas a la vez sin stash ni cambios de rama.', ver: ['por-dentro/submodulos-y-worktrees'], rel: ['rama', 'stash'] },
];

/** Formas que no se enlazan en las lecciones: salen en casi cada párrafo, o significan otra cosa
 *  (en el curso, «Fin de línea» es también el nombre de los retos) */
export const NO_ENLAZAR = new Set([
  'commit', 'confirmar', 'rama', 'ramas', 'branch', 'repositorio', 'repositorios', 'repo', 'historia', 'historial',
  'terminal', 'consola', 'línea de comandos', 'editor', 'padre', 'objeto', 'referencia', 'ref', 'refs',
  'configuración', 'alias', 'antídoto', 'fin de línea', 'lf', 'crlf', 'índice', 'index', 'árbol', 'identificador',
  'merge', 'tag', 'sha', 'sha-1',
]);

/** id de un término: su nombre en minúsculas, sin tildes y con guiones */
/** @param {string} t */
export const idDe = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^\./, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
