// Escenario «Una versión mal etiquetada»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Una versión mal etiquetada",
  "seccion": 13,
  "seccionTitulo": "Organizar el trabajo",
  "nivel": "Medio",
  "conGithub": true,
  "resumen": "La etiqueta v1.1 que está en GitHub quedó un commit antes de lo que debía, y falta la v1.2. Corrígelas.",
  "mision": "En el GitHub de práctica, la etiqueta v1.1 quedó un commit antes de donde debía: le falta el commit «Prepara la versión 1.1», que actualiza el CHANGELOG.md. Y nadie creó la v1.2. Deja en el GitHub de práctica la v1.0 donde está, la v1.1 en «Prepara la versión 1.1» y una etiqueta anotada v1.2 en «Prepara la versión 1.2». Nadie descargó todavía la v1.1, así que se puede mover."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario de la familia');
  r.escribir('CHANGELOG.md', '# Cambios\n\n## v1.0\n- Primera versión');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.git('tag', '-a', 'v1.0', '-m', 'Versión 1.0');
  r.escribir('suspiro.html', 'Suspiro limeño');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el suspiro limeño');
  r.escribir('suspiro.html', 'Suspiro limeño\nManjar blanco y merengue de oporto');
  r.git('commit', '-q', '-am', 'Corrige el merengue del suspiro');
  r.git('tag', '-a', 'v1.1', '-m', 'Versión 1.1');
  r.escribir('CHANGELOG.md', '# Cambios\n\n## v1.1\n- El suspiro limeño\n\n## v1.0\n- Primera versión');
  r.git('commit', '-q', '-am', 'Prepara la versión 1.1');
  r.github();
  r.git('push', '-q', 'origin', '--tags');
  r.escribir('chicha.html', 'Chicha morada');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la chicha morada');
  r.escribir('CHANGELOG.md', '# Cambios\n\n## v1.2\n- La chicha morada\n\n## v1.1\n- El suspiro limeño\n\n## v1.0\n- Primera versión');
  r.git('commit', '-q', '-am', 'Prepara la versión 1.2');
  r.git('push', '-q');
}

export function resolver(r) {
  const de = (texto) => r.git('log', '--format=%h', `--grep=${texto}`);
  r.git('tag', '-f', '-a', 'v1.1', '-m', 'Versión 1.1', de('versión 1.1'));
  r.git('push', '-q', '--force', 'origin', 'v1.1');
  r.git('tag', '-a', 'v1.2', '-m', 'Versión 1.2', de('versión 1.2'));
  r.git('push', '-q', 'origin', 'v1.2');
}
