// Lector de YAML para los workflows de GitHub Actions: solo el subconjunto que usa el curso.
// Mapas por sangría, listas con «- », listas en línea ([a, b]), textos con o sin comillas,
// bloques de texto con | y >, y comentarios. Cada nodo recuerda su línea, para que los errores
// digan dónde están, como lo hace GitHub. No usa dependencias.

export type Nodo =
  | { tipo: 'mapa'; linea: number; entradas: Entrada[] }
  | { tipo: 'lista'; linea: number; items: Nodo[] }
  | { tipo: 'texto'; linea: number; valor: string | null };

export interface Entrada { clave: string; linea: number; valor: Nodo }

export class ErrorYaml extends Error {
  linea: number;
  constructor(linea: number, mensaje: string) { super(mensaje); this.linea = linea; }
}

interface Linea { sangria: number; texto: string; n: number }

/** Quita un comentario (# precedido de espacio o al inicio) que no esté dentro de comillas */
function sinComentario(t: string): string {
  let comilla: string | null = null;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comilla) { if (c === comilla) comilla = null; continue; }
    if (c === '"' || c === "'") comilla = c;
    else if (c === '#' && (i === 0 || /\s/.test(t[i - 1]))) return t.slice(0, i);
  }
  return t;
}

function lineasDe(fuente: string): { lineas: Linea[]; crudas: string[] } {
  const crudas = fuente.replace(/\r\n?/g, '\n').split('\n');
  const lineas: Linea[] = [];
  crudas.forEach((cruda, i) => {
    const sangriaTexto = /^[ \t]*/.exec(cruda)![0];
    if (sangriaTexto.includes('\t') && cruda.trim()) throw new ErrorYaml(i + 1, 'YAML no admite tabulaciones para sangrar: usa espacios.');
    const texto = sinComentario(cruda).trimEnd();
    if (!texto.trim()) return;
    lineas.push({ sangria: sangriaTexto.length, texto: texto.trim(), n: i + 1 });
  });
  return { lineas, crudas };
}

/** «clave: valor» o «clave:». La clave puede ir entre comillas. null si no es una entrada de mapa */
function partirEntrada(t: string): { clave: string; resto: string } | null {
  const m = /^("([^"]*)"|'([^']*)'|[^\s"'#:][^:]*?)\s*:(\s+(.*))?$/.exec(t) ?? /^("([^"]*)"|'([^']*)'|[^\s"'#:][^:]*?)\s*:$/.exec(t);
  if (!m) return null;
  return { clave: m[2] ?? m[3] ?? m[1], resto: (m[5] ?? '').trim() };
}

function escalar(t: string, n: number): Nodo {
  if (t.startsWith('[')) {
    if (!t.endsWith(']')) throw new ErrorYaml(n, 'Falta cerrar la lista con «]».');
    const dentro = t.slice(1, -1).trim();
    const items = dentro ? dentro.split(',').map((x) => escalar(x.trim(), n)) : [];
    return { tipo: 'lista', linea: n, items };
  }
  if (t.startsWith('{')) {
    if (t === '{}') return { tipo: 'mapa', linea: n, entradas: [] };
    throw new ErrorYaml(n, 'Los mapas en una línea ({ … }) no se usan en el curso: escribe cada clave en su línea.');
  }
  if (t.startsWith('"') || t.startsWith("'")) {
    const q = t[0];
    if (t.length < 2 || !t.endsWith(q)) throw new ErrorYaml(n, `Falta cerrar las comillas ${q}.`);
    return { tipo: 'texto', linea: n, valor: t.slice(1, -1) };
  }
  if (t === '' || t === '~' || t === 'null') return { tipo: 'texto', linea: n, valor: null };
  return { tipo: 'texto', linea: n, valor: t };
}

/** Lee un YAML y devuelve su árbol. Lanza ErrorYaml con la línea si algo no se entiende */
export function leerYaml(fuente: string): Nodo {
  const { lineas } = lineasDe(fuente);
  if (!lineas.length) return { tipo: 'mapa', linea: 1, entradas: [] };
  let i = 0;

  function bloque(sangria: number): Nodo {
    return lineas[i].texto === '-' || lineas[i].texto.startsWith('- ') ? lista(sangria) : mapa(sangria);
  }

  function hijo(padre: Linea, sangriaPadre: number): Nodo {
    // El valor de «clave:» está en las líneas siguientes, más adentro (o una lista a la misma altura)
    const sig = lineas[i];
    if (sig && sig.sangria > sangriaPadre) return bloque(sig.sangria);
    if (sig && sig.sangria === sangriaPadre && (sig.texto === '-' || sig.texto.startsWith('- '))) return lista(sangriaPadre);
    return { tipo: 'texto', linea: padre.n, valor: null };
  }

  function textoEnBloque(cab: Linea, modo: string, sangriaPadre: number): Nodo {
    const partes: string[] = [];
    const desde = cab.n;
    while (i < lineas.length && lineas[i].sangria > sangriaPadre) { partes.push(lineas[i].texto); i++; }
    const valor = modo.startsWith('>') ? partes.join(' ') : partes.join('\n');
    return { tipo: 'texto', linea: desde, valor };
  }

  function mapa(sangria: number): Nodo {
    const nodo: Nodo = { tipo: 'mapa', linea: lineas[i].n, entradas: [] };
    while (i < lineas.length) {
      const l = lineas[i];
      if (l.sangria < sangria) break;
      if (l.sangria > sangria) throw new ErrorYaml(l.n, 'Sangría inesperada: esta línea está más adentro que la anterior, sin que esa termine en «:».');
      if (l.texto === '-' || l.texto.startsWith('- ')) throw new ErrorYaml(l.n, 'Aquí se esperaba una «clave: valor», no un elemento de lista.');
      const e = partirEntrada(l.texto);
      if (!e) throw new ErrorYaml(l.n, `Falta «:» después de la clave: «${l.texto}».`);
      if (nodo.entradas.some((x) => x.clave === e.clave)) throw new ErrorYaml(l.n, `La clave «${e.clave}» está repetida.`);
      i++;
      let valor: Nodo;
      if (e.resto === '|' || e.resto === '>' || /^[|>][-+]?$/.test(e.resto)) valor = textoEnBloque(l, e.resto, sangria);
      else if (e.resto) valor = escalar(e.resto, l.n);
      else valor = hijo(l, sangria);
      nodo.entradas.push({ clave: e.clave, linea: l.n, valor });
    }
    return nodo;
  }

  function lista(sangria: number): Nodo {
    const nodo: Nodo = { tipo: 'lista', linea: lineas[i].n, items: [] };
    while (i < lineas.length) {
      const l = lineas[i];
      if (l.sangria < sangria) break;
      if (l.sangria > sangria) throw new ErrorYaml(l.n, 'Sangría inesperada dentro de la lista.');
      if (!(l.texto === '-' || l.texto.startsWith('- '))) break;
      const resto = l.texto === '-' ? '' : l.texto.slice(2);
      const dentro = resto.trimStart();
      if (!dentro) { i++; nodo.items.push(hijo(l, sangria)); continue; }
      if (partirEntrada(dentro)) {
        // «- clave: valor»: un mapa cuyo primer renglón va en la misma línea que el guion
        const col = sangria + 2 + (resto.length - dentro.length);
        lineas[i] = { sangria: col, texto: dentro, n: l.n };
        nodo.items.push(mapa(col));
        continue;
      }
      i++;
      nodo.items.push(escalar(dentro, l.n));
    }
    return nodo;
  }

  const raiz = bloque(lineas[0].sangria);
  if (i < lineas.length) throw new ErrorYaml(lineas[i].n, 'Esta línea está menos adentro que la primera del archivo.');
  return raiz;
}

/** La entrada de un mapa con esa clave */
export const entrada = (n: Nodo, clave: string): Entrada | undefined => (n.tipo === 'mapa' ? n.entradas.find((e) => e.clave === clave) : undefined);

/** Texto simple de un nodo (null si no es un texto) */
export const textoDe = (n: Nodo | undefined): string | null => (n?.tipo === 'texto' ? n.valor : null);
