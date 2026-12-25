// The seam between the UI and a commerce backend. Islands only talk to `commerce`
// (src/lib/commerce/index.ts), so swapping local -> Shopify is a one-line change.
import type { CartLine } from '../cart/types.ts';

export interface CommerceProvider {
  readonly name: 'local' | 'shopify';
  addLines(lines: { variantId: string; quantity: number; sellingPlanId?: string | null; bundleId?: string }[]): Promise<void>;
  updateLine(key: string, quantity: number): Promise<void>;
  removeLine(key: string): Promise<void>;
  getLines(): CartLine[];
  /** Where the "Checkout" button sends the shopper. */
  checkoutUrl(): Promise<string | null>;
  setCountry(countryCode: string): Promise<void>;
}
