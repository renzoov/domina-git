// Escenario «El sitio que no se publica»: ver herramientas/escenarios.mjs
// Se resuelve en la cuenta de GitHub del alumno: preparar.sh crea el repositorio y comprobar.sh le pregunta a GitHub.
export const datos = {
  "titulo": "El sitio que no se publica",
  "seccion": 20,
  "seccionTitulo": "Despliegue continuo",
  "nivel": "Difícil",
  "modo": "github",
  "resumen": "El workflow Publicar falla y el sitio no existe. Encuentra lo que falta en el workflow y en la configuración del repositorio, y publica el recetario en GitHub Pages.",
  "mision": "El workflow Publicar falla, y el recetario (que está en la carpeta sitio/) no está en internet. Haz que quede publicado en GitHub Pages, en https://<tu-usuario>.github.io/domina-el-sitio-que-no-se-publica/, y que se vuelva a publicar solo con cada push a main. Falla en más de un lugar, y no todo está en el workflow."
};

export function armar(r) {
  r.escribir('sitio/index.html', '<!doctype html>\n<html lang="es">\n<meta charset="utf-8">\n<title>Recetario de la familia</title>\n<h1>Recetario de la familia</h1>\n<a href="ceviche.html">Ceviche</a>');
  r.escribir('sitio/ceviche.html', '<!doctype html>\n<html lang="es">\n<meta charset="utf-8">\n<title>Ceviche</title>\n<h1>Ceviche</h1>\n<p>Pescado fresco y jugo de limón.</p>');
  r.escribir('.github/workflows/publicar.yml', "name: Publicar\non:\n  push:\n    branches: [main]\n  workflow_dispatch:\n\npermissions:\n  contents: read\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v5\n      - uses: actions/upload-pages-artifact@v5\n\n  deploy:\n    needs: build\n    runs-on: ubuntu-latest\n    environment:\n      name: github-pages\n      url: ${{ steps.deployment.outputs.page_url }}\n    steps:\n      - id: deployment\n        uses: actions/deploy-pages@v5");
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del sitio, con su workflow');
}
