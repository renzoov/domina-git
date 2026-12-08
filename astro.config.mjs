// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import { glosarioEnLecciones } from './src/lib/glosario-en-lecciones.mjs';
import { tablasConFoco } from './src/lib/tablas-con-foco.mjs';
import { glosario, idDe, NO_ENLAZAR } from './src/data/glosario.mjs';
import { existsSync, createReadStream, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';

// En desarrollo no existen el índice del buscador ni los zips de los escenarios (se arman al compilar, en dist/).
// Este pequeño servidor entrega los de la última compilación, así también funcionan con astro dev.
const tipos = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.zip': 'application/zip' };
const indiceEnDesarrollo = {
  name: 'indice-pagefind-en-desarrollo',
  hooks: {
    /** @param {{ server: import('vite').ViteDevServer }} p */
    'astro:server:setup': ({ server }) => {
      // El índice del buscador y los zips de los escenarios: los de la última compilación
      for (const carpeta of ['pagefind', 'escenarios']) {
        const base = join(process.cwd(), 'dist', carpeta);
        server.middlewares.use(`/${carpeta}/`, (req, res, next) => {
          const ruta = normalize(join(base, decodeURIComponent((req.url || '/').split('?')[0])));
          if (!ruta.startsWith(base) || !existsSync(ruta) || !statSync(ruta).isFile()) return next();
          res.setHeader('Content-Type', tipos[/** @type {keyof typeof tipos} */ (extname(ruta))] || 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-store');
          createReadStream(ruta).pipe(res);
        });
      }
    },
  },
};

// https://astro.build/config
export default defineConfig({
  // Dirección pública: la usan la URL canónica, las vistas previas al compartir y el sitemap
  site: 'https://domina-git.pages.dev',
  // En las lecciones, la primera aparición de cada término del glosario enlaza a su definición,
  // y las tablas reciben el foco para desplazarlas con el teclado en pantallas angostas
  markdown: { processor: satteri({ hastPlugins: [glosarioEnLecciones({ glosario, idDe, noEnlazar: NO_ENLAZAR }), tablasConFoco] }) },
  integrations: [mdx(), indiceEnDesarrollo],
  // Cada página se genera como archivo (git/ramas/crear-y-cambiar.html), así Cloudflare Pages
  // sirve /git/ramas/crear-y-cambiar sin redirigir antes a la versión con barra final
  build: { format: 'file' },
  trailingSlash: 'never',
  // Al pasar el mouse (o el foco) sobre un enlace, el navegador ya descarga la página
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
