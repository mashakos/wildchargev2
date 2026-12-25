# wildchargev2: Wildcharge storefront prototype

Offline **Astro 7** prototype: **product browsing + cart**,
static-first with **Preact** islands and **nanostores**, deployed to **Cloudflare Workers**.
`TODO(...)` markers, with dummy placeholders in `.env.example`.

## Quick start

```bash
npm install
cp .env.example .env            # optional; all values are placeholders
npm run dev                     # http://localhost:4321 (runs build-data first)
```

| Command                                                           | What it does                                                                                                      |
|-------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| `npm run extract -- --source <crawl-dir> [--force]`               | One-off: crawl → `src/data/extracted/catalog.flat.json`, `content/**`, media manifest, `docs/MEDIA_CONVERSION.md` |
| `npm run build-data`                                              | content → `pricing.fallback.json` (also runs before dev/build)                                                    |
| `npm run typecheck`                                               | `astro check` (TypeScript + Astro diagnostics)                                                                    |
| `npm test`                                                        | cart engine, content schemas, template invariants, search-removed guard (`node --test`)                           |
| `npm run build`                                                   | static pages + Worker (`.cloudflare/output/v1/workers/default`)                                                   |
| `npm run preview`                                                 | run the built Worker locally (workerd)                                                                            |
| `npx serve .cloudflare/output/v1/workers/default/assets -l 4321 ` | run locally with zipped assets                                                                                    |
| `npm run verify`                                                  | proof: planned files exist + requirement → implementation checklist                                               |
| `npm run media:check -- --list`                                   | which manually-converted media files are still missing                                                            |
| `npm run deploy`                                                  | build + `wrangler deploy`                                                                                         |

Set `SITE_URL` (e.g. `SITE_URL=https://staging.example.com npm run build`) so canonical, Open Graph
and sitemap URLs are absolute. Nothing hardcodes a domain.

## Password protection

The whole site asks for a login (HTTP Basic auth, `src/worker.ts`). Locally, set `BASIC_AUTH_USER` and
`BASIC_AUTH_PASS` in `.env`. In Cloudflare, add the same two names to the Worker as **secrets**
(Workers & Pages → wildchargev2 → Settings → Variables and Secrets). Without them every request returns 500.
token is used

## Layout

```
content/            TinaCMS-ready content (1 file per document)
src/content.config.ts, src/lib/schemas/   Zod schemas (source of truth)
src/data/extracted/ flat crawl snapshot     src/data/generated/  build-time JSON
src/assets/images|videos   local media (see docs/MEDIA_CONVERSION.md)
src/components/islands/    Preact islands    src/scripts/  vanilla JS
src/stores/         nanostores (cart, region, waitlist, pricing)
src/lib/            cart engine, money, commerce (local + disabled Shopify), SEO, media
src/pages/api/pricing.ts   Worker route, 60s edge cache, live fetch disabled
tina/schema.reference.ts   TinaCMS collection definitions (not installed yet)
docs/               ARCHITECTURE, MEDIA_CONVERSION, TINACMS, TYPESENSE, REMOVED_INTEGRATIONS, PHASE1
```

## Manual step required

Convert the media listed in **`docs/MEDIA_CONVERSION.md`** and save each file at its target path.
Until then, pages render placeholders (and video posters) and the build logs `[media] missing …` warnings.
