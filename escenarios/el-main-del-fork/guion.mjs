// Escenario «Commits en el main de tu fork»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Commits en el main de tu fork",
  "seccion": 12,
  "seccionTitulo": "Colaborar en repos ajenos",
  "nivel": "Difícil",
  "conGithub": true,
  "resumen": "Trabajaste directo en el main de tu fork y lo subiste. Pasa esos commits a una rama sobre el original al día y deja tu main igual que el del original.",
  "mision": "Hiciste dos commits (la causa y los tamales) directo en el main de tu fork y los subiste. Para proponerlos al proyecto original necesitas una rama: llévalos a una rama causa-y-tamales que parta del main actual del original (Luis le agregó un commit), deja el main de tu fork igual que el del original y sube las dos cosas a tu fork, sin perder nada. Los remotos ya están: origin es tu fork (github/recetario.git) y upstream, el original (github/original.git)."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario de la comunidad');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.bare('original', 'upstream');
  r.github();
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla y ají amarillo');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la causa limeña');
  r.escribir('tamales.html', 'Tamales\nMaíz, cerdo y hoja de plátano');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade los tamales');
  r.git('push', '-q', 'origin', 'main');
  // Luis mantiene el original y le agrega un commit
  const luis = r.otro('luis', 'original');
  luis.autor('Luis Pérez', 'luis@ejemplo.com');
  luis.escribir('index.html', 'Recetario de la comunidad\nOrdenado por regiones');
  luis.git('commit', '-q', '-am', 'Ordena la portada por regiones');
  luis.git('push', '-q');
}

export function resolver(r) {
  r.git('fetch', '-q', 'upstream');
  r.git('branch', 'causa-y-tamales');
  r.git('rebase', '-q', 'upstream/main', 'causa-y-tamales');
  r.git('switch', '-q', 'main');
  r.git('reset', '-q', '--hard', 'upstream/main');
  r.git('push', '-q', '--force-with-lease', 'origin', 'main');
  r.git('push', '-q', '-u', 'origin', 'causa-y-tamales');
}
