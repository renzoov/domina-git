// Corrige los ejercicios en el navegador y guarda los resueltos en el progreso.
import { marcarEjercicio, ejercicioResuelto } from './progreso';

/** Normaliza un comando: espacios, comillas tipográficas y comillas sobrantes */
export function normalizar(c: string): string {
  return c
    .trim()
    .replace(/^\$\s*/, '')
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/(["'])([^\s"']+)\1/g, '$2');
}

export function iniciarEjercicios() {
  document.querySelectorAll<HTMLElement>('[data-ejercicio]:not([data-listo])').forEach((ej) => {
    ej.dataset.listo = '';
    const id = ej.dataset.ejercicio!;
    if (ejercicioResuelto(id)) ej.classList.add('resuelto');
    if (ej.dataset.tipo === 'opciones') opciones(ej, id);
    else if (ej.dataset.tipo === 'comando') comando(ej, id);
  });
}

function mostrar(ej: HTMLElement, bien: boolean, texto: string) {
  const r = ej.querySelector<HTMLElement>('[data-resultado]')!;
  const v = ej.querySelector<HTMLElement>('[data-veredicto]')!;
  r.hidden = false;
  v.textContent = texto;
  v.className = `ej-veredicto ${bien ? 'bien' : 'mal'}`;
}

function opciones(ej: HTMLElement, id: string) {
  const correcta = Number(ej.dataset.correcta);
  const botones = [...ej.querySelectorAll<HTMLButtonElement>('[data-opcion]')];
  botones.forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.opcion);
    const bien = i === correcta;
    b.classList.add(bien ? 'acierto' : 'fallo');
    if (bien) {
      botones.forEach((x) => { x.disabled = true; });
      ej.classList.add('resuelto');
      marcarEjercicio(id);
      mostrar(ej, true, '¡Correcto!');
    } else {
      b.disabled = true;
      mostrar(ej, false, 'No es esa. Prueba con otra: la explicación te ayuda.');
    }
  }));
}

function comando(ej: HTMLElement, id: string) {
  const { respuestas, alternativas } = JSON.parse(ej.querySelector('[data-respuestas]')!.textContent!) as {
    respuestas: string[]; alternativas: { respuesta: string; comentario: string }[];
  };
  const buenas = new Set(respuestas.map(normalizar));
  const form = ej.querySelector<HTMLFormElement>('[data-form]')!;
  const comentario = ej.querySelector<HTMLElement>('[data-comentario]')!;
  const explicacion = ej.querySelector<HTMLElement>('[data-explicacion]')!;
  ej.querySelector('[data-pista-btn]')!.addEventListener('click', (e) => {
    ej.querySelector<HTMLElement>('[data-pista]')!.hidden = false;
    (e.currentTarget as HTMLElement).hidden = true;
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const escrito = normalizar(new FormData(form).get('comando') as string);
    const alt = alternativas.find((a) => normalizar(a.respuesta) === escrito);
    const bien = buenas.has(escrito) || Boolean(alt);
    comentario.hidden = !alt;
    comentario.textContent = alt?.comentario ?? '';
    explicacion.hidden = !bien;
    if (bien) {
      ej.classList.add('resuelto');
      marcarEjercicio(id);
      mostrar(ej, true, '¡Correcto!');
    } else {
      mostrar(ej, false, escrito.startsWith('git ') ? 'Todavía no. Revisa el subcomando y sus opciones.' : 'Los comandos de Git empiezan con «git».');
    }
  });
}
