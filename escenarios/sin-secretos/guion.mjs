// Escenario «Primer commit sin secretos»: ver herramientas/escenarios.mjs
export const datos = {
  "titulo": "Primer commit sin secretos",
  "seccion": 1,
  "seccionTitulo": "Primeros commits",
  "nivel": "Fácil",
  "resumen": "Haz el primer commit de un proyecto que tiene una clave en .env y una carpeta node_modules que no deben entrar nunca.",
  "mision": "Este recetario todavía no tiene commits. Haz el primer commit con todas las recetas, pero sin el archivo .env (tiene una clave secreta) ni la carpeta node_modules/. Al terminar, git status no debe mostrar nada pendiente."
};

export function armar(r) {
  r.escribir('index.html', '<h1>Recetario de la familia</h1>');
  r.escribir('ceviche.html', '<h1>Ceviche</h1>\n<p>Pescado, limón, cebolla y ají.</p>');
  r.escribir('lomo.html', '<h1>Lomo saltado</h1>');
  r.escribir('.env', 'CLAVE_API=no-la-subas-a-ningun-lado-123');
  r.escribir('node_modules/servidor/index.js', 'console.log("dependencia descargada");');
}

export function resolver(r) {
  r.escribir('.gitignore', '.env\nnode_modules/');
  r.git('add', '.');
  r.git('commit', '-q', '-m', 'Primera versión del recetario');
}
