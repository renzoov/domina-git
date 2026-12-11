// Dibuja un estado del motor: el grafo de commits como mapa de metro (SVG) y las tres áreas (HTML).
// Son funciones puras que devuelven texto, así el primer paso se dibuja en el servidor y los
// demás en el navegador con el mismo código.

import { checksDe, estadoCheck, type Ejecucion, type JobEjecucion } from '../motor/actions.ts';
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
  /** Resultado de los checks de GitHub Actions de cada commit: ✓ o ✗ junto a la estación */
  checks?: Record<string, 'ok' | 'falla'>;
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
      ${op.checks?.[c.id] ? marcaCheck(n.x + 16, n.y - 16, op.checks[c.id]) : ''}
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

/** ✓ o ✗ de los checks de un commit, en un círculo chico */
function marcaCheck(x: number, y: number, estado: 'ok' | 'falla'): string {
  const ok = estado === 'ok';
  return `<g class="g-check es-${estado}"><title>${ok ? 'Checks: todos pasaron' : 'Checks: alguno falló'}</title><circle cx="${x}" cy="${y}" r="8"/><text x="${x}" y="${y + 4}" text-anchor="middle">${ok ? '✓' : '✗'}</text></g>`;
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
  const checks: Record<string, 'ok' | 'falla'> = {};
  for (const id of new Set((srv.ejecuciones ?? []).map((e) => e.commit))) { const c = checksDe(srv, id); if (c) checks[id] = c; }
  return dibujarGrafo(visto, {
    ...op, sinHead: true, colores: repo.colores, vacio: 'Repositorio vacío', checks,
    etiqueta: `GitHub, ${url}: ${ramas ? describir(srv).replace(/ HEAD [^.]*\.$/, '') : 'repositorio vacío, sin commits'}`,
  }) + dibujarInsignias(srv) + dibujarActions(srv) + dibujarEntornos(srv) + dibujarAjustesActions(srv) + dibujarIssues(srv) + dibujarPrs(srv) + dibujarReleases(srv);
}

// ---------- GitHub Actions: la ejecución como una línea de metro ----------

const COLOR_JOB = { ok: '#45C08A', falla: '#F25F5C', saltado: '#3A3E46', cancelado: '#9CA1AA', esperando: '#F5A524', pendiente: '#3A3E46' } as const;
const SIMBOLO = { ok: '✓', falla: '✗', saltado: '–', cancelado: '⊘', esperando: '⏳', pendiente: '·' } as const;
const NOMBRE_ESTADO = { ok: 'pasó', falla: 'falló', saltado: 'no corrió', cancelado: 'cancelado', esperando: 'espera aprobación', pendiente: 'en espera' } as const;
const quieto = (x: string) => x === 'saltado' || x === 'pendiente';

/** Nivel de cada job (por su id): 0 si no necesita a nadie; si no, uno más que el más alto de los que necesita */
function niveles(jobs: JobEjecucion[]): Map<string, number> {
  const r = new Map<string, number>();
  const de = (id: string, visitados = new Set<string>()): number => {
    if (r.has(id)) return r.get(id)!;
    if (visitados.has(id)) return 0;
    visitados.add(id);
    const j = jobs.find((x) => x.id === id);
    const n = j && j.needs.length ? 1 + Math.max(...j.needs.map((x) => de(x, visitados))) : 0;
    r.set(id, n);
    return n;
  };
  jobs.forEach((j) => de(j.id));
  return r;
}

/** El texto del evento en la píldora: «push», «pull_request · opened», «schedule» */
const textoEvento = (e: Ejecucion) => e.evento;

/** El dibujo de una ejecución: el evento y los jobs como estaciones. En horizontal o en vertical (celular) */
function lineaDeEjecucion(e: Ejecucion, vertical: boolean): string {
  const nivel = niveles(e.jobs);
  const porNivel = new Map<number, JobEjecucion[]>();
  e.jobs.forEach((j) => porNivel.set(nivel.get(j.id)!, [...(porNivel.get(nivel.get(j.id)!) ?? []), j]));
  const maxFila = Math.max(...[...porNivel.values()].map((l) => l.length));
  const PASO = 190, FILA_J = 92, INICIO = 170;
  const pos = new Map<string, { x: number; y: number }>();
  for (const [n, lista] of porNivel) {
    lista.forEach((j, k) => {
      const a = INICIO + n * PASO;
      const b = 56 + (k - (lista.length - 1) / 2) * FILA_J + ((maxFila - 1) * FILA_J) / 2;
      pos.set(j.clave, vertical ? { x: b - 10, y: a - 40 } : { x: a, y: b - 4 });
    });
  }
  const cantidadNiveles = Math.max(...nivel.values()) + 1;
  // En vertical, las etiquetas van al costado: más ancho si son largas (matrices)
  const largo = Math.max(...e.jobs.map((j) => j.nombre.length));
  const ancho = vertical ? maxFila * FILA_J + 120 + Math.max(50, largo * 4) : INICIO + (cantidadNiveles - 1) * PASO + 120 + Math.max(0, largo * 7.8 - 180) / 2;
  const alto = vertical ? INICIO + (cantidadNiveles - 1) * PASO + 30 : 40 + maxFila * FILA_J;
  const ev = vertical ? { x: 46 + ((maxFila - 1) * FILA_J) / 2, y: 34 } : { x: 62, y: 52 + ((maxFila - 1) * FILA_J) / 2 };
  const via = (a: { x: number; y: number }, b: { x: number; y: number }, viva: boolean) => {
    const d = vertical
      ? `M${a.x} ${a.y} C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}`
      : `M${a.x} ${a.y} C${(a.x + b.x) / 2} ${a.y} ${(a.x + b.x) / 2} ${b.y} ${b.x} ${b.y}`;
    return `<path d="${d}" class="ac-via${viva ? '' : ' es-muerta'}"/>`;
  };
  const vias: string[] = [];
  for (const j of e.jobs) {
    const b = pos.get(j.clave)!;
    const corrio = !quieto(j.estado);
    if (!j.needs.length) vias.push(via(ev, b, corrio));
    for (const n of j.needs) for (const h of e.jobs.filter((x) => x.id === n)) vias.push(via(pos.get(h.clave)!, b, corrio && h.estado === 'ok'));
  }
  const evTexto = textoEvento(e);
  const evW = evTexto.length * 8.4 + 26;
  const estaciones = e.jobs.map((j) => {
    const p = pos.get(j.clave)!;
    const r = quieto(j.estado) || j.estado === 'cancelado' ? 17 : 21;
    const meta = quieto(j.estado) ? (j.needs.length ? `needs: ${j.needs.map((x) => x.split(' / ').pop()).join(', ')}` : 'no corrió')
      : j.estado === 'cancelado' ? 'cancelado' : j.estado === 'esperando' ? `espera: ${j.entorno}` : j.entorno ? `${j.entorno} · ${j.segundos} s` : `${j.runsOn} · ${j.segundos} s`;
    const ets = vertical
      ? `<text x="${p.x + r + 10}" y="${p.y - 4}" class="ac-nombre">${esc(j.nombre)}</text><text x="${p.x + r + 10}" y="${p.y + 13}" class="ac-meta">${esc(meta)}</text>`
      : `<text x="${p.x}" y="${p.y + 44}" text-anchor="middle" class="ac-nombre">${esc(j.nombre)}</text><text x="${p.x}" y="${p.y + 61}" text-anchor="middle" class="ac-meta">${esc(meta)}</text>`;
    return `<g class="ac-job es-${j.estado}"><title>${esc(`${j.nombre}: ${NOMBRE_ESTADO[j.estado]}`)}</title>
      <circle cx="${p.x}" cy="${p.y}" r="${r}" style="stroke:${COLOR_JOB[j.estado]}"/>
      <text x="${p.x}" y="${p.y + 6}" text-anchor="middle" class="ac-simbolo" style="fill:${quieto(j.estado) ? '#9CA1AA' : COLOR_JOB[j.estado]}">${SIMBOLO[j.estado]}</text>
      ${ets}
    </g>`;
  }).join('');
  const etiqueta = `${evTexto} dispara ${e.jobs.map((j) => `${j.nombre}${j.needs.length ? ` (necesita a ${j.needs.join(' y ')})` : ''}: ${NOMBRE_ESTADO[j.estado]}`).join('; ')}`;
  return `<svg class="ac-linea ${vertical ? 'es-vertical' : 'es-horizontal'}" viewBox="0 0 ${Math.round(ancho)} ${alto}" style="--vb:${Math.round(ancho)}px" role="img" aria-label="${esc(etiqueta)}">
    <g fill="none">${vias.join('')}</g>
    <rect x="${ev.x - evW / 2}" y="${ev.y - 15}" width="${evW}" height="30" rx="15" class="ac-evento"/>
    <text x="${ev.x}" y="${ev.y + 5}" text-anchor="middle" class="ac-evento-texto">${esc(evTexto)}</text>
    ${estaciones}
  </svg>`;
}

/** El job que conviene mirar: el primero que falló; si no, el último que corrió */
function jobEnFoco(e: Ejecucion): JobEjecucion | undefined {
  return e.jobs.find((j) => j.estado === 'falla') ?? e.jobs.find((j) => j.estado === 'esperando') ?? [...e.jobs].reverse().find((j) => j.estado === 'ok') ?? e.jobs[0];
}

const ESTADO_RUN = { ok: '✓ PASÓ', falla: '✗ FALLÓ', cancelado: '⊘ CANCELADO', esperando: '⏳ ESPERA APROBACIÓN' } as const;
const ICONO_RUN = { ok: '✓', falla: '✗', cancelado: '⊘', esperando: '⏳' } as const;
const TEXTO_RUN = { ok: 'pasó', falla: 'falló', cancelado: 'cancelado', esperando: 'espera aprobación' } as const;

/** La pestaña Actions en el andén: la última ejecución, en detalle, y las anteriores en una lista */
export function dibujarActions(srv: Repo): string {
  const runs = srv.ejecuciones ?? [];
  if (!runs.length) return '';
  const e = runs.at(-1)!;
  const estado = `<span class="ac-estado es-${e.estado}">${ESTADO_RUN[e.estado]}</span>`;
  const detalle = [
    e.accion ? `${e.evento} · ${e.accion}` : e.evento,
    e.pr ? `PR #${e.pr}` : '',
    e.cron ? `cron ${e.cron}` : '',
    e.rama, e.commit,
    e.intento ? `intento ${e.intento}` : '',
  ].filter(Boolean).map(esc).join(' · ');
  const entradas = e.entradas && Object.keys(e.entradas).length ? `<p class="ac-entradas">Entradas: ${Object.entries(e.entradas).map(([k, v]) => `<code>${esc(k)}: ${esc(v)}</code>`).join(' ')}</p>` : '';
  let cuerpo: string;
  if (e.error) {
    cuerpo = `<pre class="ac-log">${esc(e.error)}</pre>`;
  } else {
    const j = jobEnFoco(e);
    const icono = (x: string) => (x === 'ok' ? '✓' : x === 'falla' ? '✗' : x === 'cancelado' ? '⊘' : x === 'esperando' ? '⏳' : '○');
    const pasos = (j?.pasos ?? []).map((p) => `<li class="ac-paso es-${p.estado}"><span class="ac-p-i" aria-hidden="true">${icono(p.estado)}</span><span class="ac-p-n">${esc(p.nombre)}</span><span class="solo-lector">: ${NOMBRE_ESTADO[p.estado]}</span><span class="ac-p-t">${quieto(p.estado) || p.estado === 'esperando' ? '—' : `${p.segundos} s`}</span></li>`).join('');
    const conLog = j?.pasos.find((p) => p.estado === 'falla') ?? [...(j?.pasos ?? [])].reverse().find((p) => p.log.length && p.nombre !== 'Complete job' && p.nombre !== 'Set up job' && p.estado !== 'saltado');
    const linea = (l: string) => (/error|Error|✖|No files|Warning|HTTP 4/.test(l) ? `<span class="ac-l-mal">${esc(l)}</span>` : /^Run /.test(l) ? `<span class="ac-l-run">${esc(l)}</span>` : esc(l));
    const log = conLog?.log.length ? `<pre class="ac-log${conLog.estado === 'falla' ? ' es-falla' : ''}" tabindex="0" aria-label="Log del paso ${esc(conLog.nombre)}">${conLog.log.map(linea).join('\n')}</pre>` : '';
    const salidas = j?.salidas ? `<p class="ac-entradas">Salidas de ${esc(j.nombre)}: ${Object.entries(j.salidas).map(([k, v]) => `<code>${esc(k)}: ${esc(v)}</code>`).join(' ')}</p>` : '';
    cuerpo = `<div class="ac-lineas">${lineaDeEjecucion(e, false)}${lineaDeEjecucion(e, true)}</div>`
      + (j && !quieto(j.estado) ? `<p class="ac-job-titulo">Job ${esc(j.nombre)}</p><ul class="ac-pasos">${pasos}</ul>${log}${salidas}` : '');
  }
  const artefactos = e.artefactos?.length ? `<p class="ac-entradas">Artefactos: ${e.artefactos.map((a) => `<code>📦 ${esc(a.nombre)} (${Object.keys(a.archivos).length} archivo${Object.keys(a.archivos).length === 1 ? '' : 's'})</code>`).join(' ')}</p>` : '';
  const resumen = e.resumen?.length ? `<div class="ac-resumen"><p class="ac-resumen-t">Resumen</p>${e.resumen.map((l) => `<p>${esc(l.replace(/^#+\s*/, ''))}</p>`).join('')}</div>` : '';
  const anteriores = runs.slice(0, -1).reverse().slice(0, 4).map((x) => `<li class="ac-ant es-${x.estado}"><span aria-hidden="true">${ICONO_RUN[x.estado]}</span> <span class="solo-lector">${TEXTO_RUN[x.estado]}: </span>${esc(x.workflow)} #${x.numero}${x.intento ? ` (intento ${x.intento})` : ''} <span class="ac-ant-meta">${esc(x.evento)} · ${esc(x.commit)}</span></li>`).join('');
  return `<div class="gh-issues gh-actions"><p class="gh-issues-titulo">Actions</p>
    <p class="ac-cab">${estado} <b>${esc(e.workflow)} #${e.numero}</b> <span class="ac-meta-t">${detalle}</span></p>
    ${entradas}${cuerpo}${artefactos}${resumen}
    ${anteriores ? `<p class="gh-issues-titulo gh-sub-titulo">Ejecuciones anteriores</p><ul class="ac-anteriores">${anteriores}</ul>` : ''}
  </div>`;
}

/** Environments: sus reglas, su último despliegue y, para GitHub Pages, lo que está publicado */
export function dibujarEntornos(srv: Repo): string {
  const nombres = [...new Set([...Object.keys(srv.entornos ?? {}), ...(srv.despliegues ?? []).map((x) => x.entorno)])];
  if (!nombres.length && !srv.pages) return '';
  const filas = nombres.map((n) => {
    const cfg = srv.entornos?.[n] ?? {};
    const suyos = (srv.despliegues ?? []).filter((x) => x.entorno === n);
    const activo = [...suyos].reverse().find((x) => x.estado === 'activo');
    const ultimo = suyos.at(-1);
    const reglas = [
      cfg.revisores?.length ? `revisores: ${cfg.revisores.join(', ')}` : '',
      cfg.ramas?.length ? `solo ${cfg.ramas.join(', ')}` : '',
      cfg.secretos && Object.keys(cfg.secretos).length ? `🔒 ${Object.keys(cfg.secretos).join(', ')}` : '',
    ].filter(Boolean);
    const estado = activo ? `activo · ${activo.commit}${activo.url ? ` · ${activo.url}` : ''}` : ultimo?.estado === 'falla' ? `falló · ${ultimo.commit}` : 'sin despliegues';
    const falloDespues = ultimo && ultimo !== activo && ultimo.estado === 'falla' && activo ? ` (el último, ${ultimo.commit}, falló)` : '';
    const sitio = n === 'github-pages' && srv.pages?.sitio ? `<span class="gh-i-estado">publicado: ${srv.pages.sitio.archivos.map(esc).join(', ')}</span>` : '';
    return `<li class="gh-issue gh-entorno${activo ? ' es-activo' : ''}"><span class="gh-entorno-n">${esc(n)}</span>${reglas.length ? ` <span class="gh-entorno-r">${esc(reglas.join(' · '))}</span>` : ''}<span class="gh-i-estado">${esc(estado + falloDespues)}</span>${sitio}</li>`;
  });
  const pages = srv.pages && !nombres.includes('github-pages') ? '<li class="gh-issue"><span class="gh-entorno-n">GitHub Pages</span><span class="gh-i-estado">Source: GitHub Actions · todavía sin publicar</span></li>' : '';
  return `<div class="gh-issues"><p class="gh-issues-titulo">Environments</p><ul>${filas.join('')}${pages}</ul></div>`;
}

/** Secrets y variables del repositorio (los secrets nunca se muestran) */
export function dibujarAjustesActions(srv: Repo): string {
  const sec = Object.keys(srv.secretos ?? {});
  const vars = Object.entries(srv.variables ?? {});
  if (!sec.length && !vars.length) return '';
  return `<div class="gh-issues"><p class="gh-issues-titulo">Secrets y variables</p><ul>
    ${sec.map((k) => `<li class="gh-issue"><span class="ac-candado" aria-hidden="true">🔒</span><code>${esc(k)}</code><span class="gh-i-estado">secret · ***</span></li>`).join('')}
    ${vars.map(([k, v]) => `<li class="gh-issue"><span class="ac-candado" aria-hidden="true">⚙</span><code>${esc(k)}</code><span class="gh-i-estado">variable · ${esc(v)}</span></li>`).join('')}
  </ul></div>`;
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

/** Los rulesets, con sus checks obligatorios */
function textoReglas(srv: Repo): string {
  return Object.entries(srv.reglas ?? {}).map(([r, x]) => `<p class="gh-regla">Ruleset en <b>${esc(r)}</b>: solo por pull request${x.aprobaciones ? `, con ${x.aprobaciones} aprobación` : ''}${x.checks?.length ? `; checks obligatorios: ${x.checks.map((c) => `<code>${esc(c)}</code>`).join(', ')}` : ''}</p>`).join('');
}

/** Insignias de estado en el README de la rama por defecto: «passing» o «failing» según la última ejecución del workflow */
function dibujarInsignias(srv: Repo): string {
  const defecto = srv.head.tipo === 'rama' ? srv.head.rama : 'main';
  const punta = srv.ramas[defecto];
  const readme = punta ? srv.commits[punta]?.arbol['README.md'] : undefined;
  if (!readme) return '';
  const insignias = [...readme.matchAll(/actions\/workflows\/([\w.-]+\.ya?ml)\/badge\.svg(?:\?([^)\s"]*))?/g)].map((m) => {
    const q = new URLSearchParams(m[2] ?? '');
    const rama = q.get('branch') ?? defecto, evento = q.get('event');
    const runs = (srv.ejecuciones ?? []).filter((e) => e.archivo === `.github/workflows/${m[1]}` && e.rama === rama && (!evento || e.evento === evento));
    const ultima = runs.at(-1);
    const nombre = ultima?.workflow ?? m[1].replace(/\.ya?ml$/, '');
    const estado = !ultima ? 'sin' : ultima.estado === 'ok' ? 'ok' : 'falla';
    const texto = { sin: 'no status', ok: 'passing', falla: 'failing' }[estado];
    return `<span class="gh-insignia"><span class="gh-ins-n">${esc(nombre)}</span><span class="gh-ins-e es-${estado}">${texto}</span></span>`;
  });
  if (!insignias.length) return '';
  return `<div class="gh-readme"><p class="gh-readme-t">README.md <span>(${esc(defecto)})</span></p><p class="gh-insignias">${insignias.join(' ')}</p></div>`;
}

/** Los pull requests: abiertos en verde (o gris si son borrador), fusionados en violeta, cerrados en rojo */
/** El estado de los checks de un PR abierto: los obligatorios por nombre; si no hay, el resumen de todos */
function textoChecks(srv: Repo, p: NonNullable<Repo['prs']>[number]): string {
  if (p.estado !== 'abierto') return '';
  const cabeza = cabezaDe(srv, p);
  if (!cabeza) return '';
  const obligatorios = srv.reglas?.[p.base]?.checks ?? [];
  if (obligatorios.length) {
    return obligatorios.map((c) => {
      const e = estadoCheck(srv, cabeza, c);
      return `${c} ${e === null ? '⏳ esperando' : e === 'ok' || e === 'saltado' ? '✓' : '✗'}`;
    }).join(', ');
  }
  const c = checksDe(srv, cabeza);
  return c === 'ok' ? 'checks ✓' : c === 'falla' ? 'checks ✗' : '';
}

function dibujarPrs(srv: Repo): string {
  const prs = srv.prs ?? [];
  if (!prs.length) return '';
  const fila = (p: NonNullable<Repo['prs']>[number]) => {
    const conflictos = p.estado === 'abierto' ? conflictosDePr(srv, p) : [];
    const clase = p.estado === 'abierto' ? (p.borrador ? 'borrador' : 'abierto') : p.estado === 'fusionado' ? 'completado' : 'cerrado';
    const metodo = { merge: 'merge', squash: 'squash', rebase: 'rebase' }[p.metodo ?? 'merge'];
    const estado = p.estado === 'fusionado' ? `fusionado (${metodo})`
      : p.estado === 'cerrado' ? 'cerrado'
      : [p.borrador ? 'borrador' : 'abierto', p.revision === 'aprobado' ? 'aprobado' : p.revision === 'cambios' ? 'cambios pedidos' : '', conflictos.length ? `conflicto en ${conflictos.join(', ')}` : '', textoChecks(srv, p)].filter(Boolean).join(' · ');
    const cabecera = p.desde ? `${p.desde.replace(/^https?:\/\/[^/]+\//, '').split('/')[0]}:${p.rama}` : p.rama;
    return `<li class="gh-issue gh-pr es-${clase}${conflictos.length ? ' con-conflicto' : ''}"><span class="gh-i-marca" aria-hidden="true"></span><span class="gh-i-texto"><span class="gh-i-n">#${p.n}</span> <span class="gh-i-titulo">${esc(p.titulo)}</span> <span class="gh-pr-ramas">${esc(cabecera)} → ${esc(p.base)}${p.autor && p.autor !== 'luis' ? ` · de ${esc(p.autor)}` : ''}</span></span><span class="gh-i-estado">${esc(estado)}</span></li>`;
  };
  const reglas = textoReglas(srv);
  return `<div class="gh-issues"><p class="gh-issues-titulo">Pull requests</p><ul>${prs.map(fila).join('')}</ul>${reglas}</div>`;
}

/** Los issues del repositorio de GitHub, debajo de su grafo: abiertos en verde, cerrados en violeta o gris */
function dibujarIssues(srv: Repo): string {
  const issues = srv.issues ?? [];
  if (!issues.length) {
    const reglas = srv.prs?.length ? '' : textoReglas(srv);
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
