// Calcula, al compilar, el estado de cada paso de un visualizador a partir de sus comandos.

import { commitDeHead, ejecutar, ejecutarTodo, repoVacio, type Repo } from '../motor/motor.ts';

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
    repo = res.repo;
    const id = commitDeHead(repo);
    r.push({ cmd: p.cmd, texto: p.texto, salida: res.salida, error: res.error, repo, nuevo: id && !antes.has(id) ? id : null });
  }
  return r;
}
