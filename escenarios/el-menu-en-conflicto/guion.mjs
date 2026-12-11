// Escenario «Tres ramas y un menú»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Tres ramas y un menú",
  "seccion": 4,
  "seccionTitulo": "Ramas",
  "nivel": "Medio",
  "resumen": "Fusiona dos ramas que agregaron su receta en el mismo lugar del menú, y limpia solo las ramas que ya están en main.",
  "mision": "Hay tres ramas: bebidas y postres están terminadas; experimento, todavía no. Lleva bebidas y postres a main. Las dos agregaron su receta al final del menú de index.html, así que la segunda fusión va a chocar: el menú tiene que quedar con todas las recetas. Después borra las ramas que ya fusionaste, pero no experimento: su trabajo todavía no está en main."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario de la familia\n- Ceviche\n- Causa limeña');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla y ají amarillo');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.git('switch', '-q', '-c', 'bebidas');
  r.escribir('chicha.html', 'Chicha morada\nMaíz morado, piña y canela');
  r.escribir('index.html', 'Recetario de la familia\n- Ceviche\n- Causa limeña\n- Chicha morada');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la chicha morada');
  r.git('switch', '-q', 'main');
  r.git('switch', '-q', '-c', 'postres');
  r.escribir('suspiro.html', 'Suspiro limeño\nManjar blanco y merengue');
  r.escribir('index.html', 'Recetario de la familia\n- Ceviche\n- Causa limeña\n- Suspiro limeño');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el suspiro limeño');
  r.git('switch', '-q', 'main');
  r.git('switch', '-q', '-c', 'experimento');
  r.escribir('ceviche-mango.html', 'Ceviche de mango (a prueba)');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Prueba un ceviche de mango');
  r.git('switch', '-q', 'main');
}

export function resolver(r) {
  r.git('merge', '-q', 'bebidas');
  r.gitPuedeFallar('merge', 'postres');
  r.escribir('index.html', 'Recetario de la familia\n- Ceviche\n- Causa limeña\n- Chicha morada\n- Suspiro limeño');
  r.git('add', 'index.html');
  r.git('commit', '-q', '--no-edit');
  r.git('branch', '-q', '-d', 'bebidas', 'postres');
}
