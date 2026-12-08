// Calcula, al compilar, el estado de cada paso de un visualizador a partir de sus comandos.

import { commitDeHead, ejecutar, ejecutarTodo, repoVacio, type Repo } from '../motor/motor.ts';
import { repoDeGithub } from './dibujar.ts';

export interface PasoEntrada {
  /** Línea de comando que se ejecuta en este paso */
  cmd: string;
  /** Explicación del paso (HTML simple) */
  texto: string;
}

export interface Paso {
  cmd: string | null;
  texto: string;
  salida: string;
  error: boolean;
  repo: Repo;
  /** Commit creado en este paso, para resaltarlo */
  nuevo: string | null;
  /** Commit que llegó a GitHub en este paso (un push), para resaltarlo arriba */
  nuevoGh?: string | null;
}

/** El commit más reciente que está en GitHub ahora y no estaba antes */
export function nuevoEnGithub(antes: Repo, despues: Repo): string | null {
  const a = repoDeGithub(antes)?.srv.commits ?? {};
  const d = repoDeGithub(despues)?.srv.commits ?? {};
  const nuevos = Object.values(d).filter((c) => !(c.id in a)).sort((x, y) => y.orden - x.orden);
  return nuevos[0]?.id ?? null;
}

/**
 * El paso 0 es el punto de partida (tras la preparación); cada paso siguiente ejecuta un comando.
 * Si un comando de la preparación falla, la compilación se detiene: es un error de la lección.
 */
export function calcularPasos(preparacion: string[], pasos: PasoEntrada[], inicio: string): Paso[] {
  const r: Paso[] = [];
  let repo = preparacion.length ? ejecutarTodo(repoVacio(), preparacion).repo : repoVacio();
  r.push({ cmd: null, texto: inicio, salida: '', error: false, repo, nuevo: null });
  for (const p of pasos) {
    const antes = new Set(Object.keys(repo.commits));
    const res = ejecutar(repo, p.cmd);
    const previo = repo;
    repo = res.repo;
    const id = commitDeHead(repo);
    r.push({ cmd: p.cmd, texto: p.texto, salida: res.salida, error: res.error, repo, nuevo: id && !antes.has(id) ? id : null, nuevoGh: nuevoEnGithub(previo, repo) });
  }
  return r;
}
