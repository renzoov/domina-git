// Progreso del alumno en localStorage: lecciones visitadas y ejercicios resueltos.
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

export function marcarVisitada(ruta: string) {
  const p = leer();
  if (!p.visitadas.includes(ruta)) { p.visitadas.push(ruta); guardar(p); }
}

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
