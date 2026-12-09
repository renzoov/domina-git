// Plugin de hast para Sätteri (el procesador de Markdown y MDX de Astro 7): en cada lección, la primera
// aparición de cada término del glosario se vuelve un enlace a /glosario#<id>, con la definición en el
// title (se ve al pasar el mouse).
//
// No enlaza dentro de código, títulos, enlaces ni componentes (ejercicios, terminal, visualizador…),
// salvo los recuadros de texto (Nota, BajoElCapo, ConIA, SistemaOperativo). Tampoco enlaza un término
// en las lecciones que lo explican (su «ver»), ni las formas de NO_ENLAZAR (palabras demasiado comunes).

import { fileURLToPath } from 'node:url';

const SALTAR = new Set(['a', 'code', 'pre', 'kbd', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'button', 'svg', 'script', 'style']);
const RECUADROS = new Set(['Nota', 'BajoElCapo', 'ConIA', 'SistemaOperativo']);

const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sinHtml = (t) => t.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** ¿Está el nodo donde se puede enlazar? (ni en código, ni en un título, ni dentro de un componente) */
function sePuede(nodo, ctx) {
  for (let p = ctx.parent(nodo); p; p = ctx.parent(p)) {
    if (p.type === 'element' && SALTAR.has(p.tagName)) return false;
    if ((p.type === 'mdxJsxFlowElement' || p.type === 'mdxJsxTextElement') && !RECUADROS.has(p.name)) return false;
  }
  return true;
}

/** @param {{ glosario: Array<{termino: string, alias?: string[], def: string, ver: string[]}>, idDe: (t: string) => string, noEnlazar: Set<string> }} opciones */
export function glosarioEnLecciones({ glosario, idDe, noEnlazar }) {
  const formas = new Map(); // forma en minúsculas → término
  for (const t of glosario) {
    for (const f of [t.termino, ...(t.alias ?? [])]) {
      const clave = f.toLowerCase();
      if (!noEnlazar.has(clave) && !formas.has(clave)) formas.set(clave, t);
    }
  }
  // Las formas largas primero: «commit de fusión» antes que «fusión»
  const alternativas = [...formas.keys()].sort((a, b) => b.length - a.length).map(escapar).join('|');
  const patron = new RegExp(`(?<![\\p{L}\\p{N}_./-])(${alternativas})(?![\\p{L}\\p{N}_-])`, 'giu');

  return {
    name: 'glosario-en-lecciones',
    before(_raiz, ctx) {
      const ruta = ctx.fileURL ? fileURLToPath(ctx.fileURL).replace(/\\/g, '/') : '';
      const m = ruta.match(/lecciones\/(?:git|github|actions)\/([^/]+)\/([^/]+)\.mdx$/);
      ctx.data.glosario = m ? { aqui: `${m[1]}/${m[2]}`, enlazados: new Set() } : null;
    },
    text(nodo, ctx) {
      const estado = ctx.data.glosario;
      if (!estado || !patron.test(nodo.value)) return;
      patron.lastIndex = 0;
      if (!sePuede(nodo, ctx)) return;
      const texto = nodo.value;
      const partes = [];
      let desde = 0;
      for (const r of texto.matchAll(patron)) {
        const t = formas.get(r[0].toLowerCase());
        if (!t || estado.enlazados.has(t) || t.ver.includes(estado.aqui)) continue;
        estado.enlazados.add(t);
        if (r.index > desde) partes.push({ type: 'text', value: texto.slice(desde, r.index) });
        partes.push({
          type: 'element', tagName: 'a',
          properties: { href: `/glosario#${idDe(t.termino)}`, className: ['glosario'], title: `${t.termino}: ${sinHtml(t.def)}` },
          children: [{ type: 'text', value: r[0] }],
        });
        desde = r.index + r[0].length;
      }
      if (!partes.length) return;
      if (desde < texto.length) partes.push({ type: 'text', value: texto.slice(desde) });
      ctx.replaceNode(nodo, partes);
    },
  };
}
