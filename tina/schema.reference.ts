/**
 * TinaCMS collection definitions — REFERENCE ONLY (TinaCMS is not installed yet).
 *
 * These objects mirror src/lib/schemas/content.ts field-for-field and are shaped exactly like
 * Tina's `defineConfig({ schema: { collections } })` input. To wire Tina later:
 *   1. npm i tinacms @tinacms/cli
 *   2. create tina/config.ts: `import { collections } from './schema.reference'` and
 *      `defineConfig({ ..., media: { tina: { publicFolder: '', mediaRoot: 'src/assets' } }, schema: { collections } })`
 *   3. image fields then write `/src/assets/images/...` — exactly what the Astro resolver expects.
 * See docs/TINACMS.md.
 */

type Field = {
  type: 'string' | 'number' | 'boolean' | 'image' | 'datetime' | 'reference' | 'object' | 'rich-text';
  name: string;
  label?: string;
  required?: boolean;
  list?: boolean;
  isTitle?: boolean;
  isBody?: boolean;
  options?: string[];
  collections?: string[];
  fields?: Field[];
  templates?: { name: string; label: string; fields: Field[] }[];
  ui?: Record<string, unknown>;
};
type Collection = {
  name: string;
  label: string;
  path: string;
  format: 'md' | 'json';
  ui?: { allowedActions?: { create: boolean; delete: boolean } };
  fields: Field[];
};

const seo: Field = {
  type: 'object',
  name: 'seo',
  label: 'SEO',
  fields: [
    { type: 'string', name: 'title', required: true },
    { type: 'string', name: 'description', ui: { component: 'textarea' } },
    { type: 'image', name: 'ogImage' },
  ],
};

const lineRef = (name: string): Field => ({
  type: 'object',
  name,
  fields: [
    { type: 'reference', name: 'product', collections: ['products'], required: true },
    { type: 'string', name: 'variantId', required: true },
    { type: 'number', name: 'quantity' },
  ],
});

export const collections: Collection[] = [
  {
    name: 'products',
    label: 'Products',
    path: 'content/products',
    format: 'md',
    fields: [
      { type: 'string', name: 'title', isTitle: true, required: true },
      { type: 'string', name: 'handle', required: true },
      { type: 'string', name: 'status', options: ['active', 'draft', 'archived'] },
      { type: 'string', name: 'productType', options: ['fuel', 'bundle', 'merch'], required: true },
      { type: 'string', name: 'vendor' },
      { type: 'reference', name: 'collections', collections: ['collections'], list: true },
      { type: 'string', name: 'tags', list: true },
      seo,
      {
        type: 'object',
        name: 'options',
        list: true,
        fields: [
          { type: 'string', name: 'name' },
          { type: 'string', name: 'values', list: true },
        ],
      },
      {
        type: 'object',
        name: 'variants',
        list: true,
        fields: [
          { type: 'string', name: 'id', required: true },
          { type: 'string', name: 'title' },
          { type: 'string', name: 'sku' },
          {
            type: 'object',
            name: 'options',
            list: true,
            fields: [
              { type: 'string', name: 'name' },
              { type: 'string', name: 'value' },
            ],
          },
          { type: 'number', name: 'price', label: 'Price (pence, GBP)', required: true },
          { type: 'number', name: 'compareAtPrice', label: 'Compare-at (pence)' },
          { type: 'boolean', name: 'available' },
          { type: 'number', name: 'inventoryQuantity' },
          { type: 'number', name: 'weightGrams' },
          { type: 'image', name: 'image' },
          { type: 'string', name: 'shopifyVariantId' },
        ],
      },
      {
        type: 'object',
        name: 'subscription',
        fields: [
          { type: 'boolean', name: 'enabled' },
          {
            type: 'object',
            name: 'plans',
            list: true,
            fields: [
              { type: 'string', name: 'id' },
              { type: 'string', name: 'name' },
              { type: 'string', name: 'group' },
              { type: 'string', name: 'description', ui: { component: 'textarea' } },
              { type: 'number', name: 'discountPercent' },
            ],
          },
        ],
      },
      {
        type: 'object',
        name: 'purchaseLimit',
        fields: [
          { type: 'number', name: 'min' },
          { type: 'number', name: 'max' },
          { type: 'number', name: 'step' },
          { type: 'string', name: 'source' },
        ],
      },
      {
        type: 'object',
        name: 'media',
        list: true,
        templates: [
          { name: 'image', label: 'Image', fields: [{ type: 'image', name: 'src' }, { type: 'string', name: 'alt' }] },
          {
            name: 'video',
            label: 'Video (.webm)',
            fields: [
              { type: 'image', name: 'src', label: 'WebM file' },
              { type: 'image', name: 'poster' },
              { type: 'string', name: 'alt' },
              {
                type: 'object',
                name: 'player',
                fields: [
                  { type: 'boolean', name: 'autoplay' },
                  { type: 'boolean', name: 'muted' },
                  { type: 'boolean', name: 'loop' },
                  { type: 'boolean', name: 'controls' },
                  { type: 'string', name: 'preload', options: ['none', 'metadata', 'auto'] },
                ],
              },
            ],
          },
        ],
      },
      { type: 'reference', name: 'review', collections: ['reviews'] },
      { type: 'object', name: 'shopify', fields: [{ type: 'string', name: 'productId' }] },
      { type: 'rich-text', name: 'body', label: 'Description', isBody: true },
    ],
  },
  {
    name: 'collections',
    label: 'Collections',
    path: 'content/collections',
    format: 'json',
    fields: [
      { type: 'string', name: 'title', isTitle: true, required: true },
      { type: 'string', name: 'handle', required: true },
      { type: 'string', name: 'description', ui: { component: 'textarea' } },
      seo,
      { type: 'reference', name: 'products', collections: ['products'], list: true },
    ],
  },
  {
    name: 'regions',
    label: 'Regions & currencies',
    path: 'content/regions',
    format: 'json',
    fields: [
      { type: 'string', name: 'name', isTitle: true, required: true },
      { type: 'string', name: 'code', required: true },
      { type: 'string', name: 'currency', required: true },
      { type: 'string', name: 'symbol' },
      { type: 'string', name: 'locale' },
      { type: 'number', name: 'fxFromGBP', label: 'FX rate from GBP (display only)' },
      { type: 'string', name: 'fxSource' },
      { type: 'boolean', name: 'isDefault' },
      { type: 'boolean', name: 'enabled' },
    ],
  },
  {
    name: 'testimonials',
    label: 'Testimonials',
    path: 'content/testimonials',
    format: 'json',
    fields: [
      { type: 'string', name: 'name', isTitle: true, required: true },
      { type: 'string', name: 'handle' },
      { type: 'string', name: 'role' },
      { type: 'string', name: 'quote', ui: { component: 'textarea' }, required: true },
      { type: 'image', name: 'image' },
      { type: 'number', name: 'order' },
    ],
  },
  {
    name: 'reviews',
    label: 'Review snapshots',
    path: 'content/reviews',
    format: 'json',
    fields: [
      { type: 'reference', name: 'product', collections: ['products'], required: true },
      { type: 'string', name: 'source' },
      { type: 'number', name: 'ratingValue' },
      { type: 'number', name: 'ratingCount' },
      { type: 'number', name: 'bestRating' },
      { type: 'number', name: 'worstRating' },
      {
        type: 'object',
        name: 'reviews',
        list: true,
        fields: [
          { type: 'string', name: 'author' },
          { type: 'number', name: 'rating' },
          { type: 'string', name: 'title' },
          { type: 'string', name: 'body', ui: { component: 'textarea' } },
          { type: 'string', name: 'date' },
          { type: 'boolean', name: 'verified' },
        ],
      },
      { type: 'string', name: 'capturedAt' },
    ],
  },
  {
    name: 'bundles',
    label: 'Bundles',
    path: 'content/bundles',
    format: 'json',
    fields: [
      { type: 'string', name: 'title', isTitle: true, required: true },
      { type: 'string', name: 'description', ui: { component: 'textarea' } },
      { type: 'boolean', name: 'active' },
      { type: 'string', name: 'source' },
      { ...lineRef('items'), list: true },
      {
        type: 'object',
        name: 'discount',
        fields: [
          { type: 'string', name: 'type', options: ['percentage', 'fixed', 'cheapest-free'] },
          { type: 'number', name: 'value' },
        ],
      },
      { type: 'reference', name: 'showOn', collections: ['products'], list: true },
    ],
  },
  {
    name: 'promotions',
    label: 'Promotions (gift with purchase)',
    path: 'content/promotions',
    format: 'json',
    fields: [
      { type: 'string', name: 'title', isTitle: true, required: true },
      { type: 'string', name: 'type', options: ['gift-with-purchase'] },
      { type: 'boolean', name: 'active' },
      { type: 'string', name: 'source' },
      { type: 'number', name: 'thresholdPence' },
      lineRef('gift'),
      { type: 'string', name: 'progressMessage' },
      { type: 'string', name: 'unlockedMessage' },
    ],
  },
  {
    name: 'forms',
    label: 'Forms',
    path: 'content/forms',
    format: 'json',
    fields: [
      { type: 'string', name: 'id', isTitle: true, required: true },
      { type: 'string', name: 'heading' },
      { type: 'string', name: 'body', ui: { component: 'textarea' } },
      { type: 'string', name: 'emailLabel' },
      { type: 'string', name: 'submitLabel' },
      { type: 'string', name: 'successMessage' },
      { type: 'string', name: 'consentText' },
      { type: 'string', name: 'delivery', options: ['local-only', 'klaviyo'] },
    ],
  },
  {
    name: 'settings',
    label: 'Site settings',
    path: 'content/settings',
    format: 'json',
    ui: { allowedActions: { create: false, delete: false } },
    fields: [
      { type: 'string', name: 'name', isTitle: true, required: true },
      { type: 'string', name: 'tagline' },
      { type: 'string', name: 'description', ui: { component: 'textarea' } },
      { type: 'reference', name: 'defaultRegion', collections: ['regions'] },
      { type: 'image', name: 'defaultOgImage' },
      { type: 'string', name: 'twitterHandle' },
      { type: 'object', name: 'social', fields: [{ type: 'string', name: 'instagram' }] },
      { type: 'object', name: 'navigation', list: true, fields: [{ type: 'string', name: 'label' }, { type: 'string', name: 'href' }] },
      { type: 'string', name: 'announcement' },
    ],
  },
  {
    name: 'pages',
    label: 'Pages',
    path: 'content/pages',
    format: 'json',
    ui: { allowedActions: { create: false, delete: false } },
    fields: [
      {
        type: 'object',
        name: 'hero',
        fields: [
          { type: 'string', name: 'eyebrow' },
          { type: 'string', name: 'headline', required: true },
          { type: 'string', name: 'subheadline' },
          { type: 'object', name: 'cta', fields: [{ type: 'string', name: 'label' }, { type: 'string', name: 'href' }] },
          { type: 'image', name: 'video', label: 'Hero video (.webm)' },
          { type: 'image', name: 'poster' },
          { type: 'boolean', name: 'showParticles' },
        ],
      },
      { type: 'reference', name: 'featuredCollection', collections: ['collections'] },
      { type: 'object', name: 'testimonials', fields: [{ type: 'string', name: 'heading' }, { type: 'string', name: 'subheading' }] },
      { type: 'reference', name: 'bundlePromo', collections: ['bundles'] },
    ],
  },
];
