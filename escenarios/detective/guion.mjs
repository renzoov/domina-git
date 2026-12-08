// Escenario «El detective de la historia»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "El detective de la historia",
  "seccion": 2,
  "seccionTitulo": "Ver la historia",
  "nivel": "Fácil",
  "resumen": "En un recetario con muchos commits, alguien cambió el limón por lima en el ceviche. Encuentra qué commit fue.",
  "mision": "En algún commit, alguien cambió el limón por lima en el ceviche, y el mensaje no lo dice. Encuéntralo con git log, git show o git diff, y escribe su hash en un archivo respuesta.txt dentro de la carpeta recetario (por ejemplo: echo 3c7e0b2 > respuesta.txt). No hace falta confirmarlo."
};

export const objetivo = 'Ordena las recetas';

export function armar(r) {
  r.escribir('index.html', 'Recetario');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco\nJugo de limón\nCebolla morada');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ceviche');
  r.autor('Luis Pérez', 'luis@ejemplo.com');
  r.escribir('lomo.html', 'Lomo saltado\nCarne\nPapas fritas');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de lomo saltado');
  r.escribir('aji.html', 'Ají de gallina\nGallina\nAjí amarillo');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ají de gallina');
  r.autor('Ana García', 'ana@ejemplo.com');
  r.escribir('index.html', 'Recetario de la familia');
  r.git('commit', '-q', '-am', 'Mejora el título de la portada');
  r.autor('Luis Pérez', 'luis@ejemplo.com');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco\nJugo de lima\nCebolla morada');
  r.escribir('lomo.html', 'Lomo saltado\nCarne de res\nPapas fritas');
  r.git('commit', '-q', '-am', 'Ordena las recetas');
  r.autor('Ana García', 'ana@ejemplo.com');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de causa');
  r.escribir('postres.html', 'Suspiro limeño');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade los postres');
}

export function resolver(r) {
  const h = r.git('log', '--format=%h', '-S', 'limón', '--', 'ceviche.html').split('\n')[0];
  r.escribir('respuesta.txt', h);
}
