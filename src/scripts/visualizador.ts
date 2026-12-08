// Da vida a cada visualizador: botones, pasos, teclado. El dibujo es el mismo que en el servidor.
import { dibujarAreas, dibujarGrafo } from '../lib/visualizador/dibujar';
import type { Paso } from '../lib/visualizador/pasos';

export function iniciarVisualizadores() {
  document.querySelectorAll<HTMLElement>('[data-visualizador]:not([data-listo])').forEach(iniciar);
}

function iniciar(raiz: HTMLElement) {
  raiz.dataset.listo = '';
  const pasos: Paso[] = JSON.parse(raiz.querySelector('[data-pasos]')!.textContent!);
  const $ = <T extends Element>(s: string) => raiz.querySelector<T>(s)!;
  const grafo = $<HTMLElement>('[data-grafo]');
  const areas = $<HTMLElement>('[data-areas]');
  const terminal = $<HTMLElement>('[data-terminal]');
  const cmd = $<HTMLElement>('[data-cmd]');
  const salida = $<HTMLElement>('[data-salida]');
  const texto = $<HTMLElement>('[data-texto]');
  const num = $<HTMLElement>('[data-num]');
  const anterior = $<HTMLButtonElement>('[data-anterior]');
  const siguiente = $<HTMLButtonElement>('[data-siguiente]');
  const vias = [...raiz.querySelectorAll<HTMLButtonElement>('[data-ir]')];
  let actual = 0;

  function ir(i: number) {
    actual = Math.max(0, Math.min(pasos.length - 1, i));
    const p = pasos[actual];
    grafo.innerHTML = dibujarGrafo(p.repo, { nuevo: p.nuevo });
    areas.innerHTML = dibujarAreas(p.repo);
    terminal.hidden = !p.cmd;
    cmd.textContent = p.cmd ?? '';
    salida.hidden = !p.salida;
    salida.textContent = p.salida;
    salida.classList.toggle('es-error', p.error);
    texto.innerHTML = p.texto;
    num.textContent = String(actual + 1);
    anterior.disabled = actual === 0;
    siguiente.disabled = actual === pasos.length - 1;
    vias.forEach((v, k) => {
      v.classList.toggle('hecho', k < actual);
      if (k === actual) v.setAttribute('aria-current', 'step');
      else v.removeAttribute('aria-current');
    });
  }

  anterior.addEventListener('click', () => ir(actual - 1));
  siguiente.addEventListener('click', () => ir(actual + 1));
  vias.forEach((v) => v.addEventListener('click', () => ir(Number(v.dataset.ir))));
  // Flechas del teclado solo mientras el foco está dentro de este visualizador
  raiz.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { ir(actual + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { ir(actual - 1); e.preventDefault(); }
  });
}
