// Dibuja un estado del motor: el grafo de commits como mapa de metro (SVG) y las tres áreas (HTML).
// Son funciones puras que devuelven texto, así el primer paso se dibuja en el servidor y los
// demás en el navegador con el mismo código.

import { alcanzables, cambiosPreparados, commitDeHead, estadoTrabajo, type Repo } from '../motor/motor.ts';

/** Colores de línea por orden de creación de la rama (main, la segunda, la tercera…) */
export const COLORES_LINEA = ['#F5A524', '#5B9DFF', '#45C08A', '#B48CF0', '#F25F5C', '#4FC3C8'];
const HEAD = '#F25F5C';
const ETIQUETA = '#E6DFC8'; // tags: carteles fijos, color hueso
const MALO = '#FF9F7A'; // git bisect
const BUENO = '#45C08A';
const TENUE = '#9CA1AA';

const COLX = 96;
const FILA = 104;
const MARGEN_X = 48;
const ALTO_ETIQUETA = 24;

export function esc(t: string): string {
  return t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

interface Nodo { id: string; x: number; y: number; carril: number }

/**
 * Asigna a cada commit el carril de la rama "dueña": la primera rama (en orden de creación)
 * cuya cadena de primeros padres lo contiene. Así main siempre va en la línea de arriba.
 */
function carriles(repo: Repo): Map<string, number> {
  const r = new Map<string, number>();
  repo.ordenRamas.forEach((rama, i) => {
    let id: string | undefined = repo.ramas[rama];
    while (id && !r.has(id)) {
      r.set(id, i);
      id = repo.commits[id].padres[0];
    }
  });
  // Commits sin rama (HEAD desacoplado, o huérfanos tras un reset o un amend): carril propio debajo
  const libre = repo.ordenRamas.length;
  for (const c of Object.values(repo.commits).sort((a, b) => a.orden - b.orden)) {
    if (r.has(c.id)) continue;
    // Un commit suelto sigue en la fila de su padre suelto, si lo tiene
    const p = c.padres[0];
    r.set(c.id, p && r.get(p)! >= libre ? r.get(p)! : libre);
  }
  return r;
}

export interface OpcionesDibujo {
  /** Commit recién creado en este paso: se resalta */
  nuevo?: string | null;
  /** Título accesible del grafo */
  etiqueta?: string;
}

const colorRama = (repo: Repo, rama: string) => COLORES_LINEA[(repo.colores?.[rama] ?? repo.ordenRamas.indexOf(rama)) % COLORES_LINEA.length];

export function dibujarGrafo(repo: Repo, op: OpcionesDibujo = {}): string {
  const commits = Object.values(repo.commits).sort((a, b) => a.orden - b.orden);
  const headId = commitDeHead(repo);
  const ramaHead = repo.head.tipo === 'rama' ? repo.head.rama : null;

  if (commits.length === 0) {
    const rama = ramaHead ?? 'main';
    return `<svg class="grafo" viewBox="0 0 420 120" role="img" aria-label="${esc(op.etiqueta ?? 'Repositorio sin commits')}">
      <text x="210" y="56" text-anchor="middle" class="g-vacio">Aún no hay commits</text>
      <text x="210" y="84" text-anchor="middle" class="g-hash">HEAD → ${esc(rama)} (la rama nacerá con el primer commit)</text>
    </svg>`;
  }

  const carril = carriles(repo);
  // Compacta los carriles usados para no dejar filas vacías
  const usados = [...new Set(commits.map((c) => carril.get(c.id)!))].sort((a, b) => a - b);
  const fila = new Map(usados.map((c, i) => [c, i]));

  // Etiquetas por commit: HEAD primero (si está desacoplado) y luego las ramas
  const etiquetas = new Map<string, { texto: string; color: string; head: boolean }[]>();
  repo.ordenRamas.forEach((rama) => {
    const id = repo.ramas[rama];
    if (!id) return;
    const lista = etiquetas.get(id) ?? [];
    lista.push({ texto: rama, color: colorRama(repo, rama), head: rama === ramaHead });
    etiquetas.set(id, lista);
  });
  // Etiquetas (tags): un cartel fijo, claro, que no se mueve con los commits
  for (const [nombre, t] of Object.entries(repo.tags ?? {}).sort(([x], [y]) => x.localeCompare(y))) {
    const lista = etiquetas.get(t.id) ?? [];
    lista.push({ texto: `◆ ${nombre}`, color: ETIQUETA, head: false });
    etiquetas.set(t.id, lista);
  }
  // git bisect: los commits ya marcados como buenos y el malo
  if (repo.bisect) {
    const marcar = (id: string, texto: string, color: string) => {
      const lista = etiquetas.get(id) ?? [];
      lista.push({ texto, color, head: false });
      etiquetas.set(id, lista);
    };
    if (repo.bisect.malo) marcar(repo.bisect.malo, '✗ malo', MALO);
    for (const g of repo.bisect.buenos) marcar(g, '✓ bueno', BUENO);
  }
  if (repo.head.tipo === 'suelto') {
    const lista = etiquetas.get(repo.head.commit) ?? [];
    lista.unshift({ texto: 'HEAD', color: HEAD, head: true });
    etiquetas.set(repo.head.commit, lista);
  }
  const maxEtiquetas = Math.max(1, ...[...etiquetas.values()].map((l) => l.length + (l.some((e) => e.head && e.texto !== 'HEAD') ? 1 : 0)));
  const arriba = 34 + maxEtiquetas * ALTO_ETIQUETA;

  const nodos = new Map<string, Nodo>();
  commits.forEach((c, i) => {
    const k = carril.get(c.id)!;
    nodos.set(c.id, { id: c.id, carril: k, x: MARGEN_X + i * COLX, y: arriba + fila.get(k)! * FILA });
  });

  const color = (k: number) => (k >= repo.ordenRamas.length ? TENUE : colorRama(repo, repo.ordenRamas[k]));
  const vivos = alcanzables(repo);
  const ancho = MARGEN_X * 2 + (commits.length - 1) * COLX + 90;
  const alto = arriba + (usados.length - 1) * FILA + 46;

  const vias: string[] = [];
  for (const c of commits) {
    const h = nodos.get(c.id)!;
    c.padres.forEach((p, i) => {
      const pa = nodos.get(p)!;
      const col = color(i === 0 ? h.carril : pa.carril);
      // Como en un mapa de metro: una rama nueva baja a su fila justo al salir de la bifurcación;
      // una fusión recorre su fila y sube justo antes de llegar. Así nunca cruza otras estaciones.
      let d: string;
      if (pa.y === h.y) d = `M${pa.x} ${pa.y} H${h.x}`;
      else if (i === 0) {
        const x2 = pa.x + COLX;
        d = `M${pa.x} ${pa.y} C${pa.x + COLX * 0.5} ${pa.y} ${x2 - COLX * 0.5} ${h.y} ${x2} ${h.y}${h.x > x2 ? ` H${h.x}` : ''}`;
      } else {
        const x1 = h.x - COLX;
        d = `M${pa.x} ${pa.y}${x1 > pa.x ? ` H${x1}` : ''} C${x1 + COLX * 0.5} ${pa.y} ${h.x - COLX * 0.5} ${h.y} ${h.x} ${h.y}`;
      }
      vias.push(`<path d="${d}" stroke="${col}" class="g-via${vivos.has(c.id) ? '' : ' es-huerfano'}"/>`);
    });
  }

  // Celdas ocupadas (fila, columna), para saber si a la derecha de una estación hay sitio
  const ocupadas = new Set(commits.map((c, i) => `${fila.get(carril.get(c.id)!)}:${i}`));

  const estaciones: string[] = [];
  const carteles: string[] = [];
  let derechaMax = 0;
  let abajoMax = 0;
  commits.forEach((c, col) => {
    const n = nodos.get(c.id)!;
    const esHead = c.id === headId;
    const clase = ['g-estacion', esHead ? 'es-head' : '', c.id === op.nuevo ? 'es-nuevo' : '', vivos.has(c.id) ? '' : 'es-huerfano', c.padres.length > 1 ? 'es-fusion' : ''].filter(Boolean).join(' ');
    estaciones.push(`<g class="${clase}"><title>${esc(`${c.id} · ${c.mensaje}`)}</title>
      ${esHead ? `<circle cx="${n.x}" cy="${n.y}" r="17" class="g-aro"/>` : ''}
      <circle cx="${n.x}" cy="${n.y}" r="11" class="g-punto"/>
      <text x="${n.x}" y="${n.y + 34}" text-anchor="middle" class="g-hash">${c.id}</text>
    </g>`);

    const lista = etiquetas.get(c.id);
    if (!lista) return;
    // HEAD va pegado a la rama a la que apunta
    const items: { texto: string; color: string; head: boolean; pastilla: boolean }[] = [];
    for (const e of lista) {
      if (e.head && e.texto !== 'HEAD') items.push({ texto: 'HEAD', color: HEAD, head: true, pastilla: true });
      items.push({ ...e, pastilla: e.texto === 'HEAD' });
    }
    const filaN = fila.get(n.carril)!;
    // En la línea de arriba los carteles van encima (no hay nada); en las de abajo, a la derecha
    // si la siguiente columna de esa fila está libre (encima pasan las curvas que llegan)
    // Si de esta estación sale una vía por la derecha en su fila (hacia un hijo de la misma fila o
    // hacia una fusión más adelante), un cartel a la derecha la taparía: entonces va debajo
    const viaALaDerecha = commits.some((h, k) => k > col && h.padres.some((p, i) =>
      p === c.id && (fila.get(carril.get(h.id)!) === filaN || (i > 0 && k > col + 1))));
    const aLaDerecha = filaN > 0 && !ocupadas.has(`${filaN}:${col + 1}`) && !viaALaDerecha;
    if (filaN > 0 && viaALaDerecha) {
      let y = n.y + 58;
      for (const e of items) {
        const w = Math.round(e.texto.length * 9.2 + 18);
        carteles.push(cartel(n.x - w / 2, y, w, e));
        abajoMax = Math.max(abajoMax, y + 18);
        y += ALTO_ETIQUETA;
      }
    } else if (aLaDerecha) {
      let y = n.y - ((items.length - 1) * ALTO_ETIQUETA) / 2;
      for (const e of items) {
        const w = Math.round(e.texto.length * 9.2 + 18);
        const x = n.x + 22;
        carteles.push(cartel(x, y, w, e));
        derechaMax = Math.max(derechaMax, x + w + 8);
        y += ALTO_ETIQUETA;
      }
    } else {
      let y = n.y - 30;
      for (const e of [...items].reverse()) {
        const w = Math.round(e.texto.length * 9.2 + 18);
        carteles.push(cartel(n.x - w / 2, y - 7, w, e));
        y -= ALTO_ETIQUETA;
      }
    }
  });

  return `<svg class="grafo" viewBox="0 0 ${Math.max(ancho, derechaMax)} ${Math.max(alto, abajoMax)}" style="--ancho:${ancho}px" role="img" aria-label="${esc(op.etiqueta ?? describir(repo))}">
    <g fill="none">${vias.join('')}</g>${estaciones.join('')}${carteles.join('')}
  </svg>`;
}

/** Un cartel: x es su borde izquierdo e y su centro vertical */
function cartel(x: number, y: number, w: number, e: { texto: string; color: string; head: boolean; pastilla: boolean }): string {
  const clase = e.pastilla ? 'g-cartel g-head' : `g-cartel${e.head ? ' con-head' : ''}`;
  return `<g class="${clase}">
    <rect x="${x}" y="${y - 11}" width="${w}" height="22" rx="${e.pastilla ? 11 : 5}" fill="${e.color}"/>
    <text x="${x + w / 2}" y="${y + 6}" text-anchor="middle" class="g-rama${e.pastilla ? ' g-head-texto' : ''}">${esc(e.texto)}</text>
  </g>`;
}

/** Descripción en texto del grafo, para lectores de pantalla */
export function describir(repo: Repo): string {
  const n = Object.keys(repo.commits).length;
  const ramas = repo.ordenRamas.map((r) => `${r} en ${repo.ramas[r]}`).join(', ');
  const head = repo.head.tipo === 'rama' ? `HEAD en la rama ${repo.head.rama}` : `HEAD desacoplado en ${repo.head.commit}`;
  const vivos = alcanzables(repo);
  const huerfanos = Object.keys(repo.commits).filter((id) => !vivos.has(id)).length;
  return `${n} commit${n === 1 ? '' : 's'}${huerfanos ? ` (${huerfanos} sin rama, solo en el reflog)` : ''}. Ramas: ${ramas || 'ninguna'}. ${head}.`;
}

const NOMBRE_TRABAJO: Record<string, string> = { 'sin-seguimiento': 'nuevo', ignorado: 'ignorado', modificado: 'modificado', eliminado: 'borrado', conflicto: 'conflicto' };
const NOMBRE_INDICE: Record<string, string> = { nuevo: 'nuevo', modificado: 'modificado', eliminado: 'borrado' };

function archivo(nombre: string, contenido: string | undefined, marca?: string, tipo?: string): string {
  const titulo = contenido === undefined ? '(borrado)' : contenido;
  return `<li class="a-archivo${tipo ? ` a-${tipo}` : ''}" title="${esc(titulo)}"><span class="a-nombre">${esc(nombre)}</span>${marca ? `<span class="a-marca">${esc(marca)}</span>` : ''}</li>`;
}

/** Las tres áreas: directorio de trabajo, staging y repositorio */
export function dibujarAreas(repo: Repo): string {
  const trabajo = estadoTrabajo(repo);
  const prep = cambiosPreparados(repo);
  const headId = commitDeHead(repo);

  const enTrabajo = Object.entries(trabajo).map(([n, e]) =>
    e === 'igual' ? archivo(n, repo.trabajo[n]) : archivo(n, repo.trabajo[n], NOMBRE_TRABAJO[e], e));
  const enIndice = Object.entries(prep).map(([n, e]) => archivo(n, repo.indice[n], NOMBRE_INDICE[e], `i-${e}`));
  for (const n of repo.fusion?.conflictos ?? []) enIndice.push(archivo(n, undefined, 'sin fusionar', 'conflicto'));
  const enRepo = headId ? Object.keys(repo.commits[headId].arbol).sort().map((n) => archivo(n, repo.commits[headId].arbol[n])) : [];
  const ref = repo.head.tipo === 'rama' ? repo.head.rama : 'HEAD';

  const vacio = (t: string) => `<li class="a-vacio">${t}</li>`;
  return `<div class="areas">
    <section class="area area-trabajo"><p class="area-titulo">Directorio de trabajo</p><ul>${enTrabajo.join('') || vacio('sin archivos')}</ul></section>
    <section class="area area-staging"><p class="area-titulo">Staging</p><ul>${enIndice.join('') || vacio('nada preparado')}</ul></section>
    <section class="area area-repo"><p class="area-titulo">Repositorio</p>
      ${headId ? `<p class="a-ref"><b>${esc(ref)}</b> → ${headId}</p>` : ''}
      ${repo.fusion ? `<p class="a-fusion">Fusión a medias con <b>${esc(repo.fusion.rama)}</b></p>` : ''}
      ${repo.bisect ? `<p class="a-bisect">Bisección en curso${repo.bisect.malo && repo.bisect.buenos.length ? ': prueba este commit y márcalo' : ''}</p>` : ''}
      ${repo.stash?.length ? `<p class="a-stash">Stash: ${repo.stash.map((g, i) => `<span title="${esc(g.mensaje)}">stash@{${i}}</span>`).join(' ')}</p>` : ''}
      <ul>${enRepo.join('') || vacio('sin commits')}</ul></section>
  </div>`;
}
