// Escenario «El bug escondido»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "El bug escondido",
  "seccion": 6,
  "seccionTitulo": "Herramientas del día a día",
  "nivel": "Difícil",
  "resumen": "Una prueba que antes pasaba ahora falla, y hay veinte commits en medio. Encuentra con git bisect el primero que la rompió.",
  "mision": "El repositorio trae una prueba: bash prueba.sh. En el primer commit pasaba y hoy falla. Encuentra con git bisect el primer commit donde falla, escribe su hash en respuesta.txt (dentro de recetario, sin confirmarlo) y termina la bisección con git bisect reset."
};

const recetas = ['Causa limeña', 'Ají de gallina', 'Lomo saltado', 'Arroz con pollo', 'Papa a la huancaína', 'Anticuchos', 'Rocoto relleno', 'Tacu tacu', 'Seco de res', 'Carapulcra', 'Olluquito', 'Chupe de camarones', 'Pachamanca', 'Juane', 'Tamales', 'Chicharrón', 'Picarones', 'Suspiro limeño', 'Mazamorra morada'];

export function armar(r) {
  r.escribir('prueba.sh', '#!/usr/bin/env bash\n# Pasa (sale con 0) si el ceviche lleva limón; falla (sale con 1) si no.\nif grep -q "Ceviche: pescado y limón" recetas.txt; then echo "La prueba pasa"; exit 0; fi\necho "La prueba falla: el ceviche ya no lleva limón"; exit 1');
  let lista = ['Ceviche: pescado y limón'];
  r.escribir('recetas.txt', lista.join('\n'));
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Empieza la lista de recetas');
  recetas.forEach((nombre, i) => {
    lista.push(`${nombre}: ver receta`);
    if (i === 11) lista = lista.map((l) => l.replace('pescado y limón', 'pescado y naranja agria'));
    r.escribir('recetas.txt', lista.join('\n'));
    r.git('commit', '-q', '-am', i === 11 ? 'Reordena las recetas de la costa' : `Añade ${nombre.toLowerCase()}`);
  });
}

export function resolver(r) {
  const h = r.git('log', '--format=%h', '-S', 'pescado y limón', 'main').split('\n')[0];
  r.escribir('respuesta.txt', h);
}
