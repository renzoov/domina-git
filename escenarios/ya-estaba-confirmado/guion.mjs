// Escenario «Lo que no debía estar en la historia»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Lo que no debía estar en la historia",
  "seccion": 1,
  "seccionTitulo": "Primeros commits",
  "nivel": "Fácil",
  "resumen": "Unos borradores y los ajustes de tu editor se colaron en los commits. Haz que Git deje de seguirlos sin borrarlos de tu carpeta.",
  "mision": "En los commits se colaron la carpeta borradores/ (recetas a medio escribir) y el archivo config.local.json (los ajustes de tu editor). Haz que Git deje de seguirlos, pero sin borrarlos de tu carpeta, y que no vuelvan a aparecer en git status; tampoco ningún archivo .log, como el editor.log que ya tienes. Confirma el cambio junto con su .gitignore."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario de la familia');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.escribir('config.local.json', '{ "tema": "oscuro", "letra": 16 }');
  r.escribir('borradores/lomo.html', 'Lomo saltado (sin terminar)');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla, ají amarillo y limón');
  r.escribir('borradores/aji.html', 'Ají de gallina (falta todo)');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de causa');
  r.escribir('editor.log', 'abrí ceviche.html\nabrí causa.html');
}

export function resolver(r) {
  r.escribir('.gitignore', 'borradores/\nconfig.local.json\n*.log');
  r.git('rm', '-r', '-q', '--cached', 'borradores', 'config.local.json');
  r.git('add', '.gitignore');
  r.git('commit', '-q', '-m', 'Deja de seguir los borradores y la configuración local');
}
