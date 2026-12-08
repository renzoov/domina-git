// Escenario «Limpia la rama antes de compartirla»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Limpia la rama antes de compartirla",
  "seccion": 5,
  "seccionTitulo": "Reescribir la historia",
  "nivel": "Medio",
  "resumen": "Una rama con cuatro commits desordenados («wip», «sigue»…). Déjala en un solo commit con un buen mensaje, sin cambiar los archivos.",
  "mision": "La rama postres tiene cuatro commits desordenados («wip», «sigue», «arregla typo», «ahora sí»). Antes de compartirla, déjala en un solo commit encima de main con el mensaje «Añade la página de postres». Los archivos deben quedar exactamente como están ahora (la etiqueta original marca cómo están)."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.escribir('ceviche.html', 'Ceviche con limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ceviche');
  r.git('switch', '-q', '-c', 'postres');
  r.escribir('postres.html', 'Suspiro');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'wip');
  r.escribir('postres.html', 'Suspiro limeño\nMazamora morada');
  r.git('commit', '-q', '-am', 'sigue');
  r.escribir('postres.html', 'Suspiro limeño\nMazamorra morada');
  r.git('commit', '-q', '-am', 'arregla typo');
  r.escribir('postres.html', 'Suspiro limeño\nMazamorra morada\nArroz con leche');
  r.escribir('index.html', 'Recetario\n<a href="postres.html">Postres</a>');
  r.git('commit', '-q', '-am', 'ahora sí');
  r.git('tag', 'original');
}

export function resolver(r) {
  r.git('reset', '-q', '--soft', 'main');
  r.git('commit', '-q', '-m', 'Añade la página de postres');
}
