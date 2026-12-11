// Escenario «La bandeja de issues»: ver herramientas/escenarios.mjs
// Se resuelve en la cuenta de GitHub del alumno: preparar.sh crea el repositorio y comprobar.sh le pregunta a GitHub.
export const datos = {
  "titulo": "La bandeja de issues",
  "seccion": 10,
  "seccionTitulo": "Issues",
  "nivel": "Fácil",
  "modo": "github",
  "resumen": "Llegaron cinco issues de verdad a tu repositorio: un error, una mejora, un duplicado, una pregunta y un pedido. Ordénalos y cierra el error con un commit.",
  "mision": "Llegaron cinco issues al recetario. Ordénalos: el #4 es un error: ponle la etiqueta bug y arréglalo con un commit en main que lo cierre solo. El #5 es una mejora: ponle la etiqueta enhancement y déjalo abierto. El #2 repite al #1: ciérralo sin completar (como duplicado o como not planned), con un comentario que diga «Duplicado de #1». El #3 es una pregunta: respóndela con un comentario y ciérrala como not planned. El #1 se queda abierto, asignado a ti."
};

export function armar(r) {
  r.escribir('index.html', '<h1>Recetario de la familia</h1>\n<a href="cevche.html">Ceviche</a>\n<a href="causa.html">Causa limeña</a>');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla y ají amarillo');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
}
