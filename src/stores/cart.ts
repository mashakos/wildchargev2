// Cart state shared by every island on the page (nanostores are module singletons).
import { atom, computed, map } from 'nanostores';
import { persistentJSON } from '@nanostores/persistent';
import { computeCart, lineKey, clampQuantity } from '../lib/cart/engine.ts';
import type { Catalog, CartLine, CartRules, CatalogVariant } from '../lib/cart/types.ts';
import { formatMoney } from '../lib/money.ts';
import { $region } from './region.ts';

/** Persisted lines only; prices are always recomputed from the catalog. */
export const $cartLines = persistentJSON<CartLine[]>('sap:cart:v1', []);
export const $cartOpen = atom(false);
export const $catalog = map<Catalog>({});
export const $cartRules = atom<CartRules>({ bundles: [], promotions: [] });

export const $cartView = computed([$cartLines, $catalog, $cartRules, $region], (lines, catalog, rules, region) =>
  computeCart(lines, catalog, rules, (p) => formatMoney(p, region)),
);

export const $cartCount = computed($cartLines, (lines) => lines.reduce((n, l) => n + l.quantity, 0));

export function registerCatalog(variants: CatalogVariant[]) {
  for (const v of variants) if (!$catalog.get()[v.id]) $catalog.setKey(v.id, v);
}

export function registerRules(rules: CartRules) {
  if (rules.bundles.length || rules.promotions.length) $cartRules.set(rules);
}

export function addLine(variantId: string, quantity: number, sellingPlanId: string | null = null, bundleId?: string) {
  const variant = $catalog.get()[variantId];
  const key = lineKey(variantId, sellingPlanId, bundleId);
  const lines = [...$cartLines.get()];
  const existing = lines.find((l) => l.key === key);
  const wanted = (existing?.quantity ?? 0) + quantity;
  const qty = variant ? clampQuantity(wanted, variant.limit) : wanted;
  if (existing) existing.quantity = qty;
  else lines.push({ key, variantId, quantity: qty, sellingPlanId, bundleId });
  $cartLines.set(lines.map((l) => ({ ...l })));
}

export function setLineQuantity(key: string, quantity: number) {
  const lines = $cartLines.get();
  if (quantity <= 0) return removeLine(key);
  $cartLines.set(
    lines.map((l) => {
      if (l.key !== key) return l;
      const variant = $catalog.get()[l.variantId];
      return { ...l, quantity: variant ? clampQuantity(quantity, variant.limit) : quantity };
    }),
  );
}

export function removeLine(key: string) {
  $cartLines.set($cartLines.get().filter((l) => l.key !== key));
}

export function clearCart() {
  $cartLines.set([]);
}

export const openCart = () => $cartOpen.set(true);
export const closeCart = () => $cartOpen.set(false);
