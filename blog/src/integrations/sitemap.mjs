// src/integrations/sitemap.mjs
// Minimal Astro integration that auto-generates sitemap.xml from the
// posts content collection after every build. No third-party plugin needed.
// Add a new .mdx file → it appears in the sitemap automatically.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://blog.codexcampus.com';

export function generateSitemap() {
  return {
    name: 'codexcampus-sitemap',
    hooks: {
      'astro:build:done': async ({ dir, pages }) => {
        // `pages` is an array of { pathname } for every generated page
        const urls = pages
          .map(({ pathname }) => `${SITE}/${pathname}`)
          // normalise trailing slash
          .map((u) => (u.endsWith('/') ? u : `${u}/`));

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map((loc) => {
    const isHome = loc === `${SITE}/`;
    return `  <url>
    <loc>${loc}</loc>
    <changefreq>${isHome ? 'daily' : 'monthly'}</changefreq>
    <priority>${isHome ? '1.0' : '0.8'}</priority>
  </url>`;
  })
  .join('\n')}
</urlset>`;

        const outPath = path.join(fileURLToPath(dir), 'sitemap.xml');
        fs.writeFileSync(outPath, xml, 'utf-8');
        console.log(`[sitemap] wrote ${urls.length} URLs → dist/sitemap.xml`);
      },
    },
  };
}
