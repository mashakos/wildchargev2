// Vanilla (no framework) price localiser: rewrites every server-rendered `[data-price-gbp]`
// when the region store changes. Shares the nanostore instance with the Preact islands.
import { $region, registerRegions } from '../stores/region';
import { formatMoney } from '../lib/money';
import type { Region } from '../lib/schemas/content';

const data = document.getElementById('sap-regions');
if (data?.textContent) registerRegions(JSON.parse(data.textContent) as Region[]);

$region.subscribe((region) => {
  for (const node of document.querySelectorAll<HTMLElement>('[data-price-gbp]')) {
    node.textContent = formatMoney(Number(node.dataset.priceGbp), region);
  }
  document.documentElement.dataset.currency = region.currency;
});
