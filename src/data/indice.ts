// Índice del curso, armado al compilar desde las lecciones publicadas: en el orden del temario, con
// sus comandos, sus síntomas y los ids de sus ejercicios. Lo usan «Comandos», «Socorro» y «Mi progreso».
import { getCollection, type CollectionEntry } from 'astro:content';
import { BLOQUES, bloque, paradas, ruta, type Seccion } from './temario';

export interface EntradaIndice {
  ruta: string;
  titulo: string;
  seccion: Seccion;
  reto: boolean;
  datos: CollectionEntry<'lecciones'>['data'];
  /** ids de los ejercicios de la lección, en orden */
  ejercicios: string[];
}

/** Los ejercicios se declaran en el MDX: <Opciones id="…">, <EscribeComando id="…">, <Mision id="…"> */
const EJERCICIO = /<(?:Opciones|EscribeComando|Mision|MisionWorkflow)\b[^>]*?\bid="([^"]+)"/g;

export async function indiceDe(slugBloque: 'git' | 'github' | 'actions'): Promise<EntradaIndice[]> {
  const b = bloque(slugBloque)!;
  const lecciones = (await getCollection('lecciones')).filter((l) => l.data.bloque === slugBloque);
  const porRuta = new Map(lecciones.map((l) => [ruta(l.data.bloque, l.data.seccion, l.data.tema), l]));
  const retos = new Set(lecciones.filter((l) => l.data.reto).map((l) => ruta(l.data.bloque, l.data.seccion, l.data.tema)));
  return paradas(b, retos).flatMap((p) => {
    const l = porRuta.get(p.ruta);
    if (!l) return [];
    const ejercicios = [...(l.body ?? '').matchAll(EJERCICIO)].map((m) => m[1]);
    return [{ ruta: p.ruta, titulo: l.data.titulo, seccion: p.seccion, reto: p.reto, datos: l.data, ejercicios }];
  });
}

/** Las entradas de todas las líneas ya abiertas, una detrás de otra (para las páginas de apoyo) */
export async function indiceAbierto(): Promise<EntradaIndice[]> {
  const listas = await Promise.all(BLOQUES.filter((b) => b.disponible).map((b) => indiceDe(b.slug)));
  return listas.flat();
}

/** Agrupa por sección, respetando el orden */
export function porSeccion<T extends { seccion: Seccion }>(lista: T[]): { seccion: Seccion; items: T[] }[] {
  const grupos: { seccion: Seccion; items: T[] }[] = [];
  for (const x of lista) {
    const g = grupos.at(-1);
    if (g && g.seccion.slug === x.seccion.slug) g.items.push(x);
    else grupos.push({ seccion: x.seccion, items: [x] });
  }
  return grupos;
}
