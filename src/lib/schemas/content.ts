/**
 * Content schemas — the single source of truth for data shapes.
 *
 * TinaCMS compatibility rules followed here (see docs/TINACMS.md):
 *  1. One document per file (`content/<collection>/<id>.(md|json)`); the filename is the id.
 *  2. References are stored the way Tina's `reference` field stores them — a repo-relative
 *     path such as `content/products/sap-drink-mix.md` — and normalised to an id here.
 *  3. Images/videos are stored as root-relative path strings (`/src/assets/images/...`),
 *     exactly what Tina's media manager writes with `mediaRoot: "src/assets"`; they are
 *     resolved to optimised assets at render time (src/lib/media), not by `image()`.
 *  4. Polymorphic lists use a `_template` discriminator (Tina "blocks").
 *  5. Money is integer minor units (pence, GBP) — Tina `number` fields, no floats.
 */
import { z } from 'astro/zod';

/** Tina reference path -> id. Accepts a bare id too, for hand-written content. */
export const tinaRef = (collection: string) =>
  z
    .string()
    .transform((value) => value.replace(new RegExp(`^content/${collection}/`), '').replace(/\.(md|mdx|json)$/, ''));

export const assetPath = z.string().regex(/^\/src\/assets\//, 'must be a /src/assets/... path');

export const pence = z.number().int().nonnegative();

export const seoSchema = z.object({
  title: z.string(),
  description: z.string().default(''),
  ogImage: assetPath.optional(),
});

export const purchaseLimitSchema = z.object({
  min: z.number().int().min(1).default(1),
  max: z.number().int().min(1).default(10),
  step: z.number().int().min(1).default(1),
  source: z.string().default('manual'),
});

export const variantSchema = z.object({
  id: z.string(),
  title: z.string(),
  sku: z.string().nullable().default(null),
  // List of {name, value} (not a record) so TinaCMS can edit it as an object list.
  options: z.array(z.object({ name: z.string(), value: z.string() })).default([]),
  price: pence,
  compareAtPrice: pence.nullable().default(null),
  available: z.boolean(),
  inventoryQuantity: z.number().int().nonnegative().default(0),
  weightGrams: z.number().nullable().default(null),
  image: assetPath.nullable().default(null),
  /** Kept so the variant can be re-linked when a Shopify store is reconnected. */
  shopifyVariantId: z.string().optional(),
});

export const sellingPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  group: z.string().default('Subscription'),
  description: z.string().default(''),
  discountPercent: z.number().min(0).max(100).default(0),
});

export const videoPlayerSchema = z.object({
  autoplay: z.boolean().default(true),
  muted: z.boolean().default(true),
  loop: z.boolean().default(true),
  controls: z.boolean().default(false),
  preload: z.enum(['none', 'metadata', 'auto']).default('metadata'),
});

export const mediaBlockSchema = z.discriminatedUnion('_template', [
  z.object({ _template: z.literal('image'), src: assetPath, alt: z.string().default('') }),
  z.object({
    _template: z.literal('video'),
    src: assetPath.nullable(),
    poster: assetPath.nullable().default(null),
    alt: z.string().default(''),
    player: videoPlayerSchema.default({ autoplay: true, muted: true, loop: true, controls: false, preload: 'metadata' }),
  }),
]);

export const productSchema = z.object({
  title: z.string(),
  handle: z.string(),
  status: z.enum(['active', 'draft', 'archived']).default('active'),
  productType: z.enum(['fuel', 'bundle', 'merch']),
  vendor: z.string().default('WILDCHARGE'),
  collections: z.array(tinaRef('collections')).default([]),
  tags: z.array(z.string()).default([]),
  seo: seoSchema,
  options: z.array(z.object({ name: z.string(), values: z.array(z.string()) })).default([]),
  variants: z.array(variantSchema).min(1),
  subscription: z.object({ enabled: z.boolean(), plans: z.array(sellingPlanSchema) }).default({ enabled: false, plans: [] }),
  purchaseLimit: purchaseLimitSchema.default({ min: 1, max: 10, step: 1, source: 'manual' }),
  media: z.array(mediaBlockSchema).default([]),
  review: tinaRef('reviews').nullable().default(null),
  shopify: z.object({ productId: z.string().optional() }).default({}),
});

export const collectionSchema = z.object({
  handle: z.string(),
  title: z.string(),
  description: z.string().default(''),
  seo: seoSchema,
  products: z.array(tinaRef('products')).default([]),
});

export const regionSchema = z.object({
  code: z.string().length(2),
  name: z.string(),
  currency: z.string().length(3),
  symbol: z.string(),
  locale: z.string(),
  /** Multiply a GBP amount by this to display it in `currency`. DUMMY rates for the prototype. */
  fxFromGBP: z.number().positive(),
  fxSource: z.string().default('dummy'),
  isDefault: z.boolean().default(false),
  enabled: z.boolean().default(true),
});

export const testimonialSchema = z.object({
  name: z.string(),
  handle: z.string().nullable().default(null),
  role: z.string().nullable().default(null),
  quote: z.string(),
  image: assetPath.nullable().default(null),
  order: z.number().int().default(0),
});

export const reviewSummarySchema = z.object({
  product: tinaRef('products'),
  source: z.string().default('junip-snapshot'),
  ratingValue: z.number().min(0).max(5),
  ratingCount: z.number().int().nonnegative(),
  bestRating: z.number().default(5),
  worstRating: z.number().default(1),
  reviews: z
    .array(
      z.object({
        author: z.string(),
        rating: z.number().min(1).max(5),
        title: z.string().default(''),
        body: z.string(),
        date: z.string(),
        verified: z.boolean().default(false),
      }),
    )
    .default([]),
  capturedAt: z.string(),
});

const lineRef = z.object({
  product: tinaRef('products'),
  variantId: z.string(),
  quantity: z.number().int().min(1).default(1),
});

export const bundleSchema = z.object({
  title: z.string(),
  description: z.string().default(''),
  active: z.boolean().default(true),
  source: z.string().default('manual'),
  items: z.array(lineRef).min(2),
  discount: z.object({ type: z.enum(['percentage', 'fixed', 'cheapest-free']), value: z.number().nonnegative() }),
  showOn: z.array(tinaRef('products')).default([]),
});

export const promotionSchema = z.object({
  title: z.string(),
  type: z.literal('gift-with-purchase'),
  active: z.boolean().default(true),
  source: z.string().default('manual'),
  thresholdPence: pence,
  gift: lineRef,
  progressMessage: z.string(),
  unlockedMessage: z.string(),
});

export const formSchema = z.object({
  id: z.string(),
  heading: z.string(),
  body: z.string().default(''),
  emailLabel: z.string(),
  submitLabel: z.string(),
  successMessage: z.string(),
  consentText: z.string().default(''),
  delivery: z.enum(['local-only', 'klaviyo']).default('local-only'),
});

export const siteSettingsSchema = z.object({
  name: z.string(),
  tagline: z.string(),
  description: z.string(),
  defaultRegion: tinaRef('regions'),
  defaultOgImage: assetPath,
  twitterHandle: z.string().nullable().default(null),
  social: z.record(z.string(), z.url()).default({}),
  navigation: z.array(z.object({ label: z.string(), href: z.string() })),
  announcement: z.string().default(''),
});

export const homePageSchema = z.object({
  hero: z.object({
    eyebrow: z.string().default(''),
    headline: z.string(),
    subheadline: z.string().default(''),
    cta: z.object({ label: z.string(), href: z.string() }),
    video: assetPath.nullable().default(null),
    poster: assetPath.nullable().default(null),
    showParticles: z.boolean().default(true),
  }),
  featuredCollection: tinaRef('collections'),
  testimonials: z.object({ heading: z.string(), subheading: z.string().default('') }),
  bundlePromo: tinaRef('bundles').nullable().default(null),
});

export type Product = z.infer<typeof productSchema>;
export type Variant = z.infer<typeof variantSchema>;
export type SellingPlan = z.infer<typeof sellingPlanSchema>;
export type Region = z.infer<typeof regionSchema>;
export type Bundle = z.infer<typeof bundleSchema>;
export type Promotion = z.infer<typeof promotionSchema>;
export type FormConfig = z.infer<typeof formSchema>;
export type MediaBlock = z.infer<typeof mediaBlockSchema>;

// ---------------------------------------------------------------------------------------------
// Ported page templates (content/templates/*.json) and site chrome (content/chrome/chrome.json).
// A template is an ordered list of sections (Tina "blocks": discriminated by `_template`). Section
// props mirror the data-* props of the original islands; asset fields hold /src/assets/... paths.
// ---------------------------------------------------------------------------------------------
export const sectionSchema = z.looseObject({
  _template: z.string(),
  id: z.string(),
  _wrapper: z.object({ tag: z.string(), id: z.string(), class: z.string().default('') }).optional(),
});
export const templateSchema = z.object({
  page: z.string(),
  route: z.string(),
  source: z.string().optional(),
  sections: z.array(sectionSchema),
});
const link = z.object({ label: z.string(), href: z.string(), external: z.boolean().default(false) });
export const chromeSchema = z.object({
  announcement: z.object({ text: z.string(), href: z.string(), enabled: z.boolean().default(true) }),
  nav: z.array(z.object({ id: z.string(), label: z.string(), href: z.string() })),
  footer: z.looseObject({
    columns: z.array(z.object({ links: z.array(link) })),
    account: link,
    regionSelector: z.boolean().default(true),
    credits: z.array(link),
    privacy: link,
    cookiesLabel: z.string(),
    copyright: z.string(),
  }),
});
