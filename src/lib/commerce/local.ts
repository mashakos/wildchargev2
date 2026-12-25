// Active provider for the offline prototype: everything lives in nanostores + localStorage.
import type { CommerceProvider } from './types.ts';
import { $cartLines, addLine, setLineQuantity, removeLine as removeStoreLine } from '../../stores/cart.ts';
import { setRegion } from '../../stores/region.ts';

export const localCommerce: CommerceProvider = {
  name: 'local',
  async addLines(lines) {
    for (const l of lines) addLine(l.variantId, l.quantity, l.sellingPlanId ?? null, l.bundleId);
  },
  async updateLine(key, quantity) {
    setLineQuantity(key, quantity);
  },
  async removeLine(key) {
    removeStoreLine(key);
  },
  getLines() {
    return $cartLines.get();
  },
  async checkoutUrl() {
    // No checkout in the prototype. TODO(shopify): return cart.checkoutUrl from the Storefront API.
    return null;
  },
  async setCountry(code) {
    setRegion(code);
  },
};
