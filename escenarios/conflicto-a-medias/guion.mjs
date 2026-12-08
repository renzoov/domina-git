// Escenario «Una fusión a medias»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Una fusión a medias",
  "seccion": 4,
  "seccionTitulo": "Ramas",
  "nivel": "Medio",
  "resumen": "Te dejaron una fusión con conflicto sin terminar. Resuélvela quedándote con los cambios de las dos ramas.",
  "mision": "Alguien empezó a fusionar la rama picante en main, apareció un conflicto en ceviche.html y lo dejó así. Termina la fusión: el ceviche debe llevar la cebolla (de main) y el ají (de picante), sin marcas de conflicto."
};

export function armar(r) {
  r.escribir('index.html', 'Recetario');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco\nJugo de limón');
  r.git('add', '.'); r.git('commit', '-q', '-m', 'Añade la receta de ceviche');
  r.git('switch', '-q', '-c', 'picante');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco\nJugo de limón y ají limo');
  r.git('commit', '-q', '-am', 'Añade ají al ceviche');
  r.git('switch', '-q', 'main');
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco\nJugo de limón y cebolla morada');
  r.git('commit', '-q', '-am', 'Añade cebolla al ceviche');
  r.gitPuedeFallar('merge', 'picante');
}

export function resolver(r) {
  r.escribir('ceviche.html', 'Ceviche\nPescado fresco\nJugo de limón, cebolla morada y ají limo');
  r.git('add', 'ceviche.html');
  r.git('commit', '-q', '--no-edit');
}
