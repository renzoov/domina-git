// Descarga «El recetario inicial»: ver herramientas/escenarios.mjs
// Un recetario con algunos commits y sin remoto, para subirlo a GitHub en la sección 8.
export const datos = {
  "tipo": "descarga",
  "titulo": "El recetario inicial",
  "seccion": 8,
  "seccionTitulo": "Remotos con GitHub",
  "nivel": "Fácil",
  "resumen": "El recetario del curso, con cinco commits y sin remoto, listo para subirlo a tu GitHub.",
  "mision": "La carpeta recetario es un repositorio de Git con cinco commits y ningún remoto.\nÚsalo en la lección «clone, remote y push -u»:\nhttps://domina-git.pages.dev/github/remotos/clone-remote-y-push\n\nAbre una terminal en esta carpeta (Git Bash en Windows), entra con  cd recetario\ny mira su historia con  git log --oneline. Los commits están firmados por\nAna García: los tuyos llevarán tu nombre."
};

export function armar(r) {
  r.escribir('index.html', '<h1>Recetario de la familia</h1>\n<ul>\n  <li><a href="ceviche.html">Ceviche</a></li>\n</ul>');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Primera versión del recetario');
  r.escribir('ceviche.html', '<h1>Ceviche</h1>\n<p>Pescado fresco, jugo de limón, cebolla morada, ají limo y sal.</p>');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ceviche');
  r.escribir('lomo.html', '<h1>Lomo saltado</h1>\n<p>Lomo en tiras, cebolla, tomate, sillao y papas fritas.</p>');
  r.escribir('index.html', '<h1>Recetario de la familia</h1>\n<ul>\n  <li><a href="ceviche.html">Ceviche</a></li>\n  <li><a href="lomo.html">Lomo saltado</a></li>\n</ul>');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de lomo saltado');
  r.escribir('.gitignore', 'notas-privadas.txt\n.DS_Store');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Ignora las notas privadas');
  r.escribir('README.md', '# Recetario de la familia\n\nLas recetas de la familia, con su historia guardada en Git.');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade el README');
}
