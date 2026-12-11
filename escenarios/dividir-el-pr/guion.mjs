// Escenario «Un PR demasiado grande»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Un PR demasiado grande",
  "seccion": 11,
  "seccionTitulo": "Pull requests",
  "nivel": "Medio",
  "conGithub": true,
  "resumen": "Luis te pide separar un PR que mezcla dos cambios. Arma dos ramas nuevas desde main, súbelas y retira la vieja, con main protegida.",
  "mision": "Tu PR de la rama cambios mezcla dos cosas: los postres (el suspiro y la mazamorra) y unos arreglos de la portada. Luis te pide separarlo en dos PR. Crea las ramas postres y portada desde main, cada una solo con sus dos commits, súbelas al GitHub de práctica y borra de ahí la rama cambios (así su PR se cierra). main está protegida con un ruleset: no se puede subir nada directo a ella."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario\n<p>Las recetas de la casa</p>');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.github();
  r.regla('main');
  r.git('switch', '-q', '-c', 'cambios');
  r.escribir('suspiro.html', 'Suspiro limeño\nManjar blanco y merengue');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el suspiro limeño');
  r.escribir('index.html', 'Recetario de la familia\n<p>Las recetas de la casa</p>');
  r.git('commit', '-q', '-am', 'Corrige el título de la portada');
  r.escribir('mazamorra.html', 'Mazamorra morada\nMaíz morado, piña y canela');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la mazamorra morada');
  r.escribir('index.html', 'Recetario de la familia\n<p>Las recetas de la casa</p>\n<footer>Hecho en casa</footer>');
  r.git('commit', '-q', '-am', 'Agrega un pie a la portada');
  r.git('push', '-q', '-u', 'origin', 'cambios');
}

export function resolver(r) {
  const de = (texto) => r.git('log', '--format=%h', `--grep=${texto}`, 'cambios');
  r.git('switch', '-q', '-c', 'postres', 'main');
  r.git('cherry-pick', de('suspiro'), de('mazamorra'));
  r.git('push', '-q', '-u', 'origin', 'postres');
  r.git('switch', '-q', '-c', 'portada', 'main');
  r.git('cherry-pick', de('título'), de('pie'));
  r.git('push', '-q', '-u', 'origin', 'portada');
  r.git('push', '-q', 'origin', '--delete', 'cambios');
}
