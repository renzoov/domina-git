# domina-git: decisiones de diseño

Acordadas el 2026-12-08 en una sesión de preguntas y respuestas, y puestas al día al terminar la línea Git. El temario completo está en [`temario.html`](temario.html) (ábrelo en el navegador).

**Estado:** las líneas Git (secciones 0 a 7) y GitHub (8 a 15) están completas y publicadas en [domina-git.pages.dev](https://domina-git.pages.dev). La línea Actions (16 a 21) también está completa; la 21 es opcional.

## Producto

- Curso de Git en español, hermano de domina-js y domina-html. Tres bloques en orden: **Git → GitHub → GitHub Actions**.
- Público: sabe usar la terminal, pero no Git. Hay una lección 0 opcional de "terminal mínima" (Git Bash en Windows). Las lecciones también sirven a quien usa Git de memoria sin entenderlo.
- Ejemplos en sintaxis bash. Pestañas por sistema operativo solo donde algo cambia: instalación, configuración inicial, SSH, credenciales, CRLF.
- Se tutea al alumno.
- Los libros de `F:\MATERIAL DE ESTUDIO\LIBROS\Libros\Otros\Git y GitHub` orientan el orden del temario. **Nunca se copia su contenido**: todo se escribe desde cero, con comandos modernos (`switch` y `restore`).

## Temario (v2)

22 secciones: Git 0–7, GitHub 8–15 y Actions 16–21. Decisiones de estructura:

- "Deshacer" va antes que "Ramas".
- Los remotos abren el bloque GitHub, con el recuadro "Git y GitHub no son lo mismo". El bloque Git es 100 % local.
- "Por dentro de Git": recuadros plegables "Bajo el capó" en las lecciones, más la sección 7 corta y opcional (packfiles, submódulos, worktrees).
- Las tags se explican en Git (sección 6) y se usan en Releases (sección 13).
- Hooks locales en la sección 6, como puente hacia Actions. Solo una nota sobre `core.hooksPath`, sin Husky.
- GitHub: recorrido pestaña a pestaña (la profundidad de cada una está en `temario.html`), Issues a fondo y la sección **Colaborar en repos ajenos** (colaborador invitado frente a fork).
- IA: lección explicativa de Agents (sección 15), más un hilo transversal de recuadros "Trabajar con IA" que enseñan criterio.
- Actions llega hasta CI/CD de un proyecto personal o de un equipo pequeño. La sección 21 es opcional e introductoria.
- Vigencia revisada en 12/2026: la tabla está en `temario.html`.

## Lecciones

- MDX con content collections. URL: `/[bloque]/[seccion]/[tema]`, con portada por bloque en `/git`, `/github` y `/actions`.
- La anatomía es la de domina-js: barra lateral fija con el menú de la línea, y la primera pantalla con la intro, el andén, la guía «Qué mirar en el andén» y una nota; después van el cuerpo y los ejercicios. Desde 1360 px, los ejercicios van en una columna fija a la derecha («¡A practicar!»), de uno en uno y con pasos numerados. Se añaden cinco piezas propias de Git:
  1. **Pruébalo en tu terminal**: los comandos y su salida esperada.
  2. **Comandos de esta lección**: cada comando con qué hace y su antídoto (cómo deshacerlo). Alimenta la página «Comandos».
  3. **Si algo sale mal**: síntomas y su solución. Alimenta «Socorro, algo salió mal».
  4. **Bajo el capó**: plegable.
  5. **Trabajar con IA**: solo donde aplique.
- Cada sección cierra con el reto **Fin de línea**: una lección con `reto: true` y `tema: fin-de-linea` en la carpeta de su sección, sin columna de práctica. Trae una pregunta de opciones, un «escribe el comando» y una o dos misiones, y termina con el escenario de su sección para la terminal real.
- Los recuadros van teñidos con un borde fino de 1 px del mismo color, sin barra gruesa a la izquierda.

## Visualizador y motor

- El visualizador se llama **andén** y avanza paso a paso. No hay una terminal libre estilo «Rayos X»: la única terminal simulada es la de las misiones, que tiene un objetivo.
- Lo mueve un **motor de Git en TypeScript puro** (`src/lib/motor/`, sin DOM y con pruebas): la lección lista comandos y el motor calcula el estado de cada paso. Si un comando falla en el motor, la compilación falla. El motor solo implementa lo que el temario necesita; hoy cubre las 22 secciones (con conflictos, `rebase -i`, `reflog`, `stash`, tags, `blame`, `grep`, `bisect`, alias, los objetos por dentro, los remotos y lo que hace falta de GitHub: issues, PR, rulesets, forks, releases, Dependabot, push protection y `gh`), y el runner simulado de Actions.
- Estado mostrado: el grafo de commits, las ramas, HEAD, las etiquetas, el stash y la bisección, y las tres áreas (trabajo, staging y repositorio) con el contenido de los archivos simplificado. Con remotos:
  - **Andén doble**: GitHub arriba (su grafo, sin HEAD) y tu computadora abajo, con las columnas alineadas: un mismo commit cae en la misma columna en los dos pisos. Se apilan también en el celular, con la misma escala.
  - Las ramas de seguimiento (`origin/main`) son carteles punteados; los commits traídos con `fetch` que ninguna rama tuya alcanza van en una fila propia, discontinua.
  - **Luis** es el compañero de toda la línea GitHub. En las lecciones, `luis: <comando>` ejecuta en su repositorio (prompt `luis $`) y `github: new|edit …` actúa en la web (prompt `github.com`). Los dos comparten un reloj, para que el orden de los commits sea el real.
  - El servidor de GitHub vive dentro del estado del motor (`servidor`), compartido entre tu repositorio y el de Luis.
- El grafo se dibuja en SVG propio, sin librerías.

## Ejercicios y páginas de apoyo

- Ejercicios de tres tipos:
  - **Opciones**: preguntas sobre el grafo o el comando.
  - **Escribe el comando**: validado contra respuestas aceptadas.
  - **Misión**: un repositorio vivo con andén y terminal, y objetivos declarativos (`src/lib/motor/objetivos.ts`) que se marcan solos. Se comprueba el resultado, no los comandos. Puede terminar con una pregunta (un hash o una salida). Al compilar se ejecuta la solución oficial y la compilación falla si no cumple los objetivos. Al escribir una misión hay que buscar caminos tramposos que cumplan los objetivos sin hacer lo pedido.
- Páginas de apoyo, en «Para el camino» del menú:
  - **Comandos** (nunca «chuleta») y **Socorro, algo salió mal**: se generan desde el frontmatter de las lecciones.
  - **Escenarios para tu terminal**.
  - **Glosario**: cada término con su nombre en inglés y sus lecciones. En las lecciones, la primera aparición de cada término enlaza a su definición (un plugin de Sätteri), salvo las palabras de `NO_ENLAZAR`.
  - **Mi progreso**: en `localStorage`, con copia descargable.
  - **Buscador** con Pagefind en el menú lateral (atajo `/`).

## Proyectos

- **Proyecto continuo**: un recetario web estático (HTML y CSS) que el alumno versiona desde `git init` hasta desplegarlo con Actions. Su CI usa comprobaciones de HTML.
- **Repos-escenario**: misiones que se resuelven en la terminal real, con un `./comprobar.sh` en bash que da pistas en español.
  - **Regla (pedido del usuario, 2026-12-10)**: un escenario practica el tema de su sección con un caso **distinto** al de las lecciones y el reto. Repetir el mismo ejemplo en la terminal real no le aporta al alumno.
  - Hay uno por sección: 1 a 6 (Git), 8, 10 a 13 (GitHub) y 16 a 20 (Actions). Las secciones opcionales (0, 7, 21), la 9 (pestañas), la 14 y la 15 no tienen. Viven en la carpeta `escenarios/` de este mismo repositorio, no en un submódulo: así la compilación de Cloudflare los arma sin clonar nada más.
  - Cada uno tiene un `guion.mjs` que arma el repositorio con Git real y fechas fijas, y su `comprobar.sh`. `herramientas/escenarios.mjs` crea los zips al compilar y `npm run escenarios:probar` verifica que cada comprobador falle sin resolver y pase con la solución.
- El escenario de la sección 8 («Una rama compartida con Luis») trae un **GitHub de práctica**: un repositorio *bare* en `github/recetario.git`, dentro del zip, configurado como `origin`. Funciona sin internet ni cuenta, y su `comprobar.sh` mira los dos repositorios.
- **Dos clases de escenarios** (decisión del usuario, 2026-12-10): **sin cuenta** (todo en el zip; los de GitHub, con un GitHub de práctica que puede llevar un hook `pre-receive` que imita un ruleset, `r.regla('main')`) y **en tu GitHub** (`modo: 'github'`): `preparar.sh` crea un repositorio público `domina-<slug>` en la cuenta del alumno con `gh` y siembra issues, ramas o PR; `comprobar.sh` le pregunta a GitHub con `gh` (sale con 3 si un workflow todavía corre). Lo que solo existe en GitHub (issues, Actions, rulesets reales, Pages) va en tu GitHub; lo que es Git con remotos, sin cuenta.
  - Los «en tu GitHub» se prueban con `node herramientas/escenarios.mjs vivo <slug>` (crea, resuelve con `resolver.sh`, espera los workflows, comprueba y borra; pide `gh auth refresh -s delete_repo`). Los seis pasaron en vivo el 2026-12-11. En Windows, la herramienta usa el bash de Git for Windows: el `bash` del PATH puede ser el de WSL.
  - Los scripts que corre el alumno usan solo bash 3.2 y las opciones comunes de grep, cut y tr, para que funcionen igual en macOS.
- **Destaque**: violeta (`--linea-4`), el color de la práctica real. Tarjeta en el menú lateral, un cartel por línea en su temario (con su texto y un pedazo de terminal) y una fila en cada sección que tiene escenario.
- **El recetario inicial** (`escenarios/recetario-inicial`, `tipo: 'descarga'`): un repositorio con cinco commits y sin remoto, para la primera subida a GitHub. No es un escenario: no tiene comprobador ni aparece en `/escenarios`.
- El proyecto continuo queda para el final, cuando estén los bloques GitHub y Actions.

## Técnica y despliegue

- Astro 7, componentes `.astro` y TypeScript vanilla, sin framework (la misma pila que domina-js). El Markdown y el MDX los procesa Sätteri (el procesador de Astro 7): sus plugins se escriben con su API de hast, no como plugins de rehype.
- Cloudflare Pages en `domina-git.pages.dev`, conectado al repositorio: cada `git push` a `main` publica. `build.format: 'file'` y `trailingSlash: 'never'`; la URL canónica va sin `.html`.
- Al compartir: `public/og.jpg` (1200×630, fuente en [`identidad/og.html`](identidad/og.html)) con etiquetas Open Graph y de X, y `apple-touch-icon.png`.
- Accesibilidad: las 144 páginas y los estados interactivos (progreso vacío y completo, buscador, andén, ejercicios y misiones resueltos) pasan axe 4.14 (WCAG 2.2 AA y buenas prácticas) en escritorio y en móvil. Última revisión: 10 de diciembre de 2026.

## Identidad visual

- Metáfora de **metro**: las ramas son líneas, los commits son estaciones y HEAD es "estás aquí". La portada sigue a domina-js: el menú de la línea a la izquierda, la presentación del curso y las tres líneas (Git, GitHub y GitHub Actions) como estaciones en vertical. Sin andén en la portada.
- Tipografía: **VT323** en títulos, etiquetas y botones, e **IBM Plex Mono** en el texto.
- Fondo **"mapa en el andén"**: casi negro, líneas de barrido sutiles, luz ámbar arriba y un mapa de metro fantasma al ~5 %. En las portadas el mapa es más visible.
- La paleta **Grafito** está en [`identidad/paleta.md`](identidad/paleta.md).
- Logo y favicon: **Transbordo**, en [`identidad/logo.svg`](identidad/logo.svg).
- Maquetas de las rondas de diseño: https://claude.ai/artifact/369dweZto9vB66hwDca6Ny

## Orden de construcción

1. ✔ Recorrido vertical interno: el motor, el visualizador y la lección "Crear y cambiar de rama" con sus ejercicios.
2. ✔ El bloque Git completo, con toda la infraestructura y al menos un escenario por sección.
3. ✔ Lanzamiento, con GitHub y Actions como "próximamente".
4. ✔ El bloque GitHub (secciones 8 a 15), sección por sección.
   - En la web de GitHub: pasos numerados con los nombres exactos de los botones (en inglés) y, solo donde hace falta, un esquema propio de la pantalla (`PantallaWeb`), nunca capturas, porque GitHub cambia de aspecto a menudo.
   - Autenticación: `gh auth login` por HTTPS como camino principal, SSH como alternativa completa y Git Credential Manager como nota para Windows.
   - `git pull`: recomendamos `pull.rebase true`, `rebase.autoStash true` y `fetch.prune true`, y se explican los tres modos.
   - Las páginas de apoyo (Comandos, Socorro, Glosario y Mi progreso) reúnen todas las líneas abiertas.
  - El motor simula también acciones de la web: `github: edit` (editar un archivo y confirmar) y `github: rename` (renombrar: la dirección vieja redirige y `push`, `fetch` y `pull` avisan con «This repository moved», como GitHub).
  - Issues en el GitHub simulado: `github: issue`, `close` (con motivo), `reopen` y `branch` (Development → Create a branch). Un commit con «Closes/Fixes/Resolves #n» cierra el issue solo cuando llega a la rama por defecto, por push o por edición web. El andén los dibuja debajo del grafo de GitHub, y las misiones tienen el objetivo `issue`.
  - Pull requests en el GitHub simulado: `github: pr` (con `--base`, `--cuerpo` y `--borrador`), `review`, `ready`, `merge` (merge commit, `--squash` o `--rebase`, con `--borrar-rama`, que además cambia la base de los PR apilados) y `protect` (un ruleset: el push directo se rechaza con GH013, y el merge exige las aprobaciones). Un PR con conflictos no se fusiona; el andén los marca. Objetivo de misión `pr`. El motor también simula `git rebase --onto`.
  - Forks y permisos: `github: fork` (con `--dueno`), `sync` (Sync fork) e `invite` (colaborador). Los repositorios de Ana admiten a Ana y a Luis; los de cualquier otra cuenta, solo a su dueño y a sus colaboradores: si no, el push responde 403. Un PR puede venir de un fork (`github: pr <url> luis:rama`): GitHub guarda su punta en el original, el andén la dibuja como `pull/n` y se actualiza con cada push al fork; `git fetch origin pull/n/head:<rama>` la trae. Con un fork, la banda de GitHub muestra el original arriba y el fork abajo. `git merge --ff-only` se niega si no puede avanzar directo.
  - Hitos y releases: `github: milestone` (con `--fecha` y `--cerrar`), `hito` y `--hito` al abrir un issue; el andén muestra la barra de progreso del hito. `github: release <url> <tag> "título" [--notas] [--prerelease]` crea la etiqueta si no existe y arma las notas con los PR fusionados desde la release anterior. Objetivo de misión `tag-github`.
  - Projects no se simula en el motor: se explica con el esquema `Tablero` (dentro de `PantallaWeb`).
  - Seguridad: **push protection** en cada push a GitHub (simulado como en un repositorio público, siempre activo). Si alguno de los commits que se suben agrega un secreto (un token `ghp_…`, una clave `AKIA…` o `sk_live_…`), el push se rechaza con `GH013` y la ubicación. Mira todos los commits, no solo el último: borrar la clave en un commit nuevo no alcanza. En el código fuente de las lecciones, los tokens de ejemplo se arman en dos partes para que el archivo no contenga uno completo. `github: dependabot <url> <paquete> <versión>` crea la rama `dependabot/npm_and_yarn/…`, el commit de `dependabot[bot]` en `package.json` y el PR. Code scanning y los agentes no se simulan: se explican con `PantallaWeb`. Pages desde una rama tampoco; Pages desde Actions sí (sección 20).
  - Los PR guardan su autor si no es la dueña (`--autor`), y el andén lo muestra («de Copilot»). `github: edit --rama` en una rama que no existe la crea desde la rama por defecto, como el botón de la web; `--autor` acepta cualquier nombre.
  - **GitHub CLI simulado** (`gh`): traduce cada orden a las acciones `github: …` y a comandos de Git, sobre el repositorio de `origin`, y responde con el formato de `gh`. Entiende `auth status`, `repo create` (con `--source=.` y `--push`), `repo clone`, `repo view`, `browse`, `issue create|list|view|close|reopen|develop`, `pr create|list|view|checkout|review|ready|close|merge` (con `--delete-branch`, que vuelve a la base al día y borra la rama local) y `release create|list`. Sin terminal interactiva, como en un script: `pr create` exige la rama subida, y `pr merge`, el método de fusión.
5. El bloque GitHub Actions (secciones 16 a 21) y el proyecto continuo.
   - ✔ Secciones 16 (Fundamentos), 17 (Disparadores y control), 18 (Datos y secretos), 19 (Integración continua), 20 (Despliegue continuo) y 21 (Más allá, opcional).
   - **Proyecto continuo, sección 19**: una lección «Proyecto: el CI de tu recetario» con los pasos en el GitHub real del alumno (package.json con `lint` = html-validate y `test` = linkinator, el CI en una rama y su PR, la insignia y un ruleset con el check `revisar`). Las salidas de esa lección se copiaron de correr las herramientas de verdad (html-validate 11.28, linkinator 8.1, npm 12) sobre el recetario inicial. El simulador imita esas salidas (`no-implicit-close`, `→ crawling .`, `✓ Successfully scanned`).
   - Rulesets con checks obligatorios: `github: protect <url> main --check revisar`. El check de un job se llama como el job (en una matriz, `probar (22)`); si nunca corrió, el PR queda «expected»; un job saltado con `if` cuenta como aprobado. `gh pr checks` lista los checks (sin terminar en error, para que sirva en las soluciones de las misiones). El andén muestra el estado del check junto al PR y, si el README de la rama por defecto tiene una insignia `badge.svg`, la dibuja con su estado.
   - **Motor de Actions** (`actions.ts`, `expresiones.ts`, `yaml.ts`): un subconjunto de YAML con errores al estilo de GitHub y sugerencias («¿Quisiste decir `runs-on`?»); expresiones `${{ }}` con los contextos `github`, `env`, `vars`, `secrets`, `matrix`, `steps`, `needs`, `inputs`, `runner`, `job` y `strategy`, y las funciones de estado y de texto. Eventos `push`, `pull_request` (con `types`), `schedule` y `workflow_dispatch` (con `inputs`); filtros `branches`, `paths` y sus `-ignore`, con `!`, `*` y `**`; `if` en jobs y pasos; matrices con `include`, `exclude` y `fail-fast`; permisos del `GITHUB_TOKEN` (403 si falta uno); secrets enmascarados con `***`; artefactos, caché, salidas, `$GITHUB_ENV` y `$GITHUB_STEP_SUMMARY`. Los `run` entienden un bash mínimo: `echo`, `test`, `cat`, `ls`, `cp`, `mkdir`, `node`, `npm`, `gh`, `$(…)`, `&&`, `||`, `;`, `{ …; }`, `exit` y los comandos `::error::` y `::add-mask::`.
   - Web y `gh`: `github: secret|variable|run|cron|rerun`, y `gh workflow`, `gh run`, `gh secret` y `gh variable`.
   - **Sección 20, despliegues**: `github: pages <url>` (Source: GitHub Actions; crea el environment `github-pages`, que solo acepta la rama por defecto) y `github: environment <url> <nombre> [--revisor x] [--rama p] [--secret K=V]`. `configure-pages`, `upload-pages-artifact` (por defecto `_site/`, sin archivos ocultos, como la v4+) y `deploy-pages` (pide `id-token` y `pages`, un environment y Pages activado) imitan los mensajes del código fuente de esas acciones. `cloudflare/wrangler-action@v4` imita la salida de wrangler 4 (los errores se copiaron de correrlo de verdad): producción en `main`, vista previa con alias en las demás ramas, y despliegue `production`/`preview` en GitHub con `gitHubToken`. Cada job con `environment` deja un despliegue (activo, inactivo o falla) con su `url`; el andén los muestra en «Environments».
   - **Aprobaciones**: un job en un environment con revisores queda `esperando` (y los que lo necesitan, `pendiente`); la ejecución queda «espera aprobación». `github: approve|reject <url> [n] [--por x]` (Review deployments) la retoma: `ejecutarWorkflow` recibe la ejecución anterior y solo corre lo que faltaba. Las ramas no permitidas fallan con el mensaje de GitHub. Los secrets del environment pisan a los del repositorio.
   - **Etiquetas**: un push de una etiqueta dispara `push` con `refs/tags/…` y respeta `tags`/`tags-ignore` (con solo `branches`, no corre; con solo `tags`, las ramas no lo disparan). `gh release create … --generate-notes` dentro del runner genera las notas como el botón de la web.
   - **Sección 21**: acciones composite locales (`uses: ./.github/actions/x`, con `inputs`, `outputs` y `shell` obligatorio; sin checkout, el error real de GitHub) y workflows reutilizables (`workflow_call` con `inputs`, `secrets` y `outputs`; jobs con `uses`, `with` y `secrets: inherit`; sus jobs se llaman «llamador / llamado»). `MisionWorkflow` acepta un `action.yml` como archivo del editor. Seguridad y runners no tienen andén: son lecciones de criterio, con precios de diciembre de 2026 (monto incluido por plan en dólares, desde 2026).
   - Proyecto continuo, sección 20: «el recetario se publica solo», con Pages por Actions (`mkdir -p dist && cp *.html dist/` en el workflow, no en un script de npm, porque los scripts de npm corren en cmd en Windows), la dirección en el About con `gh repo edit --homepage` y el workflow de releases.
   - La **concurrencia no se simula** (las ejecuciones son instantáneas): la lección la explica con `LineaDeTiempo`, un esquema de barras por ejecución, y su misión comprueba la configuración.
   - Misiones con editor (`MisionWorkflow`): el alumno escribe el workflow y hace push; los botones hacen lo que se haría en la web o lo que hace Luis (un botón puede correr varios comandos). Objetivos `ejecucion` (con `rama`), `ejecuciones` (con `conCommit` y `rama`), `workflow`, `secreto`, `variable`, `release` (con `notas` y `porWorkflow`), `despliegue`, `entorno` y `pages`.
   - El YAML de los ejemplos vive en `src/data/actions-ejemplos.ts`: MDX quita la sangría dentro de los atributos JSX.
