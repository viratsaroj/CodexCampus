# CodexCampus Blog

Static blog at **blog.codexcampus.com** — built with [Astro](https://astro.build/), MDX, and Tailwind CSS.

## Structure

```
blog/
├── src/
│   ├── content/
│   │   ├── config.ts            ← Zod schema for post frontmatter
│   │   └── posts/               ← One .mdx file per article
│   ├── layouts/
│   │   ├── BaseLayout.astro     ← HTML shell: meta tags, navbar, footer
│   │   └── PostLayout.astro     ← Article wrapper with prose styles + CTA
│   └── pages/
│       ├── index.astro          ← Blog listing page
│       └── posts/[slug].astro   ← Individual article (static paths from collection)
├── astro.config.mjs
├── tailwind.config.mjs
└── vercel.json
```

## Writing a New Article

1. Create `src/content/posts/your-slug.mdx`
2. Add frontmatter:

```mdx
---
title: "Your Article Title"
description: "One sentence description for Google."
pubDate: 2025-08-01
tags: ["tag1", "tag2"]
minutesToRead: 8
---

Your article content here...
```

3. `npm run dev` — article appears at `http://localhost:4321/posts/your-slug`
4. Commit and push — Vercel auto-deploys.

## Local Development

```bash
cd blog
npm install
npm run dev
```

## Deploy

This project is deployed as a **separate Vercel project** connected to the same GitHub repo.
Set the **Root Directory** to `blog/` in the Vercel project settings.
The custom domain `blog.codexcampus.com` is configured in Vercel.

## SEO Features

- Per-article `<title>`, `<meta description>`, canonical URL, OG tags
- JSON-LD Article schema for Google rich results
- Auto-generated `sitemap.xml` via `@astrojs/sitemap`
- Zero JavaScript shipped to the browser (pure static HTML)
