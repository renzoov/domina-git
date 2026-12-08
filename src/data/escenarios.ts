// Escenarios para la terminal real: los datos salen de escenarios/<slug>/guion.mjs
// (los zips los arma herramientas/escenarios.mjs al compilar, en dist/escenarios/<slug>.zip).

export interface Escenario {
  slug: string;
  titulo: string;
  seccion: number;
  seccionTitulo: string;
  nivel: 'Fácil' | 'Medio' | 'Difícil';
  resumen: string;
  mision: string;
  zip: string;
}

const guiones = import.meta.glob<{ datos: Omit<Escenario, 'slug' | 'zip'> }>('../../escenarios/*/guion.mjs', { eager: true });

export const ESCENARIOS: Escenario[] = Object.entries(guiones)
  .map(([ruta, m]) => {
    const slug = ruta.split('/').at(-2)!;
    return { slug, zip: `/escenarios/${slug}.zip`, ...m.datos };
  })
  .sort((a, b) => a.seccion - b.seccion);

export const escenarioDeSeccion = (n: number) => ESCENARIOS.find((e) => e.seccion === n);
