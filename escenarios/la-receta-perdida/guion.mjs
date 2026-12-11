// Escenario «La receta que desapareció»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "La receta que desapareció",
  "seccion": 2,
  "seccionTitulo": "Ver la historia",
  "nivel": "Medio",
  "resumen": "El tacu tacu ya no está y nadie recuerda haberlo borrado. Encuentra el commit y su autor, y recupera la receta desde la historia.",
  "mision": "La receta de tacu tacu ya no está en el recetario, y nadie se acuerda de haberla borrado. Averigua en qué commit desapareció y quién lo hizo: escribe en respuesta.txt el hash en la primera línea y el nombre del autor en la segunda (sin confirmar respuesta.txt). Después recupera la receta tal como estaba justo antes de borrarse, en tacu-tacu.html, y confírmala con el mensaje «Recupera el tacu tacu»."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario de la familia');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ceviche');
  r.autor('Luis Pérez', 'luis@ejemplo.com');
  r.escribir('tacu-tacu.html', 'Tacu tacu\nFrijoles canarios y arroz del día anterior');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el tacu tacu');
  r.autor('Ana García', 'ana@ejemplo.com');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla y ají amarillo');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de causa');
  r.autor('Luis Pérez', 'luis@ejemplo.com');
  r.escribir('tacu-tacu.html', 'Tacu tacu\nFrijoles canarios y arroz del día anterior\nSe dora en sartén y se sirve con bistec y huevo frito');
  r.git('commit', '-q', '-am', 'Mejora el tacu tacu');
  r.autor('Ana García', 'ana@ejemplo.com');
  r.escribir('aji.html', 'Ají de gallina\nGallina, ají amarillo y pan');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el ají de gallina');
  r.autor('Marta Ríos', 'marta@ejemplo.com');
  r.escribir('index.html', 'Recetario de la familia\nRecetas de la costa');
  r.borrar('tacu-tacu.html');
  r.git('add', '-A'); r.git('commit', '-q', '-m', 'Ordena las recetas');
  r.autor('Ana García', 'ana@ejemplo.com');
  r.escribir('postres.html', 'Suspiro limeño');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade los postres');
  r.autor('Luis Pérez', 'luis@ejemplo.com');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla, ají amarillo y limón');
  r.git('commit', '-q', '-am', 'Corrige la causa: le faltaba el limón');
  r.autor('Ana García', 'ana@ejemplo.com');
}

export function resolver(r) {
  const h = r.git('log', '--format=%h', '--diff-filter=D', '--', 'tacu-tacu.html');
  r.escribir('respuesta.txt', `${h}\nMarta Ríos`);
  r.escribir('tacu-tacu.html', r.git('show', `${h}~1:tacu-tacu.html`));
  r.git('add', 'tacu-tacu.html');
  r.git('commit', '-q', '-m', 'Recupera el tacu tacu');
}
