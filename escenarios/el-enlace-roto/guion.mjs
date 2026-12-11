// Escenario «El enlace roto»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "El enlace roto",
  "seccion": 6,
  "seccionTitulo": "Herramientas del día a día",
  "nivel": "Difícil",
  "resumen": "Un enlace de la portada lleva a una página que no existe, y hay veinte commits en medio. Encuentra con git bisect cuál lo rompió y arréglalo.",
  "mision": "El repositorio trae una prueba: bash prueba.sh revisa que cada enlace de index.html lleve a un archivo que existe. En el primer commit pasaba y hoy falla. Encuentra con git bisect el primer commit donde falla, escribe su hash en respuesta.txt (sin confirmarlo) y termina la bisección. Después arréglalo en un commit nuevo, sin sacar la receta del menú: la prueba tiene que pasar."
};

const recetas = ['Causa limeña', 'Ají de gallina', 'Lomo saltado', 'Arroz con pollo', 'Papa a la huancaína', 'Anticuchos', 'Rocoto relleno', 'Tacu tacu', 'Seco de res', 'Carapulcra', 'Olluquito', 'Chupe de camarones', 'Pachamanca', 'Juane', 'Tamales', 'Chicharrón', 'Picarones', 'Suspiro limeño', 'Mazamorra morada'];
const archivo = (nombre) => nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '-') + '.html';

export function armar(r) {
  r.escribir('prueba.sh', '#!/usr/bin/env bash\n# Pasa (sale con 0) si cada enlace de index.html lleva a un archivo que existe; si no, falla (sale con 1).\nfor f in $(grep -o \'href="[^"]*"\' index.html | cut -d\'"\' -f2); do\n  if [ ! -f "$f" ]; then echo "La prueba falla: index.html enlaza a $f, que no existe"; exit 1; fi\ndone\necho "La prueba pasa"');
  const menu = ['<h1>Recetario de la familia</h1>', '<a href="ceviche.html">Ceviche</a>'];
  r.escribir('ceviche.html', 'Ceviche');
  r.escribir('index.html', menu.join('\n'));
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Empieza el recetario');
  recetas.forEach((nombre, i) => {
    r.escribir(archivo(nombre), nombre);
    menu.push(`<a href="${archivo(nombre)}">${nombre}</a>`);
    r.escribir('index.html', menu.join('\n'));
    r.git('add', '.'); r.git('commit', '-q', '-m', `Añade ${nombre.toLowerCase()}`);
    if (i === 12) {
      r.git('mv', 'papa-a-la-huancaina.html', 'huancaina.html');
      r.git('mv', 'chupe-de-camarones.html', 'chupe.html');
      menu[menu.findIndex((l) => l.includes('chupe-de-camarones'))] = '<a href="chupe.html">Chupe de camarones</a>';
      r.escribir('index.html', menu.join('\n'));
      r.git('add', '.'); r.git('commit', '-q', '-m', 'Acorta los nombres de archivo');
    }
  });
}

export function resolver(r) {
  r.escribir('respuesta.txt', r.git('log', '--format=%h', '--grep=Acorta'));
  r.escribir('index.html', r.leer('index.html').replace('papa-a-la-huancaina.html', 'huancaina.html'));
  r.git('commit', '-q', '-am', 'Arregla el enlace a la huancaína');
}
