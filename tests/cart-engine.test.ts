import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeCart, clampQuantity, lineKey, applyPlanDiscount } from '../src/lib/cart/engine.ts';
import type { Catalog, CartRules } from '../src/lib/cart/types.ts';

const catalog: Catalog = {
  mix: { id: 'mix', productHandle: 'sap-drink-mix', productTitle: 'SAP Mix', title: '', price: 3600, compareAtPrice: null, available: true, inventoryQuantity: 24, image: null, limit: { min: 1, max: 10, step: 1 }, plans: [{ id: 'p30', name: 'Every 30 days', description: '', discountPercent: 10 }] },
  gels: { id: 'gels', productHandle: 'b3g1-bundle', productTitle: 'B3G1', title: '', price: 2700, compareAtPrice: null, available: true, inventoryQuantity: 24, image: null, limit: { min: 1, max: 3, step: 1 }, plans: [] },
  bottle: { id: 'bottle', productHandle: 'cycling-bottles', productTitle: 'Bottle', title: 'Black', price: 1000, compareAtPrice: null, available: true, inventoryQuantity: 24, image: null, limit: { min: 1, max: 10, step: 1 }, plans: [] },
  sold: { id: 'sold', productHandle: 'case', productTitle: 'Case', title: '', price: 2700, compareAtPrice: null, available: false, inventoryQuantity: 0, image: null, limit: { min: 1, max: 6, step: 1 }, plans: [] },
};
const noRules: CartRules = { bundles: [], promotions: [] };
const line = (variantId: string, quantity: number, plan: string | null = null, bundleId?: string) => ({ key: lineKey(variantId, plan, bundleId), variantId, quantity, sellingPlanId: plan, bundleId });

test('clampQuantity snaps to limits and step', () => {
  assert.equal(clampQuantity(0, { min: 1, max: 6, step: 1 }), 1);
  assert.equal(clampQuantity(9, { min: 1, max: 6, step: 1 }), 6);
  assert.equal(clampQuantity(5, { min: 2, max: 12, step: 2 }), 6);
  assert.equal(clampQuantity(Number.NaN, { min: 1, max: 6, step: 1 }), 1);
});

test('subtotal, subscription discount and item count', () => {
  const view = computeCart([line('mix', 2, 'p30'), line('bottle', 1)], catalog, noRules);
  assert.equal(applyPlanDiscount(3600, 10), 3240);
  assert.equal(view.subtotal, 3240 * 2 + 1000);
  assert.equal(view.itemCount, 3);
  assert.equal(view.total, view.subtotal);
});

test('bundle discount applies per complete set only', () => {
  const rules: CartRules = {
    bundles: [{ id: 'trio', title: 'Trio', active: true, items: [{ variantId: 'mix', quantity: 1 }, { variantId: 'gels', quantity: 1 }, { variantId: 'bottle', quantity: 1 }], discount: { type: 'percentage', value: 10 } }],
    promotions: [],
  };
  assert.equal(computeCart([line('mix', 1), line('gels', 1)], catalog, rules).discountTotal, 0);
  const view = computeCart([line('mix', 1), line('gels', 1), line('bottle', 1)], catalog, rules);
  assert.equal(view.discountTotal, Math.round((3600 + 2700 + 1000) * 0.1));
  assert.equal(view.total, 7300 - 730);
});

test('gift with purchase unlocks at threshold', () => {
  const rules: CartRules = {
    bundles: [],
    promotions: [{ id: 'gift', title: 'Free bottle', active: true, thresholdPence: 6000, gift: { variantId: 'bottle', quantity: 1 }, progressMessage: 'Spend {remaining} more', unlockedMessage: 'Unlocked!' }],
  };
  const below = computeCart([line('mix', 1)], catalog, rules);
  assert.equal(below.gifts.length, 0);
  assert.equal(below.giftProgress[0].message, 'Spend £24.00 more');
  const above = computeCart([line('mix', 2)], catalog, rules);
  assert.equal(above.gifts.length, 1);
  assert.equal(above.giftProgress[0].unlocked, true);
});

test('warnings for sold-out items, limits and unknown variants', () => {
  const view = computeCart([line('sold', 1), line('gels', 5), line('ghost', 1)], catalog, noRules);
  const kinds = view.warnings.map((w) => w.kind).sort();
  assert.deepEqual(kinds, ['limit', 'unavailable', 'unknown-variant']);
});

test('cheapest-free: every 4th unit added through the builder is free', () => {
  const rules: CartRules = {
    bundles: [{ id: 'b3g1', title: 'B3G1', active: true, items: [{ variantId: 'mix', quantity: 1 }, { variantId: 'gels', quantity: 1 }], discount: { type: 'cheapest-free', value: 4 } }],
    promotions: [],
  };
  const off = (...lines: ReturnType<typeof line>[]) => computeCart(lines, catalog, rules).discountTotal;
  const built = (id: string, quantity: number, plan: string | null = null) => line(id, quantity, plan, 'b3g1');
  assert.equal(off(built('mix', 3)), 0);
  assert.equal(off(built('mix', 3), built('gels', 1)), 2700);
  assert.equal(off(built('mix', 8)), 7200);
  assert.equal(off(line('mix', 4)), 0);
  assert.equal(off(built('mix', 3), line('mix', 1)), 0);
  assert.equal(off(built('mix', 4, 'p30')), 0);
  assert.equal(off(built('mix', 3), built('bottle', 1)), 0);
});
