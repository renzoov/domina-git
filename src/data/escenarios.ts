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
  /** 'descarga': no es un escenario con misión sino un repositorio para usar en una lección */
  tipo?: 'descarga';
  /** Trae un «GitHub de práctica» (github/recetario.git) como origin */
  conGithub?: boolean;
  /** 'github': se resuelve en la cuenta de GitHub del alumno (preparar.sh + gh); si no, todo va en el zip */
  modo?: 'github';
}

const guiones = import.meta.glob<{ datos: Omit<Escenario, 'slug' | 'zip'> }>('../../escenarios/*/guion.mjs', { eager: true });

const TODOS: Escenario[] = Object.entries(guiones)
  .map(([ruta, m]) => {
    const slug = ruta.split('/').at(-2)!;
    return { slug, zip: `/escenarios/${slug}.zip`, ...m.datos };
  })
  .sort((a, b) => a.seccion - b.seccion);

export const ESCENARIOS = TODOS.filter((e) => e.tipo !== 'descarga');
/** Repositorios para descargar desde una lección (por ejemplo, el recetario inicial) */
export const descarga = (slug: string) => {
  const d = TODOS.find((e) => e.slug === slug && e.tipo === 'descarga');
  if (!d) throw new Error(`No existe la descarga ${slug}`);
  return d;
};

export const escenarioDeSeccion = (n: number) => ESCENARIOS.find((e) => e.seccion === n);
/** Los escenarios de una línea (git, github o actions), por el número de sus secciones */
export const escenariosDeLinea = (b: { secciones: { n: number }[] }) => ESCENARIOS.filter((e) => b.secciones.some((s) => s.n === e.seccion));
