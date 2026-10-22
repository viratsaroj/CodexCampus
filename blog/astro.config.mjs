import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import tailwind from '@astrojs/tailwind';
import { generateSitemap } from './src/integrations/sitemap.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://blog.codexcampus.com',
  integrations: [
    mdx(),
    tailwind(),
    generateSitemap(),
  ],
});
