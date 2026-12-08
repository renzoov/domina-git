// Objetivos de una misión: condiciones sobre el estado del repositorio simulado.
// Son datos (no funciones) para poder escribirlos en el MDX y mandarlos al navegador.

import { ancestros, diferencias, arbolDeHead, cambiosPreparados, commitDeHead, estadoTrabajo, resolverCommit, type Repo } from './motor.ts';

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
  | { tipo: 'sin-bisect' };

export interface Objetivo {
  /** Lo que ve el alumno (HTML simple) */
  que: string;
  comprobar: Comprobacion;
}

const incluye = (texto: string, aguja: string) => texto.toLowerCase().includes(aguja.toLowerCase());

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
  }
}

/** Estado de cada objetivo, en orden */
export const evaluar = (repo: Repo, objetivos: Objetivo[]) => objetivos.map((o) => cumple(repo, o.comprobar));
