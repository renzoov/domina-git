// Escenario «Lo que el workflow necesita»: ver herramientas/escenarios.mjs
// Se resuelve en la cuenta de GitHub del alumno: preparar.sh crea el repositorio y comprobar.sh le pregunta a GitHub.
export const datos = {
  "titulo": "Lo que el workflow necesita",
  "seccion": 18,
  "seccionTitulo": "Datos y secretos",
  "nivel": "Medio",
  "modo": "github",
  "resumen": "Un workflow falla tres veces seguidas: le falta una variable, un secret y un permiso. Dáselos sin escribir la clave en ningún archivo.",
  "mision": "El workflow Revisión falla. Necesita tres cosas: una variable de configuración CIUDAD (la ciudad que quieras), un secret CLAVE_RECETARIO (cualquier valor, pero que no aparezca en ningún archivo del repositorio) y el permiso que le hace falta al GITHUB_TOKEN para etiquetar el issue #1; solo ese, nada de write-all. Cuando lo tengas, haz que vuelva a correr y que pase."
};

export function armar(r) {
  r.escribir('index.html', '<h1>Recetario de la familia</h1>');
  r.escribir('.github/workflows/revision.yml', "name: Revisión\non:\n  push:\n    branches: [main]\n  workflow_dispatch:\n\npermissions:\n  contents: read\n\njobs:\n  revisar:\n    runs-on: ubuntu-latest\n    steps:\n      - name: La ciudad del recetario\n        run: |\n          test -n \"$CIUDAD\" || { echo \"::error::Falta la variable CIUDAD\"; exit 1; }\n          echo \"Recetas de $CIUDAD\"\n        env:\n          CIUDAD: ${{ vars.CIUDAD }}\n      - name: La clave del recetario\n        run: test -n \"$CLAVE\" || { echo \"::error::Falta el secret CLAVE_RECETARIO\"; exit 1; }\n        env:\n          CLAVE: ${{ secrets.CLAVE_RECETARIO }}\n      - name: Marca el issue como revisado\n        run: gh issue edit 1 --add-label revisado\n        env:\n          GH_TOKEN: ${{ github.token }}\n          GH_REPO: ${{ github.repository }}");
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario, con su revisión');
}
