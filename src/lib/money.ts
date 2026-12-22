// Money helpers. Prices are stored in GBP pence; other currencies are display-only conversions
// using the (dummy) fxFromGBP rate of the selected region.
// TODO(shopify): when Markets are reconnected, prices per country come from the Storefront API
// (`@inContext(country:)`) instead of client-side FX conversion.

export interface MoneyRegion {
  currency: string;
  locale: string;
  fxFromGBP: number;
}

export const GBP_REGION: MoneyRegion = { currency: 'GBP', locale: 'en-GB', fxFromGBP: 1 };

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(locale: string, currency: string): Intl.NumberFormat {
  const key = `${locale}|${currency}`;
  let f = formatters.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(locale, { style: 'currency', currency });
    } catch {
      f = new Intl.NumberFormat('en-GB', { style: 'currency', currency });
    }
    formatters.set(key, f);
  }
  return f;
}

export function convertFromGBP(pence: number, region: MoneyRegion): number {
  return (pence / 100) * region.fxFromGBP;
}

export function formatMoney(pence: number, region: MoneyRegion = GBP_REGION): string {
  return formatter(region.locale, region.currency).format(convertFromGBP(pence, region));
}
