// Escenario «En Linux pasa, en Windows no»: ver herramientas/escenarios.mjs
// Se resuelve en la cuenta de GitHub del alumno: preparar.sh crea el repositorio y comprobar.sh le pregunta a GitHub.
export const datos = {
  "titulo": "En Linux pasa, en Windows no",
  "seccion": 17,
  "seccionTitulo": "Disparadores y control",
  "nivel": "Medio",
  "modo": "github",
  "resumen": "Luis usa Windows y la prueba le falla. Haz que el CI pruebe en Linux y en Windows con una matriz, y arregla lo que falle.",
  "mision": "Luis usa Windows y dice que npm test le falla, aunque el CI (que corre en Linux) pasa. Haz que el CI pruebe en ubuntu-latest y en windows-latest con una matriz, y arregla lo que haga falta para que pase en los dos."
};

export function armar(r) {
  r.escribir('index.html', '<h1>Recetario de la familia</h1>\n<a href="recetas/ceviche.html">Ceviche</a>\n<a href="recetas/causa.html">Causa limeña</a>');
  r.escribir('recetas/ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.escribir('recetas/causa.html', 'Causa limeña\nPapa amarilla y ají amarillo');
  r.escribir('package.json', "{\n  \"name\": \"recetario\",\n  \"private\": true,\n  \"scripts\": {\n    \"test\": \"node prueba.mjs\"\n  }\n}");
  r.escribir('prueba.mjs', "import { readFileSync, readdirSync } from 'node:fs';\nimport { join } from 'node:path';\n\n// Cada receta de la carpeta recetas/ tiene que estar en el menú de la portada\nconst portada = readFileSync('index.html', 'utf8');\nconst recetas = readdirSync('recetas').map((archivo) => join('recetas', archivo));\nconst faltan = recetas.filter((ruta) => !portada.includes(`href=\"${ruta}\"`));\nif (faltan.length) {\n  console.error(`✗ Faltan en el menú: ${faltan.join(', ')}`);\n  process.exit(1);\n}\nconsole.log(`✓ Las ${recetas.length} recetas están en el menú`);");
  r.escribir('.github/workflows/ci.yml', "name: CI\non:\n  push:\n    branches: [main]\n\njobs:\n  probar:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v5\n      - uses: actions/setup-node@v5\n        with:\n          node-version: 24\n      - run: npm test");
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario, con su CI');
}
