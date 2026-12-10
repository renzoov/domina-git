// «Hacer push» de la misión con editor: guardar el archivo, commit y push, como lo harías tú.
// Lo usan el componente (al compilar, para comprobar la solución) y el navegador.
import { ejecutar, type Repo } from './motor.ts';

export interface Subida { repo: Repo; salida: string; error: boolean }

export function subirArchivo(repo: Repo, archivo: string, texto: string, mensaje: string): Subida {
  const msj = mensaje.trim().replace(/"/g, "'") || 'Actualiza el workflow';
  const lineas = [`editor: ${archivo}\n${texto}`, `git add ${archivo}`, `git commit -m "${msj}"`, 'git push'];
  const salidas: string[] = [];
  let actual = repo;
  for (const l of lineas) {
    const r = ejecutar(actual, l);
    if (!l.startsWith('editor:')) salidas.push(`$ ${l}`, ...(r.salida ? [r.salida] : []));
    if (r.error) return { repo, salida: salidas.join('\n'), error: true };
    actual = r.repo;
  }
  return { repo: actual, salida: salidas.join('\n'), error: false };
}
