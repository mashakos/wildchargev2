# Architecture & refined technical analysis

Offline Astro prototype of the SAP Good Energy storefront, focused on **product browsing and
the cart**. It targets **Cloudflare Workers**, makes **no live API calls**, and is shaped for
**TinaCMS** later.

## 1. What the crawl actually contains (audit facts that drove the design)

| Finding | Consequence |
|---|---|
| Shopify Horizon theme + custom sections built as a Vite/**React** app (192 KB React runtime). No source available. | Rebuilt from scratch: static `.astro` + small **Preact** islands. |
| Crawled from Egypt: all prices/carts in **EGP**. The page carries `Shopify.currency.rate` (70.738 EGP per GBP); the shop's base currency is GBP. | Extractor converts back to GBP pence with the crawl's own rate, rounded to 50p (e.g. 2547.00 EGP → £36.00). |
| 11 products, 53 variants (two race kits × 20), 3 subscription products (Skio selling plans), 7/11 sold out. | Full variant/option/plan model; restock flow is exercised by real data. |
| ~109 of 154 "jpg/png" files are really **AVIF** (98) or **JPEG XL** (2); 41 are WebP; 3 are real JPEG. Single width only. | WebP bytes and JPEGs are copied ("staged"); everything else goes to the manual conversion list. |
| 29 videos referenced; **13 have no media in the crawl** (9 HLS playlists without segments + the never-downloaded block-bundle carousel). | Video component falls back to the poster image; list in `docs/MEDIA_CONVERSION.md`. |
| 50 product gallery images were never downloaded (only on-screen images were crawled). | Listed separately as "source needed". |
| Junip review text is loaded client-side → **only aggregate ratings** (JSON-LD) are in the crawl. | Static rating snapshot per product; review bodies left empty and slot-ready. |
| Home "review_section" = 14 athlete testimonials embedded as JSON. | Extracted to `content/testimonials`. |
| 46 countries / 20 currencies in the localization form. | `content/regions` (GBP default, dummy FX). |
| 149 `<script>` tags per page, ~10 KB visible text in a 714 KB homepage; 15+ third-party apps. | None ported (see `REMOVED_INTEGRATIONS.md`). Built product page: ~106 KB HTML, 2 script tags, 0 third-party hosts. |

## 2. Layers

```
crawl (read-only) ──npm run extract──▶ src/data/extracted/catalog.flat.json   (flat snapshot, 1 row/variant)
                                    └▶ content/**  (1 file per document — TinaCMS-editable source of truth)
                                    └▶ src/data/generated/media-manifest.json + docs/MEDIA_CONVERSION.md
content/** ──prebuild (scripts/build-data.mjs)──▶ src/data/generated/pricing.fallback.json  (build-time price + stock)
content/** ──astro:content (Zod, src/lib/schemas/content.ts)──▶ pages + island props
```

## 3. Static vs interactive

| Piece | Implementation | Hydration | Why |
|---|---|---|---|
| Layout, header, footer, nav, breadcrumbs, product cards, gallery, description, testimonials, review snapshot, FAQ-style `<details>` | `.astro` | none | zero JS |
| Mobile menu | native `popover` | none | zero JS |
| Prices in static markup | `[data-price-gbp]` + vanilla `src/scripts/price-localizer.ts` | Astro `<script>` | one tiny module instead of N islands |
| Bundle "Add bundle" | vanilla event delegation | Astro `<script>` | single click handler |
| Cart button | Preact `CartButton` | `client:idle` | reads persisted cart count |
| Cart drawer | Preact `CartDrawer` (native `<dialog>`) | `client:idle` | lines, limits, subscriptions, bundles, gifts |
| Product form (variants, qty limits, one-off/subscribe) | Preact `ProductForm` | `client:idle` | stateful |
| Restock / waitlist | Preact `RestockForm` (inside ProductForm) | with parent | local-only submissions |
| Region & currency | Preact `RegionSelector` | header `client:idle`, footer `client:visible` | GBP default |
| Particle cloud | Preact shell + **Motion** `animate()` | `client:visible` | transform/opacity only; reduced-motion aware |

**Shared state:** nanostores (`src/stores`). They're module singletons, so every island and vanilla
script on a page shares one instance. Persisted: `sap:cart:v1`, `sap:region:v1`, `sap:waitlist:v1`.
The cart stores **lines only**; prices are recomputed by the pure engine
(`src/lib/cart/engine.ts`) from the catalog, so stale prices can never be persisted.

## 4. Disabled integrations (all marked `TODO(...)`)

| Marker | Where | What to do when reconnecting |
|---|---|---|
| `TODO(shopify)` | `src/lib/commerce/shopify/*`, `src/lib/commerce/index.ts`, `src/stores/region.ts`, `cloudflare.config.ts` | Fill `PUBLIC_SHOPIFY_*`, uncomment `provider.ts`/`queries.ts`/`client.ts`, swap `commerce` export. |
| `TODO(live-pricing)` | `src/pages/api/pricing.ts`, `src/stores/pricing.ts` | Uncomment Storefront fetch in the Worker; set `PUBLIC_LIVE_PRICING=true`. |
| `TODO(cdn)` | `src/lib/media/images.ts`, `src/lib/media/videos.ts` | Optional: serve product images from Shopify's CDN. |
| `TODO(klaviyo)` | `src/lib/integrations/klaviyo.ts`, `src/stores/waitlist.ts` | Send waitlist entries to Klaviyo back-in-stock. |
| `TODO(junip)` | `src/lib/integrations/junip.ts` | Replace with the new review system. |

## 5. Cloudflare Workers

* `@astrojs/cloudflare` 15 (Astro 7): Worker config lives in **`cloudflare.config.ts`**. The adapter no longer reads `wrangler.*`.
* `output: 'static'`: every page is prerendered. `/api/pricing` is the only on-demand route.
* **60-second edge cache:** Astro 7 route caching with `cacheCloudflare()` +
  `routeRules['/api/pricing'] = { maxAge: 60, swr: 30 }`. Verified response headers:
  `Cloudflare-CDN-Cache-Control: public, max-age=60, stale-while-revalidate=30` and `Cache-Tag: pricing,pricing:<CC>,…`.
* `/_astro/*` gets `Cache-Control: immutable` (adapter-generated `_headers`).
* The adapter auto-declares a `SESSION` KV binding (Astro sessions). It's unused by this prototype; it's harmless, but it gets provisioned on first deploy.
* Build output: `.cloudflare/output/v1/workers/default/{assets,bundle,worker.config.json}`. Deploy with `npm run deploy`.

## 6. SEO

* Absolute canonical/OG/Twitter URLs built from `Astro.site` (`SITE_URL` env). No hardcoded domain.
* OG image: optimised 1200×630 JPEG of the product's first image (falls back to the site default).
* Product JSON-LD from content title + Markdown body + **build-time fallback pricing** (`Offer` per
  variant or `AggregateOffer`, GBP, availability), plus `AggregateRating` from the Junip snapshot.
* `BreadcrumbList`, `CollectionPage`/`ItemList`, `Organization`, `WebSite`.
* `@astrojs/sitemap`, dynamic `robots.txt`, `404.html`. URLs keep Shopify's `/products/:handle` and `/collections/:handle` scheme (`?variant=` deep links supported).
