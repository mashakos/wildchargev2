// Blog + policies collections (FORK C). Wire into src/content.config.ts:
//   import { blogCollection, policiesCollection } from "./content.blog";   ...   export const collections = { ..., blog: blogCollection, policies: policiesCollection };
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const assetPath = z.string().regex(/^\/src\/assets\//, 'must be a /src/assets/... path');

const media = z.discriminatedUnion('type', [
  z.object({ type: z.literal('image'), image: assetPath, alt: z.string().default('') }),
  z.object({ type: z.literal('video'), video: assetPath.optional(), poster: assetPath.optional() }),
  // TODO(vimeo): the original hero embeds a Vimeo player. No third-party player is loaded; the poster is shown instead.
  z.object({ type: z.literal('embed'), provider: z.string(), source: z.string(), poster: assetPath.optional() }),
]);

export const blogSchema = z.object({
  title: z.string(),
  handle: z.string(),
  order: z.number().int(),
  /** filter key used by the blog index: story | interview | fuel-guide */
  tag: z.string(),
  tagLabel: z.string().default(''),
  date: z.coerce.date(),
  dateLabel: z.string(),
  seo: z.object({ title: z.string(), description: z.string() }),
  showHeroTitle: z.boolean().default(true),
  hiddenHeading: z.string().optional(),
  hero: media,
  thumbnail: media,
  items: z
    .array(
      z.object({
        image: assetPath.optional(),
        video: assetPath.optional(),
        poster: assetPath.optional(),
        alt: z.string().default(''),
        label: z.string().default(''),
        body: z.string().default(''),
      }),
    )
    .default([]),
  restock: z.object({ text: z.string(), label: z.string(), href: z.string() }),
  cta: z.object({ label: z.string(), href: z.string() }),
});

/** Body (markdown file body) = the article intro paragraphs. */
export const blogCollection = defineCollection({ loader: glob({ pattern: '*.md', base: './content/blog' }), schema: blogSchema });

/** Text policies (privacy policy): markdown body rendered inside the theme's `.shopify-policy__*` wrapper. */
export const policySchema = z.object({
  title: z.string(),
  handle: z.string(),
  seo: z.object({ title: z.string(), description: z.string() }),
});
export const policiesCollection = defineCollection({ loader: glob({ pattern: '*.md', base: './content/policies' }), schema: policySchema });
