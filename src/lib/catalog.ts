// Server-side (build-time) helpers that turn content collections into island props.
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { getImage } from 'astro:assets';
import type { BundleRule, CartRules, CatalogVariant, GiftRule } from './cart/types.ts';
import { priceFor } from './pricing.ts';
import { resolveImage } from './media/images.ts';

export type ProductEntry = CollectionEntry<'products'>;

export async function getActiveProducts(): Promise<ProductEntry[]> {
  const all = await getCollection('products', (p) => p.data.status === 'active');
  return all.sort((a, b) => a.data.title.localeCompare(b.data.title));
}

export function firstImagePath(product: ProductEntry): string | null {
  const img = product.data.media.find((m) => m._template === 'image');
  return img && img._template === 'image' ? img.src : null;
}

export async function thumbnailUrl(path: string | null, width = 160): Promise<string | null> {
  const resolved = resolveImage(path);
  if (resolved.missing) return resolved.src.src;
  const img = await getImage({ src: resolved.src, width, format: 'webp' });
  return img.src;
}

/** Slim variant records for the cart/product islands. Price + stock come from the fallback JSON. */
export async function toCatalogVariants(product: ProductEntry): Promise<CatalogVariant[]> {
  const p = product.data;
  const productThumb = await thumbnailUrl(firstImagePath(product));
  return Promise.all(
    p.variants.map(async (v) => {
      const live = priceFor(v.id);
      return {
        id: v.id,
        productHandle: p.handle,
        productTitle: p.title,
        title: v.title === 'Default Title' ? '' : v.title,
        price: live?.price ?? v.price,
        compareAtPrice: live?.compareAtPrice ?? v.compareAtPrice,
        available: live?.available ?? v.available,
        inventoryQuantity: live?.inventoryQuantity ?? v.inventoryQuantity,
        image: v.image ? await thumbnailUrl(v.image) : productThumb,
        limit: { min: p.purchaseLimit.min, max: p.purchaseLimit.max, step: p.purchaseLimit.step },
        plans: p.subscription.enabled
          ? p.subscription.plans.map((s) => ({ id: s.id, name: s.name, description: s.description, discountPercent: s.discountPercent }))
          : [],
      };
    }),
  );
}

let cachedCatalog: CatalogVariant[] | null = null;
export async function getFullCatalog(): Promise<CatalogVariant[]> {
  cachedCatalog ??= (await Promise.all((await getActiveProducts()).map(toCatalogVariants))).flat();
  return cachedCatalog;
}

export async function getCartRules(): Promise<CartRules> {
  const bundles: BundleRule[] = (await getCollection('bundles')).map((b) => ({
    id: b.id,
    title: b.data.title,
    active: b.data.active,
    items: b.data.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    discount: b.data.discount,
  }));
  const promotions: GiftRule[] = (await getCollection('promotions')).map((p) => ({
    id: p.id,
    title: p.data.title,
    active: p.data.active,
    thresholdPence: p.data.thresholdPence,
    gift: { variantId: p.data.gift.variantId, quantity: p.data.gift.quantity },
    progressMessage: p.data.progressMessage,
    unlockedMessage: p.data.unlockedMessage,
  }));
  return { bundles, promotions };
}

export async function getSiteSettings() {
  const entry = await getEntry('settings', 'site');
  if (!entry) throw new Error('content/settings/site.json is missing');
  return entry.data;
}

export async function getRegions() {
  return (await getCollection('regions'))
    .map((r) => r.data)
    .filter((r) => r.enabled)
    .sort((a, b) => (a.isDefault ? -1 : b.isDefault ? 1 : a.name.localeCompare(b.name)));
}
