// Escenario «Rescate con reflog»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Rescate con reflog",
  "seccion": 3,
  "seccionTitulo": "Deshacer sin miedo",
  "nivel": "Medio",
  "resumen": "Alguien hizo git reset --hard y los postres desaparecieron; después hubo otro commit. Recupéralos sin perder nada.",
  "mision": "Alguien hizo git reset --hard HEAD~2 y los dos commits de postres desaparecieron de main. Después se confirmó una portada nueva. Trae de vuelta los postres a main sin perder la portada nueva."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.escribir('ceviche.html', 'Ceviche con limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ceviche');
  r.escribir('postres.html', 'Suspiro limeño');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el suspiro limeño');
  r.escribir('postres.html', 'Suspiro limeño\nMazamorra morada');
  r.git('commit', '-q', '-am', 'Añade la mazamorra morada');
  r.git('reset', '-q', '--hard', 'HEAD~2');
  r.escribir('index.html', 'Recetario de la familia');
  r.git('commit', '-q', '-am', 'Estrena la portada nueva');
}

export function resolver(r) {
  const perdidos = r.git('log', '-g', '--format=%H %s').split('\n');
  const de = (texto) => perdidos.find((l) => l.includes(texto)).split(' ')[0];
  r.git('cherry-pick', de('suspiro'), de('mazamorra'));
}
