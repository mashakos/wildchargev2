// Junip reviews — DISABLED. Ratings come from a static snapshot (content/reviews/*.json),
// extracted from the crawled Product JSON-LD. Individual review bodies were rendered client-side
// by the Junip widget and are not in the crawl. This will be replaced by a new review system.
// TODO(junip): fetch reviews at build time instead of client-side if Junip is kept:
//
// export async function fetchJunipReviews(productId: string) {
//   const res = await fetch(`https://api.juniphq.com/v1/product_reviews?product_id=${productId}`, {
//     headers: { 'Junip-Store-Key': import.meta.env.PUBLIC_JUNIP_STORE_KEY },
//   });
//   return res.json();
// }

export const JUNIP_ENABLED = false;
