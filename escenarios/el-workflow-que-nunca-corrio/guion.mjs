// Escenario «El workflow que nunca corrió»: ver herramientas/escenarios.mjs
// Se resuelve en la cuenta de GitHub del alumno: preparar.sh crea el repositorio y comprobar.sh le pregunta a GitHub.
export const datos = {
  "titulo": "El workflow que nunca corrió",
  "seccion": 16,
  "seccionTitulo": "Fundamentos de Actions",
  "nivel": "Medio",
  "modo": "github",
  "resumen": "El repositorio tiene un CI que revisa los enlaces, pero la pestaña Actions está vacía. Encuentra todo lo que lo frena y déjalo en verde.",
  "mision": "Este repositorio tiene un CI que revisa los enlaces de la portada con npm test, pero nunca corrió ni una vez: la pestaña Actions está vacía. Haz que corra en cada push a main y que pase. Tiene más de un problema, y alguno solo aparece cuando arreglas el anterior."
};

export function armar(r) {
  r.escribir('index.html', '<h1>Recetario de la familia</h1>\n<a href="ceviche.html">Ceviche</a>\n<a href="causa.html">Causa limeña</a>');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.escribir('causa-limena.html', 'Causa limeña\nPapa amarilla y ají amarillo');
  r.escribir('package.json', "{\n  \"name\": \"recetario\",\n  \"private\": true,\n  \"scripts\": {\n    \"test\": \"node prueba.mjs\"\n  }\n}");
  r.escribir('prueba.mjs', "import { readFileSync, existsSync } from 'node:fs';\n\n// Cada enlace de la portada tiene que llevar a un archivo que existe\nconst enlaces = [...readFileSync('index.html', 'utf8').matchAll(/href=\"([^\"]+)\"/g)].map((m) => m[1]);\nconst rotos = enlaces.filter((e) => !existsSync(e));\nif (rotos.length) {\n  console.error(`✗ Enlaces rotos: ${rotos.join(', ')}`);\n  process.exit(1);\n}\nconsole.log(`✓ ${enlaces.length} enlaces revisados, ninguno roto`);");
  r.escribir('.github/workflow/ci.yml', "name: CI\non:\n  push:\n    branches: [master]\n\njobs:\n  revisar:\n    runs_on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v5\n      - uses: actions/setup-node@v5\n        with:\n          node-version: 24\n      - run: npm test");
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario, con su CI');
}
