// Progreso del alumno en localStorage: lecciones leídas y ejercicios resueltos.
// Las lecciones van en «visitadas» (nombre histórico de la clave): ahí entran cuando el alumno marca «Ya la leí».
// Si el navegador no deja guardar (modo privado estricto), todo sigue funcionando sin recordar.

const CLAVE = 'domina-git:progreso:v1';

interface Progreso { visitadas: string[]; ejercicios: string[] }

function leer(): Progreso {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    if (p && Array.isArray(p.visitadas) && Array.isArray(p.ejercicios)) return p;
  } catch { /* sin almacenamiento o datos corruptos: empezamos de cero */ }
  return { visitadas: [], ejercicios: [] };
}

function guardar(p: Progreso) {
  try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { /* sin almacenamiento */ }
}

/** Marca o desmarca una lección como leída, y avisa para que los contadores se repinten */
export function marcarLeida(ruta: string, leida: boolean) {
  const p = leer();
  const ya = p.visitadas.includes(ruta);
  if (leida && !ya) p.visitadas.push(ruta);
  else if (!leida && ya) p.visitadas = p.visitadas.filter((r) => r !== ruta);
  else return;
  guardar(p);
  document.dispatchEvent(new CustomEvent('domina:progreso'));
}

export const estaLeida = (ruta: string) => leer().visitadas.includes(ruta);

// Copia en memoria: si no se puede guardar, lo resuelto vale al menos durante esta visita
const enMemoria = new Set<string>();

export function marcarEjercicio(id: string) {
  enMemoria.add(id);
  const p = leer();
  if (!p.ejercicios.includes(id)) { p.ejercicios.push(id); guardar(p); }
  document.dispatchEvent(new CustomEvent('domina:progreso'));
}

export const ejercicioResuelto = (id: string) => enMemoria.has(id) || leer().ejercicios.includes(id);
export const visitadas = () => new Set(leer().visitadas);

// ── Copia del progreso: descargarla y cargarla en otro navegador ──
const APP = 'domina-git';

export function exportarProgreso(): string {
  return JSON.stringify({ app: APP, version: 1, fecha: new Date().toISOString(), progreso: leer() }, null, 2);
}

/**
 * Carga una copia y la suma al progreso actual: lo visitado o resuelto en cualquiera de las dos queda.
 * Devuelve cuántos ejercicios nuevos sumó, o lanza un Error con un mensaje para mostrar.
 */
export function importarProgreso(texto: string): { nuevos: number } {
  let datos: { app?: unknown; progreso?: { visitadas?: unknown; ejercicios?: unknown } };
  try { datos = JSON.parse(texto); } catch { throw new Error('El archivo no es una copia válida: no se pudo leer como JSON.'); }
  const { visitadas, ejercicios } = datos?.progreso ?? {};
  if (datos?.app !== APP || !Array.isArray(visitadas) || !Array.isArray(ejercicios)) {
    throw new Error('Ese archivo no es una copia del progreso de domina-git.');
  }
  const actual = leer();
  const validos = (l: unknown[]) => l.filter((x): x is string => typeof x === 'string' && x.length < 120);
  let nuevos = 0;
  for (const id of validos(ejercicios)) if (!actual.ejercicios.includes(id)) { actual.ejercicios.push(id); enMemoria.add(id); nuevos++; }
  for (const r of validos(visitadas)) if (!actual.visitadas.includes(r)) actual.visitadas.push(r);
  guardar(actual);
  document.dispatchEvent(new CustomEvent('domina:progreso'));
  return { nuevos };
}

/** Empieza de cero: borra lecciones visitadas y ejercicios resueltos */
export function borrarProgreso() {
  enMemoria.clear();
  guardar({ visitadas: [], ejercicios: [] });
  document.dispatchEvent(new CustomEvent('domina:progreso'));
}

export const resueltos = () => new Set([...leer().ejercicios, ...enMemoria]);
