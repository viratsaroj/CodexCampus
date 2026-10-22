// src/content/config.ts
// Defines the "posts" content collection schema.
import { defineCollection, z } from 'astro:content';

const posts = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    tags: z.array(z.string()),
    minutesToRead: z.number().optional(),
  }),
});

export const collections = { posts };
