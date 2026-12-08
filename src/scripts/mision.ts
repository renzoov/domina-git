// Da vida a cada misión: terminal con el motor simulado, mapa en vivo y objetivos que se marcan solos.
import { ejecutar, type Repo } from '../lib/motor/motor';
import { cumple, type Comprobacion } from '../lib/motor/objetivos';
import { columnasDe, dibujarAreas, dibujarGithub, dibujarGrafo, repoDeGithub } from '../lib/visualizador/dibujar';
import { igualarEscala } from './visualizador';
import { ejercicioResuelto, marcarEjercicio } from './progreso';

interface Datos { inicial: Repo; objetivos: Comprobacion[]; aceptadas: string[]; hash: boolean }

export function iniciarMisiones() {
  document.querySelectorAll<HTMLElement>('[data-tipo="mision"]:not([data-mision-lista])').forEach(iniciar);
}

function iniciar(ej: HTMLElement) {
  ej.dataset.misionLista = '';
  const id = ej.dataset.ejercicio!;
  const datos: Datos = JSON.parse(ej.querySelector('[data-mision]')!.textContent!);
  const $ = <T extends Element>(s: string) => ej.querySelector<T>(s);
  const grafo = $<HTMLElement>('[data-grafo]')!;
  const areas = $<HTMLElement>('[data-areas]')!;
  const log = $<HTMLElement>('[data-log]')!;
  const form = $<HTMLFormElement>('[data-form]')!;
  const input = form.querySelector('input')!;
  const aviso = $<HTMLElement>('[data-aviso]')!;
  const items = [...ej.querySelectorAll<HTMLLIElement>('[data-objetivos] li:not([data-objetivo-respuesta])')];
  const itemRespuesta = $<HTMLLIElement>('[data-objetivo-respuesta]');
  const formRespuesta = $<HTMLFormElement>('[data-respuesta]');
  const ayuda = log.innerHTML;

  let repo: Repo = structuredClone(datos.inicial);
  let respondida = datos.aceptadas.length === 0;
  const historial: string[] = [];
  let enHistorial = 0;

  const marcar = (li: HTMLLIElement, ok: boolean) => {
    li.classList.toggle('ok', ok);
    li.querySelector('[data-estado]')!.textContent = ok ? ' (cumplido)' : ' (pendiente)';
  };

  function revisar() {
    const estados = datos.objetivos.map((c) => cumple(repo, c));
    estados.forEach((ok, i) => marcar(items[i], ok));
    if (itemRespuesta) marcar(itemRespuesta, respondida);
    if (estados.every(Boolean) && respondida && !ej.classList.contains('resuelto-ahora')) {
      ej.classList.add('resuelto', 'resuelto-ahora');
      marcarEjercicio(id);
      const r = $<HTMLElement>('[data-resultado]')!;
      r.hidden = false;
      const v = $<HTMLElement>('[data-veredicto]')!;
      v.textContent = '¡Misión cumplida!';
      v.className = 'ej-veredicto bien';
    }
  }

  const anden = $<HTMLElement>('.m-anden')!;
  const doble = anden.hasAttribute('data-doble');
  const github = $<HTMLElement>('[data-github]');
  const ghUrl = $<HTMLElement>('[data-gh-url]');

  function pintar() {
    const columnas = doble ? columnasDe(repo, repoDeGithub(repo)?.srv) : undefined;
    grafo.innerHTML = dibujarGrafo(repo, { columnas });
    if (github) github.innerHTML = dibujarGithub(repo, { columnas });
    if (ghUrl) ghUrl.textContent = repoDeGithub(repo)?.url.replace(/^https?:\/\//, '') ?? 'todavía no hay repositorio';
    if (doble) igualarEscala(anden);
    areas.innerHTML = dibujarAreas(repo);
    revisar();
  }
  if (doble) new ResizeObserver(() => igualarEscala(anden)).observe(grafo);

  function escribir(cmd: string, salida: string, error: boolean) {
    const c = document.createElement('p');
    c.className = 'm-cmd';
    c.textContent = cmd;
    log.append(c);
    if (salida) {
      const s = document.createElement('pre');
      s.className = `m-salida${error ? ' es-error' : ''}`;
      s.textContent = salida;
      log.append(s);
    }
    log.scrollTop = log.scrollHeight;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const linea = input.value.trim();
    input.value = '';
    if (!linea) return;
    historial.push(linea);
    enHistorial = historial.length;
    if (linea === 'clear') { log.innerHTML = ''; return; }
    // Comandos de la terminal que el andén no necesita: se aceptan sin hacer nada
    if (/^(cd|pwd|code|clear|git\s+--version)\b/.test(linea)) { escribir(linea, linea.startsWith('pwd') ? '/c/Users/ana/recetario' : '', false); return; }
    // Lo que hacen Luis o la web de GitHub no se escribe en tu terminal
    if (/^(luis|github):/.test(linea)) { escribir(linea, 'Eso no se escribe en tu terminal: es lo que hacen Luis o la web de GitHub.', true); return; }
    const r = ejecutar(repo, linea);
    escribir(linea, r.salida, r.error);
    repo = r.repo;
    pintar();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && enHistorial > 0) { enHistorial--; input.value = historial[enHistorial]; e.preventDefault(); }
    if (e.key === 'ArrowDown') {
      enHistorial = Math.min(historial.length, enHistorial + 1);
      input.value = historial[enHistorial] ?? '';
      e.preventDefault();
    }
  });

  formRespuesta?.addEventListener('submit', (e) => {
    e.preventDefault();
    const escrito = (new FormData(formRespuesta).get('respuesta') as string).trim().toLowerCase();
    const bien = datos.aceptadas.some((a) => datos.hash ? escrito.length >= 4 && a.toLowerCase().startsWith(escrito) : a.toLowerCase() === escrito);
    aviso.textContent = bien ? '¡Respuesta correcta!' : datos.hash ? 'Ese no es el commit. Vuelve a mirar la salida de la terminal.' : 'Todavía no. Revisa la salida de la terminal.';
    aviso.className = `m-aviso ${bien ? 'bien' : 'mal'}`;
    if (bien) respondida = true;
    revisar();
  });

  $('[data-reiniciar]')!.addEventListener('click', () => {
    repo = structuredClone(datos.inicial);
    log.innerHTML = ayuda;
    aviso.textContent = '';
    pintar();
    input.focus();
  });
  $('[data-pista-btn]')!.addEventListener('click', (e) => {
    $<HTMLElement>('[data-pista]')!.hidden = false;
    (e.currentTarget as HTMLElement).hidden = true;
  });
  $('[data-solucion-btn]')!.addEventListener('click', (e) => {
    $<HTMLElement>('[data-solucion]')!.hidden = false;
    (e.currentTarget as HTMLElement).hidden = true;
  });

  // Ya resuelta en otra visita: se puede repetir, pero cuenta como hecha
  if (ejercicioResuelto(id)) ej.classList.add('resuelto');
  revisar();
}
