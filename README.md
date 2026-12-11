# domina-git

**Aprende Git viendo cómo se mueve tu repositorio.** Un curso gratis, en español y sin cuentas: lecciones cortas, un andén que dibuja tus commits y tus ramas paso a paso, y ejercicios que se corrigen solos. Este repositorio tiene completas la **línea Git** (de tu primera terminal a cómo funciona Git por dentro) y la **línea GitHub**: remotos, push, pull, qué hacer cuando GitHub rechaza tu push, un recorrido por las pestañas de tu repositorio, issues, pull requests, cómo colaborar en repositorios ajenos con forks, cómo organizar el trabajo con Projects, hitos y releases, la seguridad de tu repositorio (Dependabot, secret scanning, code scanning) y GitHub a fondo: `gh`, Pages, agentes de IA y estrategias de ramas. Y la **línea GitHub Actions**, completa: qué es CI/CD y tu primer workflow, eventos, filtros, condiciones y matrices, contextos, secrets, permisos, artefactos y salidas, la integración continua y el despliegue continuo (GitHub Pages, Cloudflare Pages, environments con aprobación y releases automáticas), con el recetario del alumno publicado en internet al final. Una última sección, opcional, muestra acciones propias, workflows reutilizables, seguridad y runners.

**👉 [domina-git.pages.dev](https://domina-git.pages.dev)**

![Portada de domina-git: el título «Aprende Git viendo cómo se mueve tu repositorio», las tres líneas del curso (Git, GitHub y GitHub Actions) como estaciones de metro y, a la izquierda, el temario de la línea Git](docs/capturas/portada.webp)

| | |
|---|---|
| **22 secciones** | las 8 de la línea Git, las 8 de la línea GitHub y las 6 de la línea Actions |
| **123 lecciones** | 46 de Git, 49 de GitHub y 28 de Actions |
| **22 retos** | un «Fin de línea» al cerrar cada sección |
| **534 ejercicios** | 346 de opciones, 100 de escribir el comando y 88 misiones (27 de ellas con un editor de workflows) |
| **98 andenes** | visualizadores paso a paso del grafo de commits y de las tres áreas |
| **16 escenarios** | problemas reales con su comprobador: 10 para tu terminal, sin cuenta, y 6 en tu propia cuenta de GitHub |
| **139 términos** | en un glosario enlazado desde las lecciones |

## Qué lo hace distinto

### Un andén que muestra lo que Git hace por dentro

Cada comando importante trae un visualizador. A la izquierda, el grafo de commits dibujado como una línea de metro: cada rama es una vía de color, y HEAD y las etiquetas son carteles sobre las estaciones. A la derecha, las tres áreas: directorio de trabajo, staging y repositorio. Abajo, el comando con lo que responde Git y una explicación de qué cambió. Avanzas con «Siguiente» o con las flechas del teclado.

![El andén de la lección «Fusionar: commit de fusión»: main y postres se separan y vuelven a unirse en un commit de fusión, con las tres áreas a la derecha y la explicación debajo](docs/capturas/anden.webp)

Con GitHub de por medio, el andén es **doble**: arriba, el repositorio de GitHub; abajo, tu computadora. Un mismo commit cae en la misma columna en los dos pisos, así que lo que GitHub tiene y tú no se ve como un hueco. `origin/main` es un cartel punteado (la foto que tu repositorio guarda de GitHub), y lo que hace Luis, el compañero de equipo de la línea GitHub, aparece en la terminal con su propio prompt, `luis $`.

Los andenes no son dibujos hechos a mano. Detrás hay un **motor de Git simulado** (`src/lib/motor/`), escrito en TypeScript: entiende `init`, `add`, `commit`, `switch`, `merge` con conflictos, `rebase -i`, `cherry-pick`, `reset`, `revert`, `reflog`, `stash`, `tag`, `blame`, `grep`, `bisect`, `cat-file`, alias, y los remotos: `clone`, `remote`, `push` (con sus rechazos y `--force-with-lease`), `fetch --prune` y `pull` en sus tres modos. También simula la parte de GitHub que hace falta: issues, pull requests, rulesets, forks, releases, Dependabot, *push protection* (que rechaza un push con una clave) y un `gh` que entiende `repo create`, `issue`, `pr`, `release`, `workflow`, `run`, `secret` y `variable`. Para la línea Actions, el motor lee los workflows (un subconjunto de YAML, con errores como los de GitHub y sugerencias como «¿Quisiste decir `runs-on`?»), evalúa las expresiones `${{ }}` y corre los jobs en un runner simulado: eventos con sus filtros, `if`, matrices con `fail-fast`, permisos del `GITHUB_TOKEN`, secrets enmascarados, artefactos, caché y salidas, rulesets que exigen checks antes de fusionar, despliegues a GitHub Pages y a Cloudflare Pages, environments que esperan una aprobación, releases al subir una etiqueta, acciones composite propias y workflows reutilizables. Las herramientas del recetario (html-validate y linkinator) responden con la misma salida que las de verdad. Cada paso del andén es el estado real del motor después de ejecutar el comando.

### Misiones en un repositorio vivo

Los retos «Fin de línea» terminan con misiones: un problema, una lista de objetivos y una terminal donde escribes los comandos que quieras. El andén se vuelve a dibujar con cada comando y los objetivos se marcan solos cuando se cumplen. No hay un único camino correcto: se comprueba el resultado, no los comandos. Algunas misiones terminan con una pregunta, como «¿cuál es el hash del commit que rompió la receta?».

En la línea Actions, las misiones traen un **editor**: escribes el workflow, haces push y ves la ejecución en el andén, como en la pestaña Actions. Algunas tienen botones que hacen lo que harías en la web («Run workflow») o lo que haría Luis (abrir un PR).

Al compilar, cada misión se resuelve con su solución oficial, y la compilación falla si no cumple todos los objetivos.

![Misión «Una rama de ida y vuelta»: los objetivos arriba, dos cumplidos; el andén con main y la rama postres; y la terminal con los comandos ejecutados](docs/capturas/mision.webp)

### Escenarios: problemas reales, fuera del navegador

El andén es para aprender; los escenarios, para practicar de verdad. En [`/escenarios`](https://domina-git.pages.dev/escenarios) hay dieciséis problemas ya preparados, uno por sección, con el mismo tema de la sección pero un caso distinto al de sus lecciones. Son de dos clases. **Sin cuenta** (los diez de Git y de parte de GitHub): descargas el zip, lo resuelves en tu terminal y `bash ../comprobar.sh` te dice si lo lograste, con pistas si algo falta; los de GitHub traen un «GitHub de práctica» dentro del zip (un repositorio *bare* como `origin`, a veces con un *hook* que imita un ruleset), así que funcionan sin internet. **En tu GitHub** (los seis de Issues y de Actions): `bash preparar.sh` crea un repositorio público en tu cuenta con `gh`, lo resuelves de verdad (workflows que fallan, un ruleset, GitHub Pages…) y el comprobador le pregunta a GitHub con `gh`.

![Página de Escenarios: las dos clases (sin cuenta y en tu GitHub) y las tarjetas de cada escenario por línea, con su sección, su nivel y el botón para descargar](docs/capturas/escenarios.webp)

### Páginas para el camino

- **[Comandos](https://domina-git.pages.dev/comandos):** todos los comandos del curso por sección, con qué hacen, cómo deshacerlos (su antídoto) y su lección.
- **[Socorro, algo salió mal](https://domina-git.pages.dev/socorro):** los problemas de siempre («hice `git reset --hard` y perdí commits», «borré una rama con commits que no estaban fusionados», «me olvidé de añadir un archivo al último commit») y cómo salir de cada uno.
- **[Glosario](https://domina-git.pages.dev/glosario):** cada término con su nombre en inglés y la lección donde se explica. En las lecciones, la primera aparición de cada término enlaza a su definición.
- **[Mi progreso](https://domina-git.pages.dev/progreso):** lecciones, ejercicios y retos por sección.
- **Un buscador** en el menú lateral (atajo `/`), con el índice de Pagefind.

![Glosario: el filtro arriba, el abecedario y las tarjetas de cada término con su definición, su nombre en inglés y sus lecciones](docs/capturas/glosario.webp)

## El temario de la línea Git

| | Sección | Lecciones |
|---|---|---|
| 0 | Terminal mínima *(opcional)* | Qué es una terminal · Moverse: pwd, ls y cd · Crear, mover y borrar · Abrir tu editor desde la terminal |
| 1 | Primeros commits | Qué es el control de versiones · Instalar y configurar Git · Tu primer repositorio · Las tres áreas · Tu primer commit · Qué es de verdad un commit · Buenos mensajes de commit · Ignorar archivos: .gitignore |
| 2 | Ver la historia | git log y sus formatos · git show · git diff · Nombrar commits: HEAD~1 y compañía |
| 3 | Deshacer sin miedo | git restore · Sacar del staging · Corregir el último commit · Borrar y renombrar archivos · git revert · git reset · reflog: la red de seguridad |
| 4 | Ramas | Qué es una rama · Crear y cambiar de rama · HEAD desacoplado · Fast-forward · Commit de fusión · Conflictos de fusión · Borrar y renombrar ramas |
| 5 | Reescribir la historia | Rebase · Merge o rebase · Rebase interactivo · cherry-pick · La regla de oro |
| 6 | Herramientas del día a día | stash · Etiquetas · Alias · git blame · Buscar en el código y la historia · git bisect · Hooks locales · Configuración útil |
| 7 | Por dentro de Git *(opcional)* | Objetos: blob, tree y commit · Referencias por dentro · Submódulos y worktrees |

## La línea GitHub

| | Sección | Lecciones |
|---|---|---|
| 8 | Remotos con GitHub | Cuenta y primer repositorio · Autenticación: gh, Credential Manager o SSH · clone, remote y push -u · fetch y pull · Ramas de seguimiento: origin/main · Push rechazado y cómo resolverlo · Limpiar ramas remotas: prune |
| 9 | Tu repo pestaña a pestaña | Recorrido por las pestañas · Code: navegar, README, historial y blame · Editar archivos desde la web · Settings esencial · Wiki y Discussions · Insights |
| 10 | Issues | Qué es un issue y cómo escribir uno bueno · Etiquetas, asignados e hitos · Plantillas y formularios · Sub-issues y tipos · Editar, cerrar, reabrir y transferir · Resolver un issue: rama y «Closes #12» · Del reporte a la solución |
| 11 | Pull requests | GitHub Flow · Abrir un buen PR · Revisar código · Merge, squash o rebase en GitHub · Proteger ramas con rulesets · Conflictos dentro de un PR · PR apilados |
| 12 | Colaborar en repos ajenos | Colaborador invitado o fork · En el repo de un amigo · En código abierto: antes de empezar · Fork, clone y el remoto upstream · Tu primer PR a un proyecto ajeno · Responder a la revisión · Mantener tu fork y tu PR al día · Normas de cortesía · Del otro lado: recibir PR |
| 13 | Organizar el trabajo | Projects: tablero, tabla y roadmap · Campos, vistas y automatizaciones · Milestones · Releases y changelog |
| 14 | Seguridad y calidad | La pestaña «Security and quality» · Dependabot · Secret scanning y push protection · Code scanning · SECURITY.md y reportes privados |
| 15 | GitHub a fondo | GitHub CLI (gh) · GitHub Pages · Agents: delegar tareas a la IA · Estrategias de ramas |

## La línea GitHub Actions

| | Sección | Lecciones |
|---|---|---|
| 16 | Fundamentos de Actions | Qué son CI/CD y GitHub Actions · Anatomía de un workflow · Tu primer workflow · Acciones del Marketplace (fijadas por SHA) · Leer logs y depurar |
| 17 | Disparadores y control | Eventos: push, pull_request, schedule y workflow_dispatch · Filtros por rama y por ruta · Condiciones con if · Matrices · Concurrencia |
| 18 | Datos y secretos | Contextos y variables · Secrets y variables de configuración · Permisos y GITHUB_TOKEN · Artefactos y caché · Salidas entre pasos y jobs |
| 19 | Integración continua | Tests y linters en cada PR · Checks obligatorios con rulesets · Insignias de estado · Proyecto: el CI de tu recetario |
| 20 | Despliegue continuo | Desplegar a GitHub Pages · Desplegar a Cloudflare Pages · Environments y aprobaciones · Releases automáticas · Proyecto: el recetario se publica solo |
| 21 | Más allá (opcional) | Acciones propias (composite) · Workflows reutilizables · Seguridad: OIDC y pull_request_target · Runners: alojados, propios y cuánto cuestan |

Para la primera subida hay un [recetario inicial](https://domina-git.pages.dev/escenarios/recetario-inicial.zip) para descargar: un repositorio con cinco commits y sin remoto.

El bloque Git es 100 % local: los remotos abren el bloque GitHub. Los comandos son los modernos (`git switch` y `git restore`), y los ejemplos usan bash, con pestañas por sistema operativo solo donde algo cambia, como la instalación y la configuración.

## Tu progreso, en un archivo

El progreso vive solo en tu navegador (`localStorage`), sin cuentas ni servidor. En «Mi progreso» puedes **descargar una copia** en un archivo JSON, **cargarla** en otro navegador o en otra computadora, o **empezar de cero**.

## Hecho con

- [Astro](https://astro.build) 7 con MDX y *content collections*, procesado con Sätteri
- Un motor de Git simulado y un dibujante de andenes propios, en TypeScript y sin dependencias
- [Pagefind](https://pagefind.app) para el buscador
- Sin frameworks de interfaz: componentes de Astro y TypeScript
- Las fuentes [VT323](https://fonts.google.com/specimen/VT323) e [IBM Plex Mono](https://github.com/IBM/plex), desde Fontsource (SIL Open Font License 1.1)

## Cómo correrlo

Necesitas Node.js 22.23.4 o más nuevo, y Git y bash para armar los escenarios.

```bash
npm install
npm run dev                 # servidor de desarrollo en http://localhost:4321
npm run build               # sitio estático en ./dist, con los zips de los escenarios y el índice del buscador
npm run preview             # sirve ./dist para revisarlo antes de publicar
npm test                    # las pruebas del motor de Git, de los objetivos y del dibujante
npm run escenarios:probar   # cada comprobar.sh debe fallar sin resolver y pasar con la solución (los «sin cuenta»)
node herramientas/escenarios.mjs vivo <slug>   # prueba uno «en tu GitHub» en la cuenta de gh: lo crea, lo resuelve, lo comprueba y lo borra
```

Con `npm run dev`, el buscador y los zips de los escenarios son los de la última compilación (`dist/`), así que corre `npm run build` una vez antes.

El sitio se publica en Cloudflare Pages. `public/_headers` deja en caché por un año los archivos de `/_astro/`, que llevan un hash en el nombre. Las páginas se generan como archivos (`build.format: 'file'`) para que se sirvan sin redirección.

## Estructura

```text
src/
├── content/lecciones/       una lección por archivo .mdx, por línea y sección (fin-de-linea.mdx es el reto)
├── content.config.ts        el esquema de las lecciones: comandos, antídotos, síntomas para Socorro…
├── data/
│   ├── temario.ts           las tres líneas, sus secciones y lecciones, y el recorrido con los retos
│   ├── glosario.mjs         los términos del glosario (lo carga también astro.config.mjs)
│   ├── escenarios.ts        lee los datos de cada escenario
│   ├── indice.ts            índice de lecciones y ejercicios, para Comandos, Socorro y Mi progreso
│   └── sitio.ts             direcciones del sitio y de los formularios para reportar errores
├── lib/
│   ├── motor/               el motor de Git simulado y los objetivos de las misiones, con sus pruebas
│   ├── visualizador/        dibuja el grafo de commits y las tres áreas
│   └── glosario-en-lecciones.mjs   plugin que enlaza los términos del glosario en las lecciones
├── components/              andén, terminal, recuadros (Nota, Bajo el capó, Con IA…), menú, buscador y ejercicios
├── layouts/Base.astro       la página con su barra lateral
├── pages/                   portada, línea, lecciones, Comandos, Socorro, Escenarios, Glosario, Mi progreso, 404 y sitemap
├── scripts/                 andén, ejercicios, misiones y progreso
└── styles/                  estilos compartidos, del andén y de las páginas de apoyo
escenarios/<slug>/           guion.mjs (arma el repositorio con Git real) y comprobar.sh; los «en tu GitHub», también preparar.sh y resolver.sh
herramientas/escenarios.mjs  arma los zips de los escenarios y los prueba
docs/                        decisiones de diseño, temario completo, identidad y capturas de este README
```

Para agregar una lección:

1. Regístrala en `src/data/temario.ts`.
2. Crea el `.mdx` en `src/content/lecciones/<línea>/<sección>/`, con sus comandos y antídotos en el frontmatter.
3. Si lleva un andén o una misión, `npm run build` comprueba que los comandos funcionen en el motor y que la solución cumpla los objetivos.

## ¿Encontraste un error?

Avísame con un [Issue](https://github.com/renzoov/domina-git/issues/new/choose). Hay tres formularios en español: «Error en una lección o ejercicio», «Algo no funciona en el sitio» y «Sugerencia». Desde el sitio se llega con **«Reportar un problema»**, en el pie de todas las páginas, y con **«¿Viste un error en esta lección?»**, al final de cada lección, que abre el formulario con la página ya completada.

## Licencia

- **El código** (componentes, scripts, estilos, el motor y las herramientas) usa la licencia [MIT](LICENSE).
- **El contenido educativo** (lecciones, retos, ejercicios, escenarios, glosario y documentación) usa la licencia [CC BY 4.0](LICENSE-CONTENIDO.md). Puedes copiarlo, adaptarlo y usarlo en tus clases si das crédito a domina-git.
- **Las fuentes** usan la SIL Open Font License 1.1.
