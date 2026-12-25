// Pure cart pricing engine (no DOM, no stores). Applies subscriptions, purchase limits
// (dummy MageComp rules), bundle discounts (dummy FastBundle rules) and gift-with-purchase
// (dummy BOGOS rules). When Shopify is reconnected these rules move to Shopify Functions and
// the cart totals come from the Storefront API instead — see src/lib/commerce/shopify.
import type { Catalog, CartLine, CartRules, CartView, PricedLine, PurchaseLimit, CartWarning } from './types.ts';

export const lineKey = (variantId: string, sellingPlanId: string | null, bundleId?: string) =>
  `${variantId}::${sellingPlanId ?? 'once'}${bundleId ? `::${bundleId}` : ''}`;

/** Snap a requested quantity into [min, max] on the step grid. */
export function clampQuantity(quantity: number, limit: PurchaseLimit): number {
  const { min, max, step } = limit;
  if (!Number.isFinite(quantity)) return min;
  const stepped = Math.round((quantity - min) / step) * step + min;
  return Math.min(max, Math.max(min, stepped));
}

export function applyPlanDiscount(price: number, discountPercent: number): number {
  return Math.round(price * (1 - discountPercent / 100));
}

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`);

export function computeCart(
  lines: CartLine[],
  catalog: Catalog,
  rules: CartRules,
  formatMoney: (pence: number) => string = (p) => `£${(p / 100).toFixed(2)}`,
): CartView {
  const warnings: CartWarning[] = [];
  const priced: PricedLine[] = [];

  for (const line of lines) {
    const variant = catalog[line.variantId];
    if (!variant) {
      warnings.push({ key: line.key, kind: 'unknown-variant', message: 'This item is no longer available.' });
      continue;
    }
    const plan = line.sellingPlanId ? variant.plans.find((p) => p.id === line.sellingPlanId) ?? null : null;
    const unitPrice = plan ? applyPlanDiscount(variant.price, plan.discountPercent) : variant.price;
    if (!variant.available) {
      warnings.push({ key: line.key, kind: 'unavailable', message: `${variant.productTitle} is out of stock.` });
    }
    const clamped = clampQuantity(line.quantity, variant.limit);
    if (clamped !== line.quantity) {
      warnings.push({
        key: line.key,
        kind: 'limit',
        message: `Quantity for ${variant.productTitle} must be between ${variant.limit.min} and ${variant.limit.max}.`,
      });
    }
    priced.push({ ...line, variant, plan, unitPrice, lineTotal: unitPrice * line.quantity });
  }

  const subtotal = priced.reduce((sum, l) => sum + l.lineTotal, 0);
  const itemCount = priced.reduce((sum, l) => sum + l.quantity, 0);

  // Bundles: discount every complete set present in the cart.
  const qtyByVariant = new Map<string, number>();
  for (const l of priced) qtyByVariant.set(l.variantId, (qtyByVariant.get(l.variantId) ?? 0) + l.quantity);
  const discounts: CartView['discounts'] = [];
  for (const bundle of rules.bundles) {
    if (!bundle.active || bundle.items.length === 0) continue;
    if (bundle.discount.type === 'cheapest-free') {
      // Mix and match: `items` are the eligible variants, `value` the set size. Only one-time lines added by the builder.
      const ids = new Set(bundle.items.map((i) => i.variantId));
      const units = priced
        .filter((l) => l.bundleId === bundle.id && !l.plan && ids.has(l.variantId))
        .flatMap((l) => Array<number>(l.quantity).fill(l.unitPrice))
        .sort((a, b) => b - a);
      const size = bundle.discount.value;
      const amount = units.filter((_, i) => (i + 1) % size === 0).reduce((sum, p) => sum + p, 0);
      if (amount > 0) discounts.push({ id: bundle.id, title: bundle.title, amount });
      continue;
    }
    const sets = Math.min(...bundle.items.map((i) => Math.floor((qtyByVariant.get(i.variantId) ?? 0) / i.quantity)));
    if (sets < 1) continue;
    const setValue = bundle.items.reduce((sum, i) => sum + (catalog[i.variantId]?.price ?? 0) * i.quantity, 0);
    const amount =
      bundle.discount.type === 'percentage'
        ? Math.round((setValue * sets * bundle.discount.value) / 100)
        : Math.round(bundle.discount.value * sets);
    discounts.push({ id: bundle.id, title: bundle.title, amount: Math.min(amount, subtotal) });
  }
  const discountTotal = Math.min(subtotal, discounts.reduce((s, d) => s + d.amount, 0));
  const total = subtotal - discountTotal;

  // Gift with purchase.
  const gifts: CartView['gifts'] = [];
  const giftProgress: CartView['giftProgress'] = [];
  for (const promo of rules.promotions) {
    if (!promo.active || itemCount === 0) continue;
    const giftVariant = catalog[promo.gift.variantId];
    const remaining = Math.max(0, promo.thresholdPence - total);
    const unlocked = remaining === 0;
    if (unlocked && giftVariant) gifts.push({ variant: giftVariant, quantity: promo.gift.quantity, promotionId: promo.id });
    giftProgress.push({
      promotionId: promo.id,
      threshold: promo.thresholdPence,
      remaining,
      unlocked,
      message: unlocked ? promo.unlockedMessage : fill(promo.progressMessage, { remaining: formatMoney(remaining) }),
    });
  }

  return { lines: priced, gifts, discounts, giftProgress, warnings, itemCount, subtotal, discountTotal, total };
}
