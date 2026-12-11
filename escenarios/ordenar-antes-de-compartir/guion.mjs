// Escenario «Ordena la rama antes de pedir revisión»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Ordena la rama antes de pedir revisión",
  "seccion": 5,
  "seccionTitulo": "Reescribir la historia",
  "nivel": "Difícil",
  "resumen": "Pon una rama al día con main, mete un arreglo dentro del commit que corrige y cambia un mensaje con errata, todo en un rebase.",
  "mision": "Antes de pedirle a Luis que revise la rama bebidas, ordénala: que parta del main de hoy (main recibió la causa mientras tanto); que el commit «arregla la chicha» quede dentro del commit de la chicha; y que «Añade la limonda» diga «Añade la limonada». Tienen que quedar tres commits, en este orden: la chicha, la limonada y el pisco sour. main no se toca."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario de la familia');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.git('switch', '-q', '-c', 'bebidas');
  r.escribir('chicha.html', 'Chicha morada\nMaíz morado, piña y canela');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la chicha morada');
  r.escribir('limonada.html', 'Limonada\nLimón, agua y azúcar');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la limonda');
  r.escribir('chicha.html', 'Chicha morada\nMaíz morado, piña, canela y clavo de olor');
  r.git('commit', '-q', '-am', 'arregla la chicha');
  r.escribir('pisco.html', 'Pisco sour\nPisco, limón, jarabe y clara de huevo');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el pisco sour');
  r.git('switch', '-q', 'main');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla y ají amarillo');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de causa');
  r.git('switch', '-q', 'bebidas');
}

export function resolver(r) {
  // El resultado de un git rebase -i main con fixup y reword, armado commit por commit
  r.git('reset', '-q', '--hard', 'main');
  r.escribir('chicha.html', 'Chicha morada\nMaíz morado, piña, canela y clavo de olor');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la chicha morada');
  r.escribir('limonada.html', 'Limonada\nLimón, agua y azúcar');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la limonada');
  r.escribir('pisco.html', 'Pisco sour\nPisco, limón, jarabe y clara de huevo');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el pisco sour');
}
