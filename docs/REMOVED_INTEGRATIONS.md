# Removed integrations

Nothing below is loaded by the prototype. The scan in `npm run verify` fails the check if any of
these hosts appear in the built output.

| Integration | Purpose on the original site | Prototype replacement |
|---|---|---|
| Shopify Storefront/AJAX cart, `shop-js`, Shop Pay / portable wallets, customer-authentication-web | cart, checkout, login | local cart (nanostores); Shopify code commented in `src/lib/commerce/shopify` |
| Shopify web pixels, `wpm`, monorail, perf-kit, consent-tracking-api, privacy banner, `origin_trials`, `webmcp`, checkout prefetch | analytics / platform | none |
| Google Tag Manager, Meta pixel, Microsoft Clarity | tracking | none |
| Klaviyo (onsite JS + restock form `RQEQRP`) | email capture, back-in-stock | local waitlist store; `src/lib/integrations/klaviyo.ts` (disabled) |
| Junip | reviews widget | static rating snapshot (`content/reviews`) |
| Skio | subscriptions | selling plans in product content; subscribe option in the product form |
| FastBundle | bundles | dummy rule in `content/bundles`, applied by the cart engine |
| BOGOS / FreeGifts | gift with purchase | dummy rule in `content/promotions` |
| MageComp purchase-limit | quantity caps | `purchaseLimit` on products (dummy values) |
| Section Factory (sticky ATC, video carousel) | UI | native components |
| Shoplift | A/B testing (+ GT Standard fonts) | none |
| Gorgias | support chat | none |
| Superfiliate | affiliates | none |
| jQuery 3.5 (googleapis) | app dependency | none |
| Font files served from `cdn.shopify.com` (GT Pressura LC Standard Medium, Helvetica Neue LT Std 85 Heavy) | typography | Same fonts, copied to `src/assets/fonts/` and declared in `fonts.css` with the mirror's weights (500 / 800). Licensed fonts: confirm the licence covers self-hosting before publishing. |
| Live Storefront token found in the crawl | — | **not copied**; `.env.example` has `__REPLACE_ME__` placeholders |

## Search (removed entirely)
The Typesense integration (client, InstantSearch adapter, indexer, docker-compose, `SearchModal`, `/data/search-index.json`, `SearchAction` JSON-LD) was deleted on request. Nothing in the site searches.
