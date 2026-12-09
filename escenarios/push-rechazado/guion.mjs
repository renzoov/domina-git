// Escenario «Alguien empujó antes»: ver herramientas/escenarios.mjs
// Trae un GitHub de práctica (github/recetario.git) donde Luis ya subió un commit que tú no tienes.
export const datos = {
  "titulo": "Alguien empujó antes",
  "seccion": 8,
  "seccionTitulo": "Remotos con GitHub",
  "nivel": "Medio",
  "conGithub": true,
  "resumen": "Tu push es rechazado porque Luis subió algo antes. Trae su trabajo, integra el tuyo encima y vuelve a subir, sin forzar nada.",
  "mision": "Tienes un commit nuevo (la receta de causa) que todavía no está en GitHub. Súbelo con git push. GitHub lo va a rechazar: mientras tanto, Luis subió la receta de lomo saltado. Trae su commit, deja el tuyo encima y vuelve a subir. Al final, el GitHub de práctica debe tener las dos recetas y tu main debe estar igual que el de GitHub. Nada de --force."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario de la familia');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ceviche');
  r.github();

  // Luis clona, añade el lomo y lo sube
  const luis = r.otro('luis');
  luis.autor('Luis Pérez', 'luis@ejemplo.com');
  luis.escribir('lomo.html', 'Lomo saltado\nLomo, cebolla, tomate y papas fritas');
  luis.git('add', '.'); luis.git('commit', '-q', '-m', 'Añade la receta de lomo saltado');
  luis.git('push', '-q');

  // Mientras tanto, tú añades la causa, sin saber nada de Luis
  r.escribir('causa.html', 'Causa limeña\nPapa amarilla, ají amarillo y limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de causa');
}

export function resolver(r) {
  r.git('pull', '-q', '--rebase');
  r.git('push', '-q');
}
