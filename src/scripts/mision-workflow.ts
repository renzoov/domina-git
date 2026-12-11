// Da vida a la misión con editor: números de línea, errores del YAML mientras escribes,
// «Hacer push» con el motor simulado y el andén de GitHub (con Actions) en vivo.
import { ejecutar, type Repo } from '../lib/motor/motor';
import { cumple, type Comprobacion } from '../lib/motor/objetivos';
import { problemasDe } from '../lib/motor/actions';
import { subirArchivo } from '../lib/motor/editor';
import { dibujarGithub } from '../lib/visualizador/dibujar';
import { ejercicioResuelto, marcarEjercicio } from './progreso';

interface Datos { inicial: Repo; archivo: string; objetivos: Comprobacion[]; botones: string[][] }

export function iniciarMisionesWorkflow() {
  document.querySelectorAll<HTMLElement>('[data-tipo="mision-workflow"]:not([data-mision-lista])').forEach(iniciar);
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function iniciar(ej: HTMLElement) {
  ej.dataset.misionLista = '';
  const id = ej.dataset.ejercicio!;
  const datos: Datos = JSON.parse(ej.querySelector('[data-mision]')!.textContent!);
  const $ = <T extends Element>(s: string) => ej.querySelector<T>(s)!;
  const texto = $<HTMLTextAreaElement>('[data-texto]');
  const numeros = $<HTMLElement>('[data-numeros]');
  const problemas = $<HTMLElement>('[data-problemas]');
  const form = $<HTMLFormElement>('[data-push]');
  const salida = $<HTMLElement>('[data-salida]');
  const github = $<HTMLElement>('[data-github]');
  const items = [...ej.querySelectorAll<HTMLLIElement>('[data-objetivos] li')];
  const original = texto.value;
  let repo: Repo = structuredClone(datos.inicial);
  let malas = new Set<number>();
  let escape = false;

  function pintarNumeros() {
    const n = texto.value.split('\n').length;
    // El área crece con el texto: el marco scrollea en vertical, y el área en horizontal
    texto.rows = n + 1;
    numeros.innerHTML = Array.from({ length: n }, (_, i) => (malas.has(i + 1) ? `<span class="es-mal">${i + 1}</span>` : String(i + 1))).join('\n');
  }

  function revisarYaml() {
    const r = { problemas: problemasDe(texto.value, datos.archivo) };
    malas = new Set(r.problemas.map((p) => p.linea));
    pintarNumeros();
    texto.setAttribute('aria-invalid', String(r.problemas.length > 0));
    problemas.classList.remove('es-ok');
    problemas.innerHTML = r.problemas.slice(0, 4).map((p) => `<p><b>Línea ${p.linea}:</b> ${esc(p.mensaje)}</p>`).join('')
      + (r.problemas.length > 4 ? `<p>…y ${r.problemas.length - 4} más.</p>` : '');
  }

  let espera = 0;
  texto.addEventListener('input', () => {
    pintarNumeros();
    clearTimeout(espera);
    espera = window.setTimeout(revisarYaml, 350);
  });
  texto.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { escape = true; return; }
    if (e.key === 'Tab' && !escape && !e.shiftKey) {
      e.preventDefault();
      // execCommand conserva el deshacer del navegador; si no existe, se inserta a mano
      if (!document.execCommand?.('insertText', false, '  ')) {
        const i = texto.selectionStart;
        texto.setRangeText('  ', i, texto.selectionEnd, 'end');
        texto.dispatchEvent(new Event('input'));
      }
    }
    escape = false;
  });

  function revisar() {
    const estados = datos.objetivos.map((c) => cumple(repo, c));
    estados.forEach((ok, i) => {
      items[i].classList.toggle('ok', ok);
      items[i].querySelector('[data-estado]')!.textContent = ok ? ' (cumplido)' : ' (pendiente)';
    });
    if (estados.every(Boolean) && !ej.classList.contains('resuelto-ahora')) {
      ej.classList.add('resuelto', 'resuelto-ahora');
      marcarEjercicio(id);
      $<HTMLElement>('[data-resultado]').hidden = false;
      const v = $<HTMLElement>('[data-veredicto]');
      v.textContent = '¡Misión cumplida!';
      v.className = 'ej-veredicto bien';
    }
  }

  function pintar() {
    github.innerHTML = dibujarGithub(repo);
    revisar();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const r = subirArchivo(repo, datos.archivo, texto.value, new FormData(form).get('mensaje') as string);
    salida.hidden = false;
    salida.textContent = r.error && /nada para hacer commit/.test(r.salida)
      ? 'No hay cambios que subir: edita el workflow antes de hacer push.'
      : r.salida;
    salida.classList.toggle('es-error', r.error);
    repo = r.repo;
    pintar();
  });

  ej.querySelectorAll<HTMLButtonElement>('[data-boton]').forEach((b) => b.addEventListener('click', () => {
    const textos: string[] = [];
    let error = false;
    for (const cmd of datos.botones[Number(b.dataset.boton)]) {
      const r = ejecutar(repo, cmd);
      textos.push(r.salida.replace(/^github: /, ''));
      if (r.error) { error = true; break; }
      repo = r.repo;
    }
    salida.hidden = false;
    salida.textContent = `${b.textContent}: ${textos.filter(Boolean).join(' · ')}`;
    salida.classList.toggle('es-error', error);
    pintar();
  }));

  $('[data-reiniciar]').addEventListener('click', () => {
    repo = structuredClone(datos.inicial);
    texto.value = original;
    salida.hidden = true;
    revisarYaml();
    pintar();
    texto.focus();
  });
  $('[data-pista-btn]').addEventListener('click', (e) => {
    $<HTMLElement>('[data-pista]').hidden = false;
    (e.currentTarget as HTMLElement).hidden = true;
  });
  $('[data-solucion-btn]').addEventListener('click', (e) => {
    $<HTMLElement>('[data-solucion]').hidden = false;
    (e.currentTarget as HTMLElement).hidden = true;
  });

  if (ejercicioResuelto(id)) ej.classList.add('resuelto');
  revisarYaml();
  revisar();
}
