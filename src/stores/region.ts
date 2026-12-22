// Region & currency state. Default is GBP (United Kingdom).
import { atom, computed } from 'nanostores';
import { persistentAtom } from '@nanostores/persistent';
import type { Region } from '../lib/schemas/content.ts';

export const DEFAULT_REGION: Region = {
  code: 'GB',
  name: 'United Kingdom',
  currency: 'GBP',
  symbol: '£',
  locale: 'en-GB',
  fxFromGBP: 1,
  fxSource: 'base',
  isDefault: true,
  enabled: true,
};

export const $regions = atom<Region[]>([DEFAULT_REGION]);
export const $regionCode = persistentAtom<string>('sap:region:v1', 'GB');

export const $region = computed([$regions, $regionCode], (regions, code) =>
  regions.find((r) => r.code === code && r.enabled) ?? regions.find((r) => r.isDefault) ?? DEFAULT_REGION,
);

export function registerRegions(regions: Region[]) {
  if (regions.length > $regions.get().length) $regions.set(regions);
}

export function setRegion(code: string) {
  $regionCode.set(code);
  // TODO(shopify): sync the cart's buyer identity so checkout uses the right market:
  // await shopify.cartBuyerIdentityUpdate({ cartId, buyerIdentity: { countryCode: code } });
  // and POST /localization equivalent via the Storefront `localization` query.
}
