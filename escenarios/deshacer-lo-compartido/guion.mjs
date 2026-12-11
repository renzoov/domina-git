// Escenario «Dos errores en una historia compartida»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Dos errores en una historia compartida",
  "seccion": 3,
  "seccionTitulo": "Deshacer sin miedo",
  "nivel": "Medio",
  "resumen": "Dos commits del medio rompieron el recetario, y la historia ya la tiene Luis. Deshazlos sin reescribir nada.",
  "mision": "Luis ya tiene esta historia en su computadora, así que no se puede reescribir. Hay dos errores en el medio: un commit cambió el limón por vinagre en las recetas, y otro borró la receta de causa por error. Deshaz los dos sin tocar los commits que ya existen: el suspiro limeño y la portada nueva, que llegaron después, se quedan."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ceviche');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla, ají amarillo y limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de causa');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de vinagre');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla, ají amarillo y vinagre');
  r.git('commit', '-q', '-am', 'Cambia el limón por vinagre');
  r.escribir('postres.html', 'Suspiro limeño');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el suspiro limeño');
  r.git('rm', '-q', 'causa.html'); r.git('commit', '-q', '-m', 'Quita archivos que sobran');
  r.escribir('index.html', 'Recetario de la familia');
  r.git('commit', '-q', '-am', 'Estrena la portada nueva');
}

export function resolver(r) {
  const de = (texto) => r.git('log', '--format=%h', `--grep=${texto}`);
  r.git('revert', '--no-edit', de('Quita archivos'));
  r.git('revert', '--no-edit', de('vinagre'));
}
