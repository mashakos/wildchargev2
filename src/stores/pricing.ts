// Live price/stock overlay. Starts from the build-time fallback; live refresh is DISABLED.
import { atom } from 'nanostores';
import { fallbackPricing, type PricingSnapshot } from '../lib/pricing.ts';

export const $pricing = atom<PricingSnapshot>(fallbackPricing);

/**
 * Refresh prices/stock from the Worker endpoint (/api/pricing, 60s edge cache).
 * Inactive for the offline prototype: returns the fallback snapshot unchanged.
 */
export async function refreshPricing(_variantIds: string[], _country = 'GB'): Promise<PricingSnapshot> {
  if (import.meta.env.PUBLIC_LIVE_PRICING !== 'true') return $pricing.get();

  // TODO(live-pricing): enable once /api/pricing returns live data.
  // const qs = new URLSearchParams({ variants: _variantIds.join(','), country: _country });
  // const res = await fetch(`/api/pricing?${qs}`);
  // if (res.ok) {
  //   const live = (await res.json()) as PricingSnapshot;
  //   $pricing.set({ ...$pricing.get(), ...live, items: { ...$pricing.get().items, ...live.items } });
  // }
  return $pricing.get();
}
