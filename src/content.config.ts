import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const faqSchema = z.object({
  q: z.string().min(6),
  a: z.string().min(50),
});

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    articleId: z.string(),
    title: z.string().min(8),
    description: z.string().min(30),
    primaryKeyword: z.string(),
    secondaryKeywords: z.array(z.string()).default([]),
    pillar: z.enum(['core-decision', 'tech-clients', 'vpn-risk']),
    batch: z.number().int().min(1).max(4),
    publishedAt: z.string(),
    updatedAt: z.string(),
    relatedBrands: z.array(z.string()).default([]),
    answerFirst: z.string().min(40),
    faqs: z.array(faqSchema).min(10),
    draft: z.boolean().default(false),
  }),
});

export const collections = { articles };
