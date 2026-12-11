// Objetivos de una misión: condiciones sobre el estado del repositorio simulado.
// Son datos (no funciones) para poder escribirlos en el MDX y mandarlos al navegador.

import { leerWorkflow } from './actions.ts';
import { ancestros, buscarServidor, conflictosDePr, diferencias, arbolDeHead, cambiosPreparados, commitDeHead, estadoTrabajo, resolverCommit, type Repo } from './motor.ts';

export type Comprobacion =
  /** Commits alcanzables desde la rama (o HEAD) */
  | { tipo: 'commits'; rama?: string; min?: number; exacto?: number }
  /** Algún commit alcanzable desde la rama (o HEAD) con ese texto en el mensaje (sin distinguir mayúsculas) */
  | { tipo: 'mensaje'; texto: string; rama?: string }
  /** Hay un commit (alcanzable desde HEAD) con ese texto en el mensaje que cambió exactamente esos archivos */
  | { tipo: 'cambios'; texto: string; archivos: string[] }
  /** El último commit de la rama (o HEAD) tiene ese texto en el mensaje */
  | { tipo: 'ultimo'; texto: string; rama?: string }
  | { tipo: 'rama'; nombre: string; existe?: boolean }
  /** HEAD está en esa rama */
  | { tipo: 'en-rama'; rama: string }
  /** Un archivo en el directorio de trabajo, en staging o en el último commit de una rama (o HEAD) */
  | { tipo: 'archivo'; nombre: string; donde: 'trabajo' | 'staging' | 'commit'; rama?: string; existe?: boolean; contiene?: string | string[]; noContiene?: string }
  /** Nada preparado ni modificado; los archivos ignorados no cuentan. Con `sinNuevos`, tampoco archivos sin seguimiento */
  | { tipo: 'limpio'; sinNuevos?: boolean }
  /** Algo preparado (o nada, con `nada`) */
  | { tipo: 'preparado'; nombre?: string; nada?: boolean }
  /** El archivo está sin seguimiento e ignorado por .gitignore */
  | { tipo: 'ignorado'; nombre: string }
  /** Todos los commits de `rama` están en `en` */
  | { tipo: 'fusionada'; rama: string; en: string }
  /** `rama` contiene la punta de `sobre`: está al día con ella */
  | { tipo: 'contiene'; rama: string; sobre: string }
  /** Ningún commit de fusión en la historia de la rama */
  | { tipo: 'lineal'; rama: string }
  /** Hay un commit de fusión en la rama */
  | { tipo: 'hay-fusion'; rama: string }
  /** Ningún conflicto ni fusión a medias */
  | { tipo: 'sin-fusion-pendiente' }
  /** La etiqueta existe; con `mensaje`, apunta a un commit con ese texto; con `anotada`, tiene mensaje propio; con `en`, apunta a la punta de esa rama */
  | { tipo: 'tag'; nombre: string; mensaje?: string; anotada?: boolean; en?: string }
  | { tipo: 'stash'; cantidad: number }
  /** Sin búsqueda de git bisect en curso */
  | { tipo: 'sin-bisect' }
  /** Remoto configurado (con esa URL, si se da); con `existe: false`, que no esté */
  | { tipo: 'remoto'; nombre: string; url?: string; existe?: boolean }
  /** En GitHub (el repositorio de origin): la rama existe (o no), tiene un commit con ese texto,
   *  contiene la punta de una rama local, o su historia es lineal */
  | { tipo: 'github'; rama: string; existe?: boolean; mensaje?: string; contieneLocal?: string; lineal?: boolean }
  /** La rama local, su rama de seguimiento y la de GitHub apuntan al mismo commit */
  | { tipo: 'sincronizada'; rama: string }
  /** La rama local sigue a esa rama remota (origin/main) */
  | { tipo: 'upstream'; rama: string; de: string }
  /** La rama de seguimiento (origin/x) existe en tu repositorio, o ya no (tras podar) */
  | { tipo: 'seguimiento'; nombre: string; existe?: boolean }
  /** El issue #n de GitHub está abierto o cerrado (con ese motivo, si se da; con `porCommit`, cerrado por un commit) */
  | { tipo: 'issue'; numero: number; estado: 'abierto' | 'cerrado'; motivo?: 'completado' | 'no planificado' | 'duplicado'; porCommit?: boolean }
  /** GitHub tiene la etiqueta (y, si se da, en el commit con ese mensaje, o anotada) */
  | { tipo: 'tag-github'; nombre: string; mensaje?: string; anotada?: boolean }
  /** El PR #n de GitHub está en ese estado (con ese método de fusión, o con o sin conflictos, si se da) */
  | { tipo: 'pr'; numero: number; estado: 'abierto' | 'fusionado' | 'cerrado'; metodo?: 'merge' | 'squash' | 'rebase'; conflictos?: boolean; base?: string }
  /** La última ejecución de GitHub Actions (de ese workflow o evento, si se da) terminó así; con `job`, ese job
   *  (todas sus combinaciones, si es una matriz) terminó en `jobEstado`. `log`: algún paso lo muestra.
   *  `combinaciones`: cuántos jobs de ese id corrieron. `artefacto`: lo subió. `salida`: el job dejó esa salida */
  | { tipo: 'ejecucion'; estado?: 'ok' | 'falla' | 'cancelado' | 'esperando'; workflow?: string; evento?: string; mensaje?: string; rama?: string; job?: string; jobEstado?: 'ok' | 'falla' | 'saltado' | 'cancelado' | 'esperando' | 'pendiente'; log?: string; sinLog?: string; combinaciones?: number; artefacto?: string; salida?: string; intento?: number }
  /** Cuántas ejecuciones hay de ese workflow (o de todos) */
  | { tipo: 'ejecuciones'; workflow?: string; evento?: string; mensaje?: string; rama?: string; total: number; /** además, que en GitHub haya un commit con ese mensaje */ conCommit?: boolean }
  /** El workflow está en la rama por defecto de GitHub, es válido y (si se da) corre con ese evento en esa rama,
   *  tiene ese job, que necesita a `needs`, usa una acción que empieza con `usa` y corre un comando que contiene `corre`.
   *  También: `rutas` (un patrón de paths), `cron`, `entrada` (de workflow_dispatch), `matriz` (variable de la matriz),
   *  `permiso` («issues: write», en el workflow o en el job), `salida` (outputs del job), `si` (un if que contiene ese texto),
   *  `contiene` / `noContiene` (texto del archivo) y `fijadoPorSha` (todas sus acciones usan un SHA) */
  | { tipo: 'workflow'; archivo: string; evento?: string; rama?: string; job?: string; needs?: string; usa?: string; corre?: string;
      rutas?: string; cron?: boolean; entrada?: string; matriz?: string; permiso?: string; salida?: string; si?: string;
      contiene?: string; noContiene?: string; fijadoPorSha?: boolean }
  /** Un secret (o una variable, con su valor si se da) existe en el repositorio de GitHub */
  | { tipo: 'secreto'; nombre: string; existe?: boolean }
  | { tipo: 'variable'; nombre: string; valor?: string }
  /** En GitHub hay una release con esa etiqueta */
  | { tipo: 'release'; tag: string; notas?: boolean; porWorkflow?: boolean }
  /** Un despliegue en un environment (el último de ese environment), con su estado y, si se pide, el mensaje del commit */
  | { tipo: 'despliegue'; entorno: string; estado?: 'activo' | 'inactivo' | 'falla'; mensaje?: string; url?: string; total?: number }
  /** Un environment configurado en GitHub, con sus reglas */
  | { tipo: 'entorno'; nombre: string; revisor?: string; rama?: string; secreto?: string }
  /** GitHub Pages activado (Source: GitHub Actions) y, si se pide, esos archivos publicados */
  | { tipo: 'pages'; publicado?: string[]; sinPublicar?: string[] };

export interface Objetivo {
  /** Lo que ve el alumno (HTML simple) */
  que: string;
  comprobar: Comprobacion;
}

const incluye = (texto: string, aguja: string) => texto.toLowerCase().includes(aguja.toLowerCase());

/** El repositorio de GitHub al que apunta origin */
function github(repo: Repo): Repo | null {
  const url = repo.remotos?.origin;
  return url ? buscarServidor(repo, url)?.srv ?? null : null;
}

function punta(repo: Repo, rama?: string): string | null {
  if (!rama) return commitDeHead(repo);
  return repo.ramas[rama] ?? resolverCommit(repo, rama);
}

function historia(repo: Repo, rama?: string): string[] {
  const p = punta(repo, rama);
  return p ? [...ancestros(repo, p)] : [];
}

export function cumple(repo: Repo, c: Comprobacion): boolean {
  switch (c.tipo) {
    case 'commits': {
      const n = historia(repo, c.rama).length;
      return (c.exacto === undefined || n === c.exacto) && (c.min === undefined || n >= c.min);
    }
    case 'mensaje': return historia(repo, c.rama).some((id) => incluye(repo.commits[id].mensaje, c.texto));
    case 'cambios': {
      const esperados = [...c.archivos].sort().join('|');
      return historia(repo).some((id) => {
        const commit = repo.commits[id];
        if (!incluye(commit.mensaje, c.texto)) return false;
        const antes = commit.padres[0] ? repo.commits[commit.padres[0]].arbol : {};
        return Object.keys(diferencias(antes, commit.arbol)).sort().join('|') === esperados;
      });
    }
    case 'ultimo': {
      const p = punta(repo, c.rama);
      return Boolean(p && incluye(repo.commits[p].mensaje, c.texto));
    }
    case 'rama': return (c.nombre in repo.ramas) === (c.existe ?? true);
    case 'en-rama': return repo.head.tipo === 'rama' && repo.head.rama === c.rama;
    case 'archivo': {
      const archivos = c.donde === 'trabajo' ? repo.trabajo
        : c.donde === 'staging' ? repo.indice
        : c.rama ? (punta(repo, c.rama) ? repo.commits[punta(repo, c.rama)!].arbol : {})
        : arbolDeHead(repo);
      const existe = c.nombre in archivos;
      if (existe !== (c.existe ?? true)) return false;
      if (!existe) return true;
      const t = archivos[c.nombre];
      const deben = c.contiene === undefined ? [] : Array.isArray(c.contiene) ? c.contiene : [c.contiene];
      return deben.every((x) => t.includes(x)) && (c.noContiene === undefined || !t.includes(c.noContiene));
    }
    case 'limpio': {
      if (repo.fusion) return false;
      if (Object.keys(cambiosPreparados(repo)).length) return false;
      return Object.values(estadoTrabajo(repo)).every((e) => e === 'igual' || e === 'ignorado' || (!c.sinNuevos && e === 'sin-seguimiento'));
    }
    case 'preparado': {
      const p = cambiosPreparados(repo);
      if (c.nada) return Object.keys(p).length === 0;
      return c.nombre ? c.nombre in p : Object.keys(p).length > 0;
    }
    case 'ignorado': return c.nombre in repo.trabajo && estadoTrabajo(repo)[c.nombre] === 'ignorado';
    case 'fusionada': {
      const a = punta(repo, c.rama), b = punta(repo, c.en);
      return Boolean(a && b && ancestros(repo, b).has(a));
    }
    case 'contiene': {
      const a = punta(repo, c.rama), b = punta(repo, c.sobre);
      return Boolean(a && b && ancestros(repo, a).has(b));
    }
    case 'lineal': return historia(repo, c.rama).every((id) => repo.commits[id].padres.length <= 1);
    case 'hay-fusion': return historia(repo, c.rama).some((id) => repo.commits[id].padres.length > 1);
    case 'sin-fusion-pendiente': return !repo.fusion;
    case 'tag': {
      const t = repo.tags?.[c.nombre];
      if (!t) return false;
      if (c.anotada && !t.mensaje) return false;
      if (c.en && t.id !== punta(repo, c.en)) return false;
      return c.mensaje === undefined || incluye(repo.commits[t.id]?.mensaje ?? '', c.mensaje);
    }
    case 'stash': return (repo.stash?.length ?? 0) === c.cantidad;
    case 'sin-bisect': return !repo.bisect;
    case 'remoto': {
      const url = repo.remotos?.[c.nombre];
      if ((url !== undefined) !== (c.existe ?? true)) return false;
      return !c.url || url === undefined || url.replace(/\.git$/, '') === c.url.replace(/\.git$/, '');
    }
    case 'github': {
      const srv = github(repo);
      const p = srv?.ramas[c.rama];
      if (Boolean(p) !== (c.existe ?? true)) return false;
      if (!p || !srv) return true;
      const h = [...ancestros(srv, p)];
      if (c.mensaje !== undefined && !h.some((id) => incluye(srv.commits[id].mensaje, c.mensaje!))) return false;
      if (c.contieneLocal !== undefined) {
        const local = punta(repo, c.contieneLocal);
        if (!local || !h.includes(local)) return false;
      }
      return !c.lineal || h.every((id) => srv.commits[id].padres.length <= 1);
    }
    case 'sincronizada': {
      const local = repo.ramas[c.rama];
      const up = repo.upstream?.[c.rama];
      const srv = github(repo);
      return Boolean(local && up && repo.seguimiento?.[up] === local && srv?.ramas[up.slice(up.indexOf('/') + 1)] === local);
    }
    case 'upstream': return repo.upstream?.[c.rama] === c.de;
    case 'seguimiento': return (c.nombre in (repo.seguimiento ?? {})) === (c.existe ?? true);
    case 'tag-github': {
      const srv = github(repo);
      const t = srv?.tags?.[c.nombre];
      if (!srv || !t) return false;
      if (c.anotada && !t.mensaje) return false;
      return c.mensaje === undefined || incluye(srv.commits[t.id]?.mensaje ?? '', c.mensaje);
    }
    case 'pr': {
      // Si origin es un fork, los PR están en el repositorio original
      const propio = github(repo);
      const srv = propio?.prs?.some((x) => x.n === c.numero) ? propio : propio?.forkDe ? repo.servidor?.[propio.forkDe] : propio;
      const pr = srv?.prs?.find((x) => x.n === c.numero);
      if (!srv || !pr || pr.estado !== c.estado) return false;
      if (c.metodo && pr.metodo !== c.metodo) return false;
      if (c.base && pr.base !== c.base) return false;
      return c.conflictos === undefined || (conflictosDePr(srv, pr).length > 0) === c.conflictos;
    }
    case 'ejecucion': {
      const srvE = github(repo);
      const e = [...(srvE?.ejecuciones ?? [])].reverse().find((x) => (!c.workflow || x.workflow === c.workflow || x.archivo.endsWith(c.workflow)) && (!c.evento || x.evento === c.evento)
        && (!c.mensaje || Boolean(srvE?.commits[x.commit]?.mensaje.includes(c.mensaje))) && (!c.rama || x.rama === c.rama));
      if (!e || (c.estado && e.estado !== c.estado)) return false;
      if (c.intento && (e.intento ?? 1) < c.intento) return false;
      const jobs = c.job ? e.jobs.filter((j) => j.id === c.job || j.id.startsWith(`${c.job} / `)) : e.jobs;
      if (c.job && !jobs.length) return false;
      if (c.jobEstado && !jobs.every((j) => j.estado === c.jobEstado)) return false;
      if (c.job && !c.jobEstado && c.estado && c.estado !== 'cancelado' && !jobs.some((j) => j.estado === c.estado)) return false;
      if (c.combinaciones !== undefined && jobs.length !== c.combinaciones) return false;
      const log = jobs.flatMap((j) => j.pasos.flatMap((p) => p.log)).join('\n');
      if (c.log && !log.includes(c.log)) return false;
      if (c.sinLog && log.includes(c.sinLog)) return false;
      if (c.artefacto && !e.artefactos?.some((a) => a.nombre === c.artefacto)) return false;
      if (c.salida && !jobs.some((j) => j.salidas && c.salida! in j.salidas)) return false;
      return true;
    }
    case 'ejecuciones': {
      const srvR = github(repo);
      const runs = (srvR?.ejecuciones ?? []).filter((x) => (!c.workflow || x.workflow === c.workflow || x.archivo.endsWith(c.workflow)) && (!c.evento || x.evento === c.evento)
        && (!c.mensaje || Boolean(srvR?.commits[x.commit]?.mensaje.includes(c.mensaje))) && (!c.rama || x.rama === c.rama));
      if (c.conCommit && c.mensaje && !Object.values(srvR?.commits ?? {}).some((x) => x.mensaje.includes(c.mensaje!))) return false;
      return runs.length === c.total;
    }
    case 'release': {
      const r = github(repo)?.releases?.find((x) => x.tag === c.tag);
      return Boolean(r && (!c.notas || r.notas?.length) && (!c.porWorkflow || r.autor === 'github-actions'));
    }
    case 'despliegue': {
      const srvD = github(repo);
      const suyos = (srvD?.despliegues ?? []).filter((x) => x.entorno === c.entorno);
      if (c.total !== undefined && suyos.length !== c.total) return false;
      const d = suyos.at(-1);
      if (!d) return false;
      if (c.estado && d.estado !== c.estado) return false;
      if (c.url && !d.url?.includes(c.url)) return false;
      if (c.mensaje && !srvD?.commits[d.commit]?.mensaje.includes(c.mensaje)) return false;
      return true;
    }
    case 'entorno': {
      const e = github(repo)?.entornos?.[c.nombre];
      if (!e) return false;
      if (c.revisor && !e.revisores?.includes(c.revisor)) return false;
      if (c.rama && !e.ramas?.includes(c.rama)) return false;
      if (c.secreto && !(c.secreto in (e.secretos ?? {}))) return false;
      return true;
    }
    case 'pages': {
      const pg = github(repo)?.pages;
      if (!pg) return false;
      if (c.publicado && !c.publicado.every((a) => pg.sitio?.archivos.includes(a))) return false;
      if (c.sinPublicar && c.sinPublicar.some((a) => pg.sitio?.archivos.includes(a))) return false;
      return true;
    }
    case 'secreto': return (c.nombre in (github(repo)?.secretos ?? {})) === (c.existe ?? true);
    case 'variable': { const v = github(repo)?.variables?.[c.nombre]; return v !== undefined && (c.valor === undefined || v === c.valor); }
    case 'workflow': {
      const srv = github(repo);
      const defecto = srv?.head.tipo === 'rama' ? srv.head.rama : 'main';
      const punta = srv?.ramas[defecto];
      const texto = punta ? srv!.commits[punta].arbol[c.archivo] : undefined;
      if (texto === undefined) return false;
      if (c.contiene && !texto.includes(c.contiene)) return false;
      if (c.noContiene && texto.includes(c.noContiene)) return false;
      const wf = leerWorkflow(texto, c.archivo).workflow;
      if (!wf) return false;
      if (c.evento) {
        const d = wf.on[c.evento];
        if (!d) return false;
        if (c.rama && d.ramas && !d.ramas.includes(c.rama)) return false;
        // rutas: '*' acepta cualquier filtro por ruta (paths o paths-ignore)
        if (c.rutas === '*' ? !(d.rutas?.length || d.rutasFuera?.length) : c.rutas && !(d.rutas ?? []).includes(c.rutas)) return false;
        if (c.entrada && !(c.entrada in (d.entradas ?? {}))) return false;
      }
      if (c.cron && !wf.on.schedule?.cron?.length) return false;
      if (c.fijadoPorSha && wf.jobs.some((j) => j.pasos.some((p) => p.uses && !/@[0-9a-f]{40}$/.test(p.uses)))) return false;
      const jobs = c.job ? wf.jobs.filter((j) => j.id === c.job) : wf.jobs;
      if (!jobs.length) return false;
      const [permiso, nivel] = (c.permiso ?? '').split(':').map((x) => x.trim());
      return jobs.some((j) => (!c.needs || j.needs.includes(c.needs))
        && (!c.usa || j.usa?.startsWith(c.usa) || j.pasos.some((p) => p.uses?.startsWith(c.usa!)))
        && (!c.corre || j.pasos.some((p) => p.run?.includes(c.corre!)))
        && (!c.matriz || Boolean(j.matriz?.ejes[c.matriz]))
        && (!c.salida || c.salida in j.salidas)
        && (!c.si || Boolean(j.si?.includes(c.si)) || j.pasos.some((p) => p.si?.includes(c.si!)))
        && (!permiso || (j.permisos ?? wf.permisos ?? {})[permiso] === nivel));
    }
    case 'issue': {
      const i = github(repo)?.issues?.find((x) => x.n === c.numero);
      if (!i || i.estado !== c.estado) return false;
      if (c.motivo && i.motivo !== c.motivo) return false;
      return !c.porCommit || Boolean(i.cerradoPor);
    }
  }
}

/** Estado de cada objetivo, en orden */
export const evaluar = (repo: Repo, objetivos: Objetivo[]) => objetivos.map((o) => cumple(repo, o.comprobar));
