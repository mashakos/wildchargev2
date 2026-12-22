// Astro content layer. Every collection reads plain files from /content (Tina-managed later).
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  productSchema,
  collectionSchema,
  regionSchema,
  testimonialSchema,
  reviewSummarySchema,
  bundleSchema,
  promotionSchema,
  formSchema,
  siteSettingsSchema,
  homePageSchema,
  templateSchema,
  chromeSchema,
} from './lib/schemas/content';

import { blogCollection, policiesCollection } from './content.blog';

const json = (dir: string) => glob({ pattern: '*.json', base: `./content/${dir}` });

export const collections = {
  products: defineCollection({ loader: glob({ pattern: '*.md', base: './content/products' }), schema: productSchema }),
  collections: defineCollection({ loader: json('collections'), schema: collectionSchema }),
  regions: defineCollection({ loader: json('regions'), schema: regionSchema }),
  testimonials: defineCollection({ loader: json('testimonials'), schema: testimonialSchema }),
  reviews: defineCollection({ loader: json('reviews'), schema: reviewSummarySchema }),
  bundles: defineCollection({ loader: json('bundles'), schema: bundleSchema }),
  promotions: defineCollection({ loader: json('promotions'), schema: promotionSchema }),
  forms: defineCollection({ loader: json('forms'), schema: formSchema }),
  settings: defineCollection({ loader: json('settings'), schema: siteSettingsSchema }),
  pages: defineCollection({ loader: json('pages'), schema: homePageSchema }),
  templates: defineCollection({ loader: json('templates'), schema: templateSchema }),
  chrome: defineCollection({ loader: json('chrome'), schema: chromeSchema }),
  blog: blogCollection,
  policies: policiesCollection,
};
