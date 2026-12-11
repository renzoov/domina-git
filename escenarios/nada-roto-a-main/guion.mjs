// Escenario «Que nada roto llegue a main»: ver herramientas/escenarios.mjs
// Se resuelve en la cuenta de GitHub del alumno: preparar.sh crea el repositorio y comprobar.sh le pregunta a GitHub.
export const datos = {
  "titulo": "Que nada roto llegue a main",
  "seccion": 19,
  "seccionTitulo": "Integración continua",
  "nivel": "Difícil",
  "modo": "github",
  "resumen": "Un PR con un enlace roto está listo para fusionarse y nada lo impide. Protege main con un ruleset que exija el check, arregla el PR y fusiónalo.",
  "mision": "El PR #1 agrega la limonada, pero su check enlaces falla, y nada impide fusionarlo. Primero protege main con un ruleset que exija pasar por un pull request y que el check enlaces pase. Después arregla el PR #1 (en su misma rama, limonada) y fusiónalo con squash."
};

export function armar(r) {
  r.escribir('index.html', '<h1>Recetario de la familia</h1>\n<a href="ceviche.html">Ceviche</a>');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.escribir('package.json', "{\n  \"name\": \"recetario\",\n  \"private\": true,\n  \"scripts\": {\n    \"test\": \"node prueba.mjs\"\n  }\n}");
  r.escribir('prueba.mjs', "import { readFileSync, existsSync } from 'node:fs';\n\n// Cada enlace de la portada tiene que llevar a un archivo que existe\nconst enlaces = [...readFileSync('index.html', 'utf8').matchAll(/href=\"([^\"]+)\"/g)].map((m) => m[1]);\nconst rotos = enlaces.filter((e) => !existsSync(e));\nif (rotos.length) {\n  console.error(`✗ Enlaces rotos: ${rotos.join(', ')}`);\n  process.exit(1);\n}\nconsole.log(`✓ ${enlaces.length} enlaces revisados, ninguno roto`);");
  r.escribir('.github/workflows/ci.yml', "name: CI\non:\n  pull_request:\n  push:\n    branches: [main]\n\njobs:\n  enlaces:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v5\n      - uses: actions/setup-node@v5\n        with:\n          node-version: 24\n      - run: npm test");
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario, con su CI');
  r.git('switch', '-q', '-c', 'limonada');
  r.escribir('limonada.html', 'Limonada\nLimón, agua y azúcar');
  r.escribir('index.html', '<h1>Recetario de la familia</h1>\n<a href="ceviche.html">Ceviche</a>\n<a href="limonda.html">Limonada</a>');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Agrega la limonada');
  r.git('switch', '-q', 'main');
}
