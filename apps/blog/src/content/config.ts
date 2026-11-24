import { defineCollection, z } from 'astro:content'

const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string().max(80, 'Title must be 80 characters or fewer for good SEO'),
    description: z.string().max(160, 'Description must be 160 characters or fewer for meta tags'),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    author: z.string().default('CodexCampus Team'),
    tags: z.array(z.string()).default([]),
    ogImage: z.string().optional(),
    draft: z.boolean().default(false),
    readingTime: z.number().optional(), // minutes — auto-computed if omitted
  }),
})

export const collections = { blog }
