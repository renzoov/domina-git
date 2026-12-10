// Quién ejecuta cada paso del andén: tú (prompt «$»), Luis («luis $») o alguien en la web de GitHub.

export interface Quien {
  /** null: tú; 'luis': tu compañero, en su computadora; 'web': en github.com; 'editor': guardas un archivo en tu editor */
  quien: 'luis' | 'web' | 'editor' | null;
  prompt: string;
  /** El comando tal como se muestra */
  cmd: string | null;
  /** La salida que se muestra (en la web, la acción ya va en el comando) */
  salida: string;
}

export function quienDe(cmd: string | null, salida: string): Quien {
  if (!cmd) return { quien: null, prompt: '$', cmd, salida };
  // En el editor: el archivo que guardas y, debajo, su contenido
  if (cmd.startsWith('editor:')) {
    const [cab, ...resto] = cmd.split('\n');
    return { quien: 'editor', prompt: 'editor', cmd: cab.slice(7).trim(), salida: resto.join('\n').replace(/\n+$/, '') };
  }
  if (cmd.startsWith('luis:')) return { quien: 'luis', prompt: 'luis $', cmd: cmd.slice(5).trim(), salida };
  // En la web no hay comando: se muestra lo que pasó («Repositorio creado en GitHub…»)
  if (cmd.startsWith('github:')) return { quien: 'web', prompt: 'github.com', cmd: salida, salida: '' };
  return { quien: null, prompt: '$', cmd, salida };
}
