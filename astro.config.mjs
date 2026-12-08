// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// https://astro.build/config
export default defineConfig({
  // Dirección pública: la usan la URL canónica, las vistas previas al compartir y el sitemap
  site: 'https://domina-git.pages.dev',
  integrations: [mdx()],
  // Cada página se genera como archivo (git/ramas/crear-y-cambiar.html), así Cloudflare Pages
  // sirve /git/ramas/crear-y-cambiar sin redirigir antes a la versión con barra final
  build: { format: 'file' },
  trailingSlash: 'never',
  // Al pasar el mouse (o el foco) sobre un enlace, el navegador ya descarga la página
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
