import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const lecciones = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lecciones' }),
  schema: z.object({
    titulo: z.string(),
    /** slug del bloque en src/data/temario.ts: git, github o actions */
    bloque: z.enum(['git', 'github', 'actions']),
    /** slug de la sección dentro del bloque */
    seccion: z.string(),
    /** slug de la lección dentro de la sección */
    tema: z.string(),
    minutos: z.number(),
    resumen: z.string(),
    /** Reto «Fin de línea» de la sección (tema: fin-de-linea), no una lección */
    reto: z.boolean().default(false),
    /** Párrafo inicial (HTML simple), va junto al visualizador en la primera pantalla */
    intro: z.string(),
    /** Qué mirar en el visualizador principal */
    guia: z.object({ titulo: z.string(), texto: z.string() }).optional(),
    /** Comandos que enseña la lección: alimentan su ficha y la chuleta */
    comandos: z.array(z.object({
      comando: z.string(),
      que: z.string(),
      /** Cómo deshacerlo, si aplica */
      antidoto: z.string().optional(),
    })).default([]),
    /** Síntomas que resuelve: alimentan «Si algo sale mal» y «Socorro, algo salió mal» */
    sintomas: z.array(z.object({ sintoma: z.string(), solucion: z.string() })).default([]),
  }),
});

export const collections = { lecciones };
