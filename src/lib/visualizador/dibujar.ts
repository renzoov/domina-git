// Dibuja un estado del motor: el grafo de commits como mapa de metro (SVG) y las tres áreas (HTML).
// Son funciones puras que devuelven texto, así el primer paso se dibuja en el servidor y los
// demás en el navegador con el mismo código.

import { alcanzables, buscarServidor, cabezaDe, cambiosPreparados, conflictosDePr, commitDeHead, estadoTrabajo, type Repo } from '../motor/motor.ts';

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
function carriles(repo: Repo, remotas: string[] = []): Map<string, number> {
  const r = new Map<string, number>();
  repo.ordenRamas.forEach((rama, i) => {
    let id: string | undefined = repo.ramas[rama];
    while (id && !r.has(id)) {
      r.set(id, i);
      id = repo.commits[id].padres[0];
    }
  });
  // Commits que solo alcanza una rama de seguimiento (traídos con fetch, aún sin integrar): fila propia
  remotas.forEach((k, j) => {
    let id: string | undefined = repo.seguimiento?.[k];
    while (id && id in repo.commits && !r.has(id)) {
      r.set(id, repo.ordenRamas.length + j);
      id = repo.commits[id].padres[0];
    }
  });
  // Commits sin rama (HEAD desacoplado, o huérfanos tras un reset o un amend): carril propio debajo
  const libre = repo.ordenRamas.length + remotas.length;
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
  /** Orden de columnas compartido con otro grafo (el de GitHub): un mismo commit cae en la misma columna */
  columnas?: string[];
  /** Sin HEAD ni aro: el repositorio de GitHub no tiene a nadie trabajando en él */
  sinHead?: boolean;
  /** Colores de rama de otro repositorio (el tuyo), para que postres tenga el mismo color en los dos */
  colores?: Record<string, number>;
  /** Texto si no hay commits */
  vacio?: string;
}

const colorRama = (repo: Repo, rama: string, propios?: Record<string, number>) =>
  COLORES_LINEA[(propios?.[rama] ?? repo.colores?.[rama] ?? repo.ordenRamas.indexOf(rama)) % COLORES_LINEA.length];

/** Orden de columnas para varios repositorios a la vez: todos sus commits, del más viejo al más nuevo */
export function columnasDe(...repos: (Repo | null | undefined)[]): string[] {
  const todos = new Map<string, number>();
  for (const r of repos) for (const c of Object.values(r?.commits ?? {})) todos.set(c.id, c.orden);
  return [...todos].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).map(([id]) => id);
}

export function dibujarGrafo(repo: Repo, op: OpcionesDibujo = {}): string {
  const commits = Object.values(repo.commits).sort((a, b) => a.orden - b.orden);
  const headId = op.sinHead ? null : commitDeHead(repo);
  const ramaHead = op.sinHead ? null : repo.head.tipo === 'rama' ? repo.head.rama : null;
  const colorDe = (rama: string) => colorRama(repo, rama, op.colores);

  if (commits.length === 0) {
    const rama = ramaHead ?? 'main';
    const sub = op.sinHead ? 'Nadie subió nada todavía' : `HEAD → ${esc(rama)} (la rama nacerá con el primer commit)`;
    return `<svg class="grafo" viewBox="0 0 420 ${op.sinHead ? 96 : 120}" role="img" aria-label="${esc(op.etiqueta ?? 'Repositorio sin commits')}">
      <text x="210" y="${op.sinHead ? 44 : 56}" text-anchor="middle" class="g-vacio">${esc(op.vacio ?? 'Aún no hay commits')}</text>
      <text x="210" y="${op.sinHead ? 72 : 84}" text-anchor="middle" class="g-hash">${sub}</text>
    </svg>`;
  }
  // Columna de cada commit: su lugar en el orden compartido, o en el propio
  const orden = op.columnas?.length ? op.columnas : commits.map((c) => c.id);
  const posicion = new Map(orden.map((id, i) => [id, i]));
  const colDe = (id: string) => posicion.get(id) ?? 0;

  const remotas = Object.keys(repo.seguimiento ?? {}).sort();
  const carril = carriles(repo, remotas);
  // Compacta los carriles usados para no dejar filas vacías
  const usados = [...new Set(commits.map((c) => carril.get(c.id)!))].sort((a, b) => a - b);
  const fila = new Map(usados.map((c, i) => [c, i]));

  // Etiquetas por commit: HEAD primero (si está desacoplado) y luego las ramas
  const etiquetas = new Map<string, { texto: string; color: string; head: boolean; remota?: boolean }[]>();
  repo.ordenRamas.forEach((rama) => {
    const id = repo.ramas[rama];
    if (!id) return;
    const lista = etiquetas.get(id) ?? [];
    lista.push({ texto: rama, color: colorDe(rama), head: rama === ramaHead });
    etiquetas.set(id, lista);
  });
  // Ramas de seguimiento (origin/main): tu foto de GitHub, un cartel punteado del color de su rama
  for (const [k, id] of Object.entries(repo.seguimiento ?? {}).sort(([x], [y]) => x.localeCompare(y))) {
    if (!(id in repo.commits)) continue;
    const rama = k.slice(k.indexOf('/') + 1);
    const lista = etiquetas.get(id) ?? [];
    lista.push({ texto: k, color: rama in repo.colores || repo.ordenRamas.includes(rama) ? colorDe(rama) : TENUE, head: false, remota: true });
    etiquetas.set(id, lista);
  }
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
  commits.forEach((c) => {
    const k = carril.get(c.id)!;
    nodos.set(c.id, { id: c.id, carril: k, x: MARGEN_X + colDe(c.id) * COLX, y: arriba + fila.get(k)! * FILA });
  });

  const nombreCarril = (k: number) => repo.ordenRamas[k] ?? remotas[k - repo.ordenRamas.length]?.replace(/^[^/]+\//, '');
  const color = (k: number) => {
    const n = nombreCarril(k);
    return n && (n in repo.colores || repo.ordenRamas.includes(n) || op.colores?.[n] !== undefined) ? colorDe(n) : TENUE;
  };
  const esRemota = (k: number) => k >= repo.ordenRamas.length && k < repo.ordenRamas.length + remotas.length;
  const vivos = alcanzables(repo);
  const ultima = Math.max(orden.length - 1, ...commits.map((c) => colDe(c.id)));
  const ancho = MARGEN_X * 2 + ultima * COLX + 90;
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
      const remota = i === 0 ? esRemota(h.carril) : false;
      vias.push(`<path d="${d}" stroke="${col}" class="g-via${vivos.has(c.id) ? '' : ' es-huerfano'}${remota ? ' es-remota' : ''}"/>`);
    });
  }

  // Celdas ocupadas (fila, columna), para saber si a la derecha de una estación hay sitio
  const ocupadas = new Set(commits.map((c) => `${fila.get(carril.get(c.id)!)}:${colDe(c.id)}`));

  const estaciones: string[] = [];
  const carteles: string[] = [];
  let derechaMax = 0;
  let abajoMax = 0;
  commits.forEach((c) => {
    const col = colDe(c.id);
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
    const items: { texto: string; color: string; head: boolean; pastilla: boolean; remota?: boolean }[] = [];
    for (const e of lista) {
      if (e.head && e.texto !== 'HEAD') items.push({ texto: 'HEAD', color: HEAD, head: true, pastilla: true });
      items.push({ ...e, pastilla: e.texto === 'HEAD' });
    }
    const filaN = fila.get(n.carril)!;
    // En la línea de arriba los carteles van encima (no hay nada); en las de abajo, a la derecha
    // si la siguiente columna de esa fila está libre (encima pasan las curvas que llegan)
    // Si de esta estación sale una vía por la derecha en su fila (hacia un hijo de la misma fila o
    // hacia una fusión más adelante), un cartel a la derecha la taparía: entonces va debajo
    const viaALaDerecha = commits.some((h) => colDe(h.id) > col && h.padres.some((p, i) =>
      p === c.id && (fila.get(carril.get(h.id)!) === filaN || (i > 0 && colDe(h.id) > col + 1))));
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

  return `<svg class="grafo" viewBox="0 0 ${Math.max(ancho, derechaMax)} ${Math.max(alto, abajoMax)}" style="--ancho:${ancho}px;--vb:${Math.max(ancho, derechaMax)}px" role="img" aria-label="${esc(op.etiqueta ?? describir(repo))}">
    <g fill="none">${vias.join('')}</g>${estaciones.join('')}${carteles.join('')}
  </svg>`;
}

/** Un cartel: x es su borde izquierdo e y su centro vertical */
function cartel(x: number, y: number, w: number, e: { texto: string; color: string; head: boolean; pastilla: boolean; remota?: boolean }): string {
  if (e.remota) {
    // Rama de seguimiento: solo el borde, punteado, y el texto en su color. No se mueve sola
    return `<g class="g-cartel g-remota">
    <rect x="${x}" y="${y - 11}" width="${w}" height="22" rx="5" fill="#141518" stroke="${e.color}"/>
    <text x="${x + w / 2}" y="${y + 6}" text-anchor="middle" class="g-rama" fill="${e.color}" style="fill:${e.color}">${esc(e.texto)}</text>
  </g>`;
  }
  const clase = e.pastilla ? 'g-cartel g-head' : `g-cartel${e.head ? ' con-head' : ''}`;
  return `<g class="${clase}">
    <rect x="${x}" y="${y - 11}" width="${w}" height="22" rx="${e.pastilla ? 11 : 5}" fill="${e.color}"/>
    <text x="${x + w / 2}" y="${y + 6}" text-anchor="middle" class="g-rama${e.pastilla ? ' g-head-texto' : ''}">${esc(e.texto)}</text>
  </g>`;
}

/** El repositorio de GitHub que se muestra arriba: el de origin, o el único que haya */
export function repoDeGithub(repo: Repo): { url: string; srv: Repo } | null {
  const servidor = repo.servidor ?? {};
  // El de origin (siguiendo la redirección si se renombró) o, si no hay remoto, el único que exista
  const url = repo.remotos?.origin ?? Object.keys(servidor).find((k) => !servidor[k].movidoA);
  if (!url) return null;
  const b = buscarServidor(repo, url);
  return b ? { url: b.clave, srv: b.srv } : null;
}

/** El repositorio original de un fork, si origin es un fork y el original existe */
export function originalDeGithub(repo: Repo): { url: string; srv: Repo } | null {
  const g = repoDeGithub(repo);
  const url = g?.srv.forkDe;
  const srv = url ? repo.servidor?.[url] : undefined;
  return url && srv ? { url, srv } : null;
}

/** El orden de columnas compartido por todo el andén: tu repositorio, GitHub y, si hay fork, el original */
export function columnasAnden(repo: Repo): string[] {
  return columnasDe(repo, repoDeGithub(repo)?.srv, originalDeGithub(repo)?.srv);
}

/** Un repositorio de GitHub: su grafo, sus issues y sus PR */
function dibujarServidor(repo: Repo, url: string, srv: Repo, op: OpcionesDibujo): string {
  const ramas = Object.keys(srv.ramas).length;
  // Los PR que vienen de un fork se ven como GitHub los guarda: una referencia pull/n en este repositorio
  const visto: Repo = { ...srv, ramas: { ...srv.ramas }, ordenRamas: [...srv.ordenRamas] };
  for (const pr of srv.prs ?? []) {
    const punta = cabezaDe(srv, pr);
    if (pr.desde && pr.estado === 'abierto' && punta) { visto.ramas[`pull/${pr.n}`] = punta; visto.ordenRamas.push(`pull/${pr.n}`); }
  }
  return dibujarGrafo(visto, {
    ...op, sinHead: true, colores: repo.colores, vacio: 'Repositorio vacío',
    etiqueta: `GitHub, ${url}: ${ramas ? describir(srv).replace(/ HEAD [^.]*\.$/, '') : 'repositorio vacío, sin commits'}`,
  }) + dibujarIssues(srv) + dibujarPrs(srv) + dibujarReleases(srv);
}

/** Las releases, de la más nueva a la más vieja; la última estable lleva «Latest» */
function dibujarReleases(srv: Repo): string {
  const rel = [...(srv.releases ?? [])].reverse();
  if (!rel.length) return '';
  const ultima = rel.find((r) => !r.prerelease)?.tag;
  const fila = (r: NonNullable<Repo['releases']>[number]) => {
    const marca = r.tag === ultima ? '<span class="gh-rel-marca es-latest">Latest</span>' : r.prerelease ? '<span class="gh-rel-marca">Pre-release</span>' : '';
    const id = srv.tags[r.tag]?.id;
    const notas = r.notas?.length ? `<ul class="gh-rel-notas">${r.notas.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
    return `<li class="gh-release"><span class="gh-rel-tag">${esc(r.tag)}</span> <span class="gh-i-titulo">${esc(r.titulo)}</span>${marca}${id ? `<span class="gh-i-estado">${esc(id)}</span>` : ''}${notas}</li>`;
  };
  return `<div class="gh-issues"><p class="gh-issues-titulo">Releases</p><ul>${rel.map(fila).join('')}</ul></div>`;
}

/** El andén de GitHub: el grafo del repositorio remoto, sin HEAD, alineado con el tuyo. Con un fork, también el original */
export function dibujarGithub(repo: Repo, op: OpcionesDibujo = {}): string {
  const g = repoDeGithub(repo);
  if (!g) {
    return `<p class="gh-sin">Todavía no hay un repositorio en GitHub.</p>`;
  }
  const o = originalDeGithub(repo);
  if (!o) return dibujarServidor(repo, g.url, g.srv, op);
  const corta = (u: string) => esc(u.replace(/^https?:\/\//, ''));
  const remotoDe = (u: string) => Object.entries(repo.remotos ?? {}).find(([, v]) => v.replace(/\.git$/, '') === u)?.[0];
  const titulo = (u: string, que: string) => `<p class="gh-sub"><b>${esc(remotoDe(u) ?? que)}</b> ${corta(u)} <span>${que}</span></p>`;
  return `<div class="gh-repo">${titulo(o.url, 'el original')}${dibujarServidor(repo, o.url, o.srv, op)}</div>`
    + `<div class="gh-repo">${titulo(g.url, 'tu fork')}${dibujarServidor(repo, g.url, g.srv, op)}</div>`;
}

/** Los pull requests: abiertos en verde (o gris si son borrador), fusionados en violeta, cerrados en rojo */
function dibujarPrs(srv: Repo): string {
  const prs = srv.prs ?? [];
  if (!prs.length) return '';
  const fila = (p: NonNullable<Repo['prs']>[number]) => {
    const conflictos = p.estado === 'abierto' ? conflictosDePr(srv, p) : [];
    const clase = p.estado === 'abierto' ? (p.borrador ? 'borrador' : 'abierto') : p.estado === 'fusionado' ? 'completado' : 'cerrado';
    const metodo = { merge: 'merge', squash: 'squash', rebase: 'rebase' }[p.metodo ?? 'merge'];
    const estado = p.estado === 'fusionado' ? `fusionado (${metodo})`
      : p.estado === 'cerrado' ? 'cerrado'
      : [p.borrador ? 'borrador' : 'abierto', p.revision === 'aprobado' ? 'aprobado' : p.revision === 'cambios' ? 'cambios pedidos' : '', conflictos.length ? `conflicto en ${conflictos.join(', ')}` : ''].filter(Boolean).join(' · ');
    const cabecera = p.desde ? `${p.desde.replace(/^https?:\/\/[^/]+\//, '').split('/')[0]}:${p.rama}` : p.rama;
    return `<li class="gh-issue gh-pr es-${clase}${conflictos.length ? ' con-conflicto' : ''}"><span class="gh-i-marca" aria-hidden="true"></span><span class="gh-i-texto"><span class="gh-i-n">#${p.n}</span> <span class="gh-i-titulo">${esc(p.titulo)}</span> <span class="gh-pr-ramas">${esc(cabecera)} → ${esc(p.base)}${p.autor && p.autor !== 'luis' ? ` · de ${esc(p.autor)}` : ''}</span></span><span class="gh-i-estado">${esc(estado)}</span></li>`;
  };
  const reglas = Object.entries(srv.reglas ?? {}).map(([r, x]) => `<p class="gh-regla">Ruleset en <b>${esc(r)}</b>: solo por pull request${x.aprobaciones ? `, con ${x.aprobaciones} aprobación` : ''}</p>`).join('');
  return `<div class="gh-issues"><p class="gh-issues-titulo">Pull requests</p><ul>${prs.map(fila).join('')}</ul>${reglas}</div>`;
}

/** Los issues del repositorio de GitHub, debajo de su grafo: abiertos en verde, cerrados en violeta o gris */
function dibujarIssues(srv: Repo): string {
  const issues = srv.issues ?? [];
  if (!issues.length) {
    const reglas = srv.prs?.length ? '' : Object.entries(srv.reglas ?? {}).map(([r, x]) => `<p class="gh-regla">Ruleset en <b>${esc(r)}</b>: solo por pull request${x.aprobaciones ? `, con ${x.aprobaciones} aprobación` : ''}</p>`).join('');
    return reglas ? `<div class="gh-issues">${reglas}</div>` : '';
  }
  const fila = (i: NonNullable<Repo['issues']>[number]) => {
    const clase = i.estado === 'abierto' ? 'abierto' : i.motivo === 'completado' ? 'completado' : 'descartado';
    const estado = i.estado === 'abierto' ? 'abierto' : `cerrado, ${i.motivo}${i.cerradoPor ? ` por ${i.cerradoPor}` : ''}`;
    const etiquetas = (i.etiquetas ?? []).map((e) => `<span class="gh-etiqueta">${esc(e)}</span>`).join('') + (i.hito ? `<span class="gh-etiqueta es-hito">⚑ ${esc(i.hito)}</span>` : '');
    return `<li class="gh-issue es-${clase}"><span class="gh-i-marca" aria-hidden="true"></span><span class="gh-i-texto"><span class="gh-i-n">#${i.n}</span> <span class="gh-i-titulo">${esc(i.titulo)}</span>${etiquetas}</span><span class="gh-i-estado">${esc(estado)}</span></li>`;
  };
  const hitos = (srv.hitos ?? []).map((h) => {
    const suyos = issues.filter((i) => i.hito === h.titulo);
    const cerrados = suyos.filter((i) => i.estado === 'cerrado').length;
    const pct = suyos.length ? Math.round((cerrados / suyos.length) * 100) : 0;
    return `<li class="gh-hito${h.estado === 'cerrado' ? ' es-cerrado' : ''}"><span class="gh-hito-titulo">${esc(h.titulo)}</span>${h.fecha ? ` <span class="gh-hito-fecha">vence ${esc(h.fecha)}</span>` : ''}<span class="gh-hito-barra" role="img" aria-label="${pct} % completo"><span style="width:${pct}%"></span></span><span class="gh-i-estado">${pct} % · ${cerrados} de ${suyos.length} cerrados${h.estado === 'cerrado' ? ' · hito cerrado' : ''}</span></li>`;
  }).join('');
  return `<div class="gh-issues"><p class="gh-issues-titulo">Issues</p><ul>${issues.map(fila).join('')}</ul>${hitos ? `<p class="gh-issues-titulo gh-sub-titulo">Milestones</p><ul>${hitos}</ul>` : ''}</div>`;
}

/** Descripción en texto del grafo, para lectores de pantalla */
export function describir(repo: Repo): string {
  const n = Object.keys(repo.commits).length;
  const ramas = repo.ordenRamas.map((r) => `${r} en ${repo.ramas[r]}`).join(', ');
  const head = repo.head.tipo === 'rama' ? `HEAD en la rama ${repo.head.rama}` : `HEAD desacoplado en ${repo.head.commit}`;
  const seg = Object.entries(repo.seguimiento ?? {}).map(([k, id]) => `${k} en ${id}`).join(', ');
  const vivos = alcanzables(repo);
  const huerfanos = Object.keys(repo.commits).filter((id) => !vivos.has(id)).length;
  return `${n} commit${n === 1 ? '' : 's'}${huerfanos ? ` (${huerfanos} sin rama, solo en el reflog)` : ''}. Ramas: ${ramas || 'ninguna'}.${seg ? ` Seguimiento: ${seg}.` : ''} ${head}.`;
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
