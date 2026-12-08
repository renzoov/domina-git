// sitemap.xml: todas las páginas del sitio, para que los buscadores las encuentren.
// Se arma con la colección de lecciones, así una lección o un reto nuevos aparecen solos.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { BLOQUES, ruta } from '../data/temario';

export const GET: APIRoute = async ({ site }) => {
  const lecciones = await getCollection('lecciones');
  const rutas = [
    '/',
    ...BLOQUES.filter((b) => b.disponible).map((b) => `/${b.slug}`),
    '/comandos',
    '/socorro',
    '/escenarios',
    '/glosario',
    '/progreso',
    ...lecciones.map((l) => ruta(l.data.bloque, l.data.seccion, l.data.tema)),
  ];
  const urls = rutas.map((r) => `  <url><loc>${new URL(r, site).href}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
