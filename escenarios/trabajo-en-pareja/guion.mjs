// Escenario «Una rama compartida con Luis»: ver herramientas/escenarios.mjs
// Trae un GitHub de práctica (github/recetario.git) donde Luis ya subió un commit que tú no tienes.
export const datos = {
  "titulo": "Una rama compartida con Luis",
  "seccion": 8,
  "seccionTitulo": "Remotos con GitHub",
  "nivel": "Medio",
  "conGithub": true,
  "resumen": "Tú y Luis suben commits a la misma rama. Integra lo suyo sin commits de fusión y publica una rama nueva que GitHub todavía no conoce.",
  "mision": "Trabajas con Luis en la rama postres. Tienes dos commits sin subir (los picarones y los alfajores), y Luis subió el arroz con leche a la misma rama. Además empezaste la rama bebidas, que GitHub todavía no conoce. Al final, el GitHub de práctica debe tener postres con los tres postres en una sola línea (sin commit de fusión) y la rama bebidas; y tus dos ramas tienen que estar en pareja con las de GitHub e iguales a ellas. Nada de --force."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario de la familia');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco y jugo de limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.github();
  r.git('switch', '-q', '-c', 'postres');
  r.escribir('suspiro.html', 'Suspiro limeño');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Empieza los postres con el suspiro');
  r.git('push', '-q', '-u', 'origin', 'postres');

  // Luis trabaja en la misma rama y sube lo suyo
  const luis = r.otro('luis');
  luis.autor('Luis Pérez', 'luis@ejemplo.com');
  luis.git('switch', '-q', 'postres');
  luis.escribir('arroz-con-leche.html', 'Arroz con leche\nArroz, leche, canela y clavo');
  luis.git('add', '.'); luis.git('commit', '-q', '-m', 'Añade el arroz con leche');
  luis.git('push', '-q');

  // Mientras tanto, tú sigues sin saber nada
  r.escribir('picarones.html', 'Picarones\nZapallo, camote y miel de chancaca');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade los picarones');
  r.escribir('alfajores.html', 'Alfajores\nMaicena y manjar blanco');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade los alfajores');
  r.git('switch', '-q', '-c', 'bebidas', 'main');
  r.escribir('chicha.html', 'Chicha morada\nMaíz morado, piña y canela');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la chicha morada');
  r.git('switch', '-q', 'postres');
}

export function resolver(r) {
  r.git('pull', '-q', '--rebase');
  r.git('push', '-q');
  r.git('push', '-q', '-u', 'origin', 'bebidas');
}
