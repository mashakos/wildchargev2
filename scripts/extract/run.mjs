#!/usr/bin/env node
// One-off extraction: offline crawl -> flat JSON + Tina-ready content files + media manifest.
//
//   npm run extract -- --source "../crawlee/my-crawler/sapgoodenergy-site" [--force]
//
// The crawl is only READ. Outputs are written inside this project:
//   src/data/extracted/catalog.flat.json   flat, denormalised snapshot (one row per variant)
//   content/**                             one file per document (TinaCMS-compatible)
//   src/data/generated/media-manifest.json + docs/MEDIA_CONVERSION.md
//   src/assets/images/**                   only files that need NO conversion (already WebP / real JPEG)
import { resolve, join } from 'node:path';
import { existsSync } from 'node:fs';
import { buildMediaManifest, stageReadyImages, indexByBasename, VIDEO_TABLE } from './lib/media.mjs';
import { extractProducts, extractRegions, extractTestimonials } from './lib/content.mjs';
import { writeFile, writeJson, toYaml } from './lib/util.mjs';
import { renderMediaDoc } from './lib/media-doc.mjs';

const args = process.argv.slice(2);
const argValue = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const projectRoot = resolve(import.meta.dirname, '..', '..');
const crawlRoot = resolve(
  projectRoot,
  argValue('--source') ?? process.env.SAP_CRAWL_DIR ?? '../crawlee/my-crawler/sapgoodenergy-site',
);
const force = args.includes('--force');

if (!existsSync(join(crawlRoot, 'sapgoodenergy.com'))) {
  console.error(`Crawl not found at ${crawlRoot}. Pass --source <dir>.`);
  process.exit(1);
}

const out = (p) => join(projectRoot, p);
let written = 0;
let skipped = 0;
/** Content files are seeds: never overwrite edits unless --force. */
function seed(path, content) {
  if (existsSync(out(path)) && !force) {
    skipped++;
    return;
  }
  writeFile(out(path), content);
  written++;
}
const seedJson = (path, data) => seed(path, JSON.stringify(data, null, 2) + '\n');
const tinaRef = (collection, id, ext = 'json') => `content/${collection}/${id}.${ext}`;

// ---------------------------------------------------------------- media
console.log('• Building media manifest …');
const manifest = buildMediaManifest({ crawlRoot, projectRoot });
const imageIndex = indexByBasename(manifest);
const videoById = new Map(manifest.videos.map((v) => [v.id, v]));
const HERO_VIDEO_ID = VIDEO_TABLE.find(([, name]) => name === 'home/hero')[0];

// ---------------------------------------------------------------- products
console.log('• Extracting products …');
const { products, missingImages } = extractProducts({ crawlRoot, imageIndex });
manifest.missingImages = [...new Map(missingImages.map((m) => [m.target, m])).values()];
writeJson(out('src/data/generated/media-manifest.json'), manifest);
const staged = stageReadyImages({ manifest, crawlRoot, projectRoot });
writeFile(out('docs/MEDIA_CONVERSION.md'), renderMediaDoc(manifest));

// Flat, denormalised snapshot: one row per variant (initial data layer, never edited by hand).
const flat = products.flatMap((p) =>
  p.variants.map((v) => ({
    productHandle: p.handle,
    productTitle: p.title,
    productType: p.productType,
    collections: p.collections,
    variantId: v.id,
    variantTitle: v.title,
    sku: v.sku,
    ...Object.fromEntries(v.options.map((o, i) => [`option${i + 1}`, `${o.name}: ${o.value}`])),
    priceGBP: v.price,
    compareAtPriceGBP: v.compareAtPrice,
    available: v.available,
    inventoryQuantity: v.inventoryQuantity,
    subscriptionPlans: p.subscription.plans.map((s) => s.name),
    ratingValue: p.rating?.value ?? null,
    ratingCount: p.rating?.count ?? null,
    image: v.image ?? p.media.find((m) => m.type === 'image')?.src ?? null,
    shopifyProductId: p.shopifyProductId,
    shopifyVariantId: v.shopifyVariantId,
    sourceCurrency: p.sourceCurrency,
    sourceFxRate: p.sourceFxRate,
  })),
);
writeJson(out('src/data/extracted/catalog.flat.json'), {
  generatedFrom: 'offline crawl of sapgoodenergy.com (EGP prices converted back to GBP with the crawl\'s own Shopify.currency.rate, rounded to 50p)',
  currency: 'GBP',
  rows: flat,
});

// Purchase limits are DUMMY data standing in for the MageComp purchase-limit app.
const DUMMY_LIMITS = {
  'case-with-10-sap': { min: 1, max: 6, step: 1 },
  'sap40-case-of-10': { min: 1, max: 6, step: 1 },
  'b3g1-bundle': { min: 1, max: 3, step: 1 },
};

for (const p of products) {
  const frontmatter = {
    title: p.title,
    handle: p.handle,
    status: 'active',
    productType: p.productType,
    vendor: p.vendor,
    collections: p.collections.map((c) => tinaRef('collections', c)),
    tags: p.tags,
    seo: { title: p.seoTitle, description: p.seoDescription },
    options: p.options,
    variants: p.variants.map(({ shopifyVariantId, ...v }) => ({ ...v, shopifyVariantId })),
    subscription: p.subscription,
    purchaseLimit: { ...(DUMMY_LIMITS[p.handle] ?? { min: 1, max: 10, step: 1 }), source: 'dummy:magecomp' },
    media: p.media.map((m) => {
      if (m.type === 'image') return { _template: 'image', src: m.src, alt: m.alt };
      const v = m.videoId ? videoById.get(m.videoId) : undefined;
      return {
        _template: 'video',
        src: v ? '/' + v.target : null,
        poster: v ? '/' + v.posterTarget : m.poster ?? null,
        alt: m.alt,
        player: { autoplay: true, muted: true, loop: true, controls: false, preload: 'metadata' },
      };
    }),
    review: p.rating ? tinaRef('reviews', p.handle) : null,
    shopify: { productId: p.shopifyProductId },
  };
  seed(`content/products/${p.handle}.md`, `---\n${toYaml(frontmatter)}\n---\n\n${p.descriptionMarkdown}`);

  if (p.rating) {
    seedJson(`content/reviews/${p.handle}.json`, {
      product: tinaRef('products', p.handle, 'md'),
      source: 'junip-snapshot',
      ratingValue: p.rating.value,
      ratingCount: p.rating.count,
      bestRating: 5,
      worstRating: 1,
      // Individual Junip review bodies were loaded client-side by the Junip widget and are
      // NOT present in the crawl. Add curated reviews here; they render statically.
      reviews: [],
      capturedAt: '2026-12-17',
    });
  }
}

// ---------------------------------------------------------------- collections
const COLLECTIONS = {
  fuel: { title: 'Fuel', description: 'Natural maple + Himalayan salt endurance fuel: gels, drink mix and bundles.' },
  merch: { title: 'Merch', description: 'Race kit, bottles and SAP merchandise.' },
};
for (const [handle, c] of Object.entries(COLLECTIONS)) {
  seedJson(`content/collections/${handle}.json`, {
    handle,
    title: c.title,
    description: c.description,
    seo: { title: `${c.title} | SAPGOODENERGY`, description: c.description },
    products: products.filter((p) => p.collections.includes(handle)).map((p) => tinaRef('products', p.handle, 'md')),
  });
}

// ---------------------------------------------------------------- regions
// DUMMY FX rates (GBP -> currency). EGP is the crawl's own captured rate.
const FX = { GBP: 1, EUR: 1.17, USD: 1.27, AUD: 1.95, CAD: 1.75, CZK: 29.1, DKK: 8.72, EGP: 70.738122, HKD: 9.9, HUF: 455, ISK: 175, MYR: 5.95, NZD: 2.15, PLN: 5.0, RON: 5.82, SGD: 1.71, KRW: 1750, SEK: 13.4, CHF: 1.12, AED: 4.66 };
for (const r of extractRegions({ crawlRoot })) {
  seedJson(`content/regions/${r.code.toLowerCase()}.json`, {
    code: r.code,
    name: r.name,
    currency: r.currency,
    symbol: r.symbol,
    locale: `en-${r.code}`,
    fxFromGBP: FX[r.currency] ?? 1,
    fxSource: r.currency === 'EGP' ? 'crawl:Shopify.currency.rate' : 'dummy',
    isDefault: r.code === 'GB',
    enabled: true,
  });
}

// ---------------------------------------------------------------- testimonials
const testimonials = extractTestimonials({ crawlRoot, imageIndex });
testimonials.forEach((t, i) => {
  const slug = t.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  seedJson(`content/testimonials/${slug}.json`, { ...t, order: i + 1 });
});

// ---------------------------------------------------------------- dummy commerce rules
const variantOf = (h) => products.find((p) => p.handle === h)?.variants[0]?.id;
seedJson('content/bundles/fuel-starter-trio.json', {
  title: 'Fuel starter trio',
  description: 'Drink mix + the Buy 3 Get 1 gel bundle + a cycling bottle. Save 10% when bought together.',
  active: true,
  source: 'dummy:fastbundle',
  items: [
    { product: tinaRef('products', 'sap-drink-mix', 'md'), variantId: variantOf('sap-drink-mix'), quantity: 1 },
    { product: tinaRef('products', 'b3g1-bundle', 'md'), variantId: variantOf('b3g1-bundle'), quantity: 1 },
    { product: tinaRef('products', 'cycling-bottles', 'md'), variantId: variantOf('cycling-bottles'), quantity: 1 },
  ],
  discount: { type: 'percentage', value: 10 },
  showOn: ['sap-drink-mix', 'b3g1-bundle', 'cycling-bottles'].map((h) => tinaRef('products', h, 'md')),
});
seedJson('content/promotions/free-bottle-over-60.json', {
  title: 'Free SAP bottle on orders over £60',
  type: 'gift-with-purchase',
  active: true,
  source: 'dummy:bogos',
  thresholdPence: 6000,
  gift: { product: tinaRef('products', 'cycling-bottles', 'md'), variantId: variantOf('cycling-bottles'), quantity: 1 },
  progressMessage: 'Spend {remaining} more for a free SAP bottle',
  unlockedMessage: 'You unlocked a free SAP bottle!',
});

// ---------------------------------------------------------------- forms + settings
seedJson('content/forms/restock.json', {
  id: 'restock',
  heading: 'Back soon. Get notified.',
  body: "This one sold out. Leave your email and we'll let you know as soon as it's back in stock.",
  emailLabel: 'Email address',
  submitLabel: 'Notify me',
  successMessage: "You're on the list. We'll email you when it's back.",
  consentText: 'By signing up you agree to receive a one-off restock email. No spam.',
  // TODO(klaviyo): re-enable remote submission (see src/lib/integrations/klaviyo.ts).
  delivery: 'local-only',
});

const ogFromIndex = imageIndex.get('OpenGraph_0a8be4d7-6750-46f5-8f6d-4468366c57a1.webp');
seedJson('content/settings/site.json', {
  name: 'SAPGOODENERGY',
  tagline: "Not a gel – It's SAP. All natural endurance fuel.",
  description:
    'Organic maple + Himalayan salt. Nothing artificial. Fuel every session, not just races. Built by runners who hated gels. SAP is fuel you actually look forward to taking.',
  defaultRegion: tinaRef('regions', 'gb'),
  defaultOgImage: ogFromIndex ? '/' + ogFromIndex : '/src/assets/images/shared/why-wildcharge-image.webp',
  twitterHandle: null,
  social: { instagram: 'https://www.instagram.com/sapgoodenergy/' },
  navigation: [
    { label: 'Shop fuel', href: '/collections/fuel' },
    { label: 'Merch', href: '/collections/merch' },
    { label: 'All products', href: '/collections/all' },
  ],
  announcement: 'Free UK shipping on subscriptions',
});

seedJson('content/pages/home.json', {
  hero: {
    eyebrow: 'All natural endurance fuel',
    headline: "Not a gel – It's SAP.",
    subheadline: 'Organic maple + Himalayan salt. Nothing artificial. Built by runners who hated gels.',
    cta: { label: 'Shop fuel', href: '/collections/fuel' },
    video: '/' + videoById.get(HERO_VIDEO_ID).target,
    poster: '/' + videoById.get(HERO_VIDEO_ID).posterTarget,
    showParticles: true,
  },
  featuredCollection: tinaRef('collections', 'fuel'),
  testimonials: { heading: 'From runners. For everyone.', subheading: '"every mile starts with SAP"' },
  bundlePromo: tinaRef('bundles', 'fuel-starter-trio'),
});

const counts = manifest.images.reduce((acc, i) => ((acc[i.action] = (acc[i.action] ?? 0) + 1), acc), {});
console.log(`• Products: ${products.length}, variants: ${flat.length}, testimonials: ${testimonials.length}`);
console.log(`• Images: ${manifest.images.length}`, counts, `staged (copied, no conversion): ${staged}`);
console.log(`• Images referenced by products but absent from crawl: ${manifest.missingImages.length}`);
console.log(`• Videos: ${manifest.videos.length} (${manifest.videos.filter((v) => v.status === 'missing-source').length} missing source)`);
console.log(`• Content files written: ${written}, skipped (already exist): ${skipped}${force ? '' : ' — use --force to overwrite'}`);
