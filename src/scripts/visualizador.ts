// Da vida a cada visualizador: botones, pasos, teclado. El dibujo es el mismo que en el servidor.
import { columnasDe, dibujarAreas, dibujarGithub, dibujarGrafo, repoDeGithub } from '../lib/visualizador/dibujar';
import type { Paso } from '../lib/visualizador/pasos';
import type { Quien } from '../lib/visualizador/quien';

export function iniciarVisualizadores() {
  document.querySelectorAll<HTMLElement>('[data-visualizador]:not([data-listo])').forEach(iniciar);
}

function iniciar(raiz: HTMLElement) {
  raiz.dataset.listo = '';
  const pasos: (Paso & Quien)[] = JSON.parse(raiz.querySelector('[data-pasos]')!.textContent!);
  const doble = raiz.hasAttribute('data-doble');
  const github = raiz.querySelector<HTMLElement>('[data-github]');
  const ghUrl = raiz.querySelector<HTMLElement>('[data-gh-url]');
  const prompt = raiz.querySelector<HTMLElement>('[data-prompt]')!;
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
    const columnas = doble ? columnasDe(p.repo, repoDeGithub(p.repo)?.srv) : undefined;
    grafo.innerHTML = dibujarGrafo(p.repo, { nuevo: p.nuevo, columnas });
    if (github) github.innerHTML = dibujarGithub(p.repo, { nuevo: p.nuevoGh, columnas });
    if (ghUrl) ghUrl.textContent = repoDeGithub(p.repo)?.url.replace(/^https?:\/\//, '') ?? 'todavía no hay repositorio';
    if (doble) igualarEscala(raiz);
    prompt.textContent = p.prompt;
    prompt.className = `v-prompt${p.quien ? ` es-${p.quien}` : ''}`;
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

  if (doble) {
    igualarEscala(raiz);
    new ResizeObserver(() => igualarEscala(raiz)).observe(grafo);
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

/**
 * Andén doble: los dos grafos (GitHub y tu computadora) con la misma escala, la que hace entrar
 * al más ancho en la columna de tu computadora. Así un mismo commit queda en la misma columna.
 */
export function igualarEscala(raiz: HTMLElement) {
  const svgs = [...raiz.querySelectorAll<SVGSVGElement>('[data-github] svg.grafo, [data-grafo] svg.grafo')];
  const local = raiz.querySelector<HTMLElement>('[data-grafo]');
  if (!local || !svgs.length) return;
  const estilo = getComputedStyle(local);
  const disponible = local.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
  const anchoDe = (s: SVGSVGElement) => s.viewBox.baseVal?.width || 0;
  const maximo = Math.max(...svgs.map(anchoDe));
  const escala = maximo > 0 ? Math.min(1, disponible / maximo) : 1;
  for (const s of svgs) s.style.width = `${anchoDe(s) * escala}px`;
}
