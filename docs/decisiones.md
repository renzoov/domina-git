# domina-git: decisiones de diseño

Acordadas el 2026-12-08 en una sesión de preguntas y respuestas. El temario completo está en [`temario.html`](temario.html) (ábrelo en el navegador).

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
- La anatomía es la de domina-js: la primera pantalla tiene la intro, el visualizador, la guía y una nota; después van el cuerpo y los ejercicios. Se añaden cinco piezas propias de Git:
  1. **Pruébalo en tu terminal**: los comandos y su salida esperada.
  2. **Comandos de esta lección**: alimenta la chuleta.
  3. **Si algo sale mal**: alimenta "Socorro, algo salió mal".
  4. **Bajo el capó**: plegable.
  5. **Trabajar con IA**: solo donde aplique.
- Cada sección cierra con el reto **Fin de línea**.

## Visualizador y motor

- Solo hay visualizador paso a paso. La terminal simulada estilo "Rayos X" queda descartada por ahora.
- Lo mueve un **motor de git en TypeScript puro** (sin DOM y con pruebas): la lección lista comandos y el motor calcula el estado de cada paso. El motor solo implementa los comandos que el temario necesita.
- Estado mostrado: el grafo de commits, las ramas, HEAD y las tres áreas (trabajo, staging y repositorio), con el contenido de los archivos simplificado (para diff y conflictos). Los remotos, tags y stash se añaden cuando el temario llegue a ellos.
- El grafo se dibuja en SVG propio, sin librerías.

## Ejercicios y páginas de apoyo

- Ejercicios: preguntas sobre el grafo (opción múltiple o clic en un nodo) y "escribe el comando", validado contra respuestas aceptadas. El mini-git interactivo con estado objetivo queda para más adelante.
- Páginas de apoyo: glosario, buscador Pagefind, Mi progreso (localStorage), chuleta y "Socorro, algo salió mal". Las dos últimas se generan desde el frontmatter de las lecciones.

## Proyectos

- **Proyecto continuo**: un recetario web estático (HTML y CSS) que el alumno versiona desde `git init` hasta desplegarlo con Actions. Su CI usa comprobaciones de HTML.
- **Repos-escenario**: misiones que se resuelven en la terminal real ("conflicto a medias", "rescata el commit", "limpia el historial"…), con un `./comprobar.sh` en bash que da pistas en español.
  - Viven en el submódulo `domina-git-proyectos` y se generan desde guiones reproducibles, con un generador en Node.

## Técnica y despliegue

- Astro 7, componentes `.astro` y TypeScript vanilla, sin framework (la misma pila que domina-js).
- Cloudflare Pages en `domina-git.pages.dev`, con `build.format: 'file'` y `trailingSlash: 'never'`.

## Identidad visual

- Metáfora de **metro**: las ramas son líneas, los commits son estaciones y HEAD es "estás aquí". La portada usa el mapa como menú del curso, con las estaciones visitadas pintadas.
- Tipografía: **VT323** en títulos, etiquetas y botones, e **IBM Plex Mono** en el texto.
- Fondo **"mapa en el andén"**: casi negro, líneas de barrido sutiles, luz ámbar arriba y un mapa de metro fantasma al ~5 %. En las portadas el mapa es más visible.
- La paleta **Grafito** está en [`identidad/paleta.md`](identidad/paleta.md).
- Logo y favicon: **Transbordo**, en [`identidad/logo.svg`](identidad/logo.svg).
- Maquetas de las rondas de diseño: https://claude.ai/artifact/369dweZto9vB66hwDca6Ny

## Orden de construcción

1. Recorrido vertical interno: el motor, el visualizador y la lección "Crear y cambiar de rama" con sus ejercicios.
2. El bloque Git completo, con toda la infraestructura y al menos un escenario por sección.
3. Lanzamiento, con GitHub y Actions como "próximamente".
