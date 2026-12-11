// Expresiones de GitHub Actions: lo que va dentro de ${{ … }} y en los «if».
// Literales, contextos (github.ref, matrix.node, needs.build.outputs.x…), comparaciones
// (los textos se comparan sin distinguir mayúsculas, como en GitHub), && || !, paréntesis y las
// funciones más usadas. No usa eval.

export type Valor = string | number | boolean | null | Valor[] | { [k: string]: Valor };

export class ErrorExpresion extends Error {}

/** Los contextos que existen. Usar otro nombre es un error al leer el workflow, como en GitHub */
export const CONTEXTOS = ['github', 'env', 'vars', 'secrets', 'matrix', 'strategy', 'steps', 'needs', 'inputs', 'runner', 'job', 'jobs'];
const FUNCIONES = ['success', 'failure', 'always', 'cancelled', 'contains', 'startsWith', 'endsWith', 'format', 'join', 'toJSON', 'fromJSON', 'hashFiles'];

type Token = { t: 'num'; v: number } | { t: 'txt'; v: string } | { t: 'id'; v: string } | { t: 'op'; v: string };

function tokens(s: string): Token[] {
  const r: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "'") {
      let v = '';
      i++;
      for (;;) {
        if (i >= s.length) throw new ErrorExpresion('Falta cerrar un texto con comilla simple (en las expresiones, los textos van entre comillas simples).');
        if (s[i] === "'") { if (s[i + 1] === "'") { v += "'"; i += 2; continue; } i++; break; }
        v += s[i++];
      }
      r.push({ t: 'txt', v });
      continue;
    }
    if (c === '"') throw new ErrorExpresion('En las expresiones, los textos van entre comillas simples: \'así\', no "así".');
    const op = /^(==|!=|<=|>=|&&|\|\||[<>!().,[\]*])/.exec(s.slice(i));
    if (op) { r.push({ t: 'op', v: op[1] }); i += op[1].length; continue; }
    const num = /^-?\d+(\.\d+)?/.exec(s.slice(i));
    if (num) { r.push({ t: 'num', v: Number(num[0]) }); i += num[0].length; continue; }
    const id = /^[A-Za-z_][\w-]*/.exec(s.slice(i));
    if (id) { r.push({ t: 'id', v: id[0] }); i += id[0].length; continue; }
    throw new ErrorExpresion(`No se entiende «${c}» en la expresión.`);
  }
  return r;
}

type Arbol =
  | { k: 'lit'; v: Valor }
  | { k: 'ruta'; base: string; partes: (string | Arbol)[] }
  | { k: 'fn'; nombre: string; args: Arbol[] }
  | { k: 'no'; a: Arbol }
  | { k: 'bin'; op: string; a: Arbol; b: Arbol };

function analizar(s: string): Arbol {
  const tk = tokens(s);
  let i = 0;
  const ver = () => tk[i];
  const es = (v: string) => tk[i]?.t === 'op' && tk[i].v === v;
  const pedir = (v: string) => { if (!es(v)) throw new ErrorExpresion(`Se esperaba «${v}» en la expresión.`); i++; };
  const o = (): Arbol => { let a = y(); while (es('||')) { i++; a = { k: 'bin', op: '||', a, b: y() }; } return a; };
  const y = (): Arbol => { let a = igual(); while (es('&&')) { i++; a = { k: 'bin', op: '&&', a, b: igual() }; } return a; };
  const igual = (): Arbol => {
    let a = unario();
    while (['==', '!=', '<', '>', '<=', '>='].some(es)) { const op = (tk[i++] as { v: string }).v; a = { k: 'bin', op, a, b: unario() }; }
    return a;
  };
  const unario = (): Arbol => (es('!') ? (i++, { k: 'no', a: unario() }) : primario());
  const primario = (): Arbol => {
    const x = ver();
    if (!x) throw new ErrorExpresion('La expresión está incompleta.');
    if (x.t === 'op' && x.v === '(') { i++; const a = o(); pedir(')'); return a; }
    i++;
    if (x.t === 'num') return { k: 'lit', v: x.v };
    if (x.t === 'txt') return { k: 'lit', v: x.v };
    if (x.t !== 'id') throw new ErrorExpresion(`No se esperaba «${x.v}» en la expresión.`);
    if (x.v === 'true' || x.v === 'false') return { k: 'lit', v: x.v === 'true' };
    if (x.v === 'null') return { k: 'lit', v: null };
    if (es('(')) {
      i++;
      if (!FUNCIONES.includes(x.v)) throw new ErrorExpresion(`Unrecognized function: '${x.v}'.`);
      const args: Arbol[] = [];
      if (!es(')')) { args.push(o()); while (es(',')) { i++; args.push(o()); } }
      pedir(')');
      return { k: 'fn', nombre: x.v, args };
    }
    if (!CONTEXTOS.includes(x.v)) throw new ErrorExpresion(`Unrecognized named-value: '${x.v}'.`);
    const partes: (string | Arbol)[] = [];
    for (;;) {
      if (es('.')) {
        i++;
        const p = ver();
        if (p?.t === 'id') { partes.push(p.v); i++; } else if (p?.t === 'op' && p.v === '*') { partes.push('*'); i++; } else throw new ErrorExpresion('Después de «.» va un nombre.');
      } else if (es('[')) { i++; partes.push(o()); pedir(']'); } else break;
    }
    return { k: 'ruta', base: x.v, partes };
  };
  const a = o();
  if (i < tk.length) throw new ErrorExpresion(`Sobra «${(tk[i] as { v: unknown }).v}» al final de la expresión.`);
  return a;
}

/** Lo que la expresión necesita saber al evaluarse */
export interface Entorno {
  contextos: Record<string, Valor>;
  /** Estado del job hasta aquí: para success(), failure()… */
  fallo?: boolean;
  hashFiles?: (patrones: string[]) => string;
}

export const aTexto = (v: Valor | undefined): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
};
export const verdadero = (v: Valor | undefined) => !(v === false || v === 0 || v === '' || v === null || v === undefined);

function comparar(a: Valor, b: Valor): number {
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0;
  const na = typeof a === 'number' ? a : Number(a === null ? 0 : a);
  const nb = typeof b === 'number' ? b : Number(b === null ? 0 : b);
  if (Number.isNaN(na) || Number.isNaN(nb)) return aTexto(a) === aTexto(b) ? 0 : NaN;
  return na - nb;
}

function evaluarArbol(n: Arbol, e: Entorno): Valor {
  switch (n.k) {
    case 'lit': return n.v;
    case 'no': return !verdadero(evaluarArbol(n.a, e));
    case 'bin': {
      if (n.op === '&&') { const a = evaluarArbol(n.a, e); return verdadero(a) ? evaluarArbol(n.b, e) : a; }
      if (n.op === '||') { const a = evaluarArbol(n.a, e); return verdadero(a) ? a : evaluarArbol(n.b, e); }
      const c = comparar(evaluarArbol(n.a, e), evaluarArbol(n.b, e));
      return { '==': c === 0, '!=': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[n.op]!;
    }
    case 'ruta': {
      let v: Valor | undefined = e.contextos[n.base] ?? null;
      for (const p of n.partes) {
        const clave = typeof p === 'string' ? p : aTexto(evaluarArbol(p, e));
        if (v && typeof v === 'object' && !Array.isArray(v)) v = (v as Record<string, Valor>)[clave] ?? null;
        else if (Array.isArray(v)) v = v[Number(clave)] ?? null;
        else v = null;
      }
      return v ?? null;
    }
    case 'fn': {
      const a = n.args.map((x) => evaluarArbol(x, e));
      switch (n.nombre) {
        case 'success': return !e.fallo;
        case 'failure': return Boolean(e.fallo);
        case 'always': return true;
        case 'cancelled': return false;
        case 'contains': return Array.isArray(a[0]) ? a[0].some((x) => comparar(x, a[1]) === 0) : aTexto(a[0]).toLowerCase().includes(aTexto(a[1]).toLowerCase());
        case 'startsWith': return aTexto(a[0]).toLowerCase().startsWith(aTexto(a[1]).toLowerCase());
        case 'endsWith': return aTexto(a[0]).toLowerCase().endsWith(aTexto(a[1]).toLowerCase());
        case 'format': return aTexto(a[0]).replace(/\{(\d+)\}/g, (_, k) => aTexto(a[Number(k) + 1]));
        case 'join': return Array.isArray(a[0]) ? a[0].map(aTexto).join(a.length > 1 ? aTexto(a[1]) : ',') : aTexto(a[0]);
        case 'toJSON': return JSON.stringify(a[0], null, 2);
        case 'fromJSON': try { return JSON.parse(aTexto(a[0])) as Valor; } catch { return null; }
        case 'hashFiles': return e.hashFiles ? e.hashFiles(a.map(aTexto)) : '';
      }
      return null;
    }
  }
}

/** Evalúa una expresión (sin ${{ }}) */
export function evaluar(expr: string, e: Entorno): Valor {
  return evaluarArbol(analizar(expr), e);
}

/** Reemplaza cada ${{ … }} de un texto por su valor */
export function interpolar(t: string, e: Entorno): string {
  return t.replace(/\$\{\{\s*([\s\S]+?)\s*\}\}/g, (_, x: string) => aTexto(evaluar(x, e)));
}

/** Un «if»: con o sin ${{ }}. Sin success()/failure()/always()/cancelled(), se agrega success() */
export function condicion(si: string | undefined, e: Entorno): boolean {
  if (!si) return !e.fallo;
  const t = si.trim().replace(/^\$\{\{\s*([\s\S]*?)\s*\}\}$/, '$1');
  const conEstado = /\b(success|failure|always|cancelled)\s*\(/.test(t);
  const v = verdadero(evaluar(t, e));
  return conEstado ? v : !e.fallo && v;
}

/** Los errores de las expresiones de un texto (para avisarlos al leer el workflow) */
export function erroresEn(t: string, comoIf = false): string[] {
  const r: string[] = [];
  const abiertos = (t.match(/\$\{\{/g) ?? []).length;
  const cerrados = (t.match(/\}\}/g) ?? []).length;
  if (abiertos > cerrados) r.push('Falta cerrar «${{» con «}}».');
  const exprs = [...t.matchAll(/\$\{\{\s*([\s\S]+?)\s*\}\}/g)].map((m) => m[1]);
  if (comoIf && !t.includes('${{')) exprs.push(t);
  for (const x of exprs) {
    try { analizar(x); } catch (e) { if (e instanceof ErrorExpresion) r.push(e.message); else throw e; }
  }
  return r;
}
