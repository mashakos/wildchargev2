// Live price/stock endpoint — runs on the Cloudflare Worker (on-demand), everything else is static.
// Edge caching: 60s via Astro route caching + the Cloudflare cache provider (astro.config.mjs
// `routeRules['/api/pricing']`), reinforced per request below.
//
// For the offline prototype it serves the BUILD-TIME FALLBACK snapshot only; the live fetch is
// commented out.  GET /api/pricing?variants=123,456&country=GB
import type { APIRoute } from 'astro';
import { fallbackPricing } from '../../lib/pricing';

export const prerender = false;

const MAX_VARIANTS = 100;

export const GET: APIRoute = async (context) => {
  const params = context.url.searchParams;
  const requested = (params.get('variants') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))
    .slice(0, MAX_VARIANTS);
  const country = (params.get('country') ?? 'GB').toUpperCase().slice(0, 2);

  const ids = requested.length ? requested : Object.keys(fallbackPricing.items);
  const items = Object.fromEntries(ids.filter((id) => fallbackPricing.items[id]).map((id) => [id, fallbackPricing.items[id]]));

  // TODO(live-pricing): fetch live price + stock per market from Shopify, then merge over fallback.
  // const live = await storefrontFetch(VARIANT_PRICING, {
  //   ids: ids.map((id) => `gid://shopify/ProductVariant/${id}`),
  //   country,
  // }); // src/lib/commerce/shopify/{client,queries}.ts — token from a Worker secret binding
  // for (const node of live.nodes) { ...map price.amount (major units) -> pence, quantityAvailable... }

  context.cache.set({ maxAge: 60, swr: 30, tags: ['pricing', `pricing:${country}`] });

  return new Response(
    JSON.stringify({
      generatedAt: fallbackPricing.generatedAt,
      currency: 'GBP',
      country,
      source: fallbackPricing.source,
      items,
    }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=30',
      },
    },
  );
};
