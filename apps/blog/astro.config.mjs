import { defineConfig } from 'astro/config'
import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import tailwind from '@astrojs/tailwind'

// https://astro.build/config
export default defineConfig({
  site: 'https://codexcampus.com',
  base: '/blog',
  trailingSlash: 'never',

  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.includes('/draft/'),
    }),
    tailwind({ applyBaseStyles: false }),
  ],

  // Zero client-side JavaScript — Astro island hydration disabled by default
  // Components render to pure HTML. Only add `client:*` directives when absolutely needed.

  markdown: {
    shikiConfig: {
      theme: 'github-dark-dimmed',
      wrap: true,
    },
  },

  output: 'static',
})
