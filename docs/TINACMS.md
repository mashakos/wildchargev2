# TinaCMS readiness

Tina is **not installed** in Phase 1. The content model is already shaped so that wiring it later
is configuration, not migration.

## Rules the content follows

1. **One document per file:** `content/<collection>/<id>.(md|json)`. The filename is the id (Astro `glob` loader).
2. **Products are Markdown:** structured frontmatter + the description as the Markdown body (Tina `rich-text` with `isBody: true`).
3. **References are Tina paths:** e.g. `content/collections/fuel.json`. `tinaRef()` in
   `src/lib/schemas/content.ts` normalises them to ids for Astro. Bare ids also work.
4. **Media are path strings:** `/src/assets/images/...` and `/src/assets/videos/...`. With Tina
   `media: { tina: { publicFolder: '', mediaRoot: 'src/assets' } }` the media manager writes exactly
   these strings; `src/lib/media/*` resolves them via `import.meta.glob` (so Astro still optimises them).
5. **Blocks use `_template`:** `media[]` is `image | video` (Tina templates).
6. **No free-form records:** variant options are `[{ name, value }]` lists.
7. **Money is integer pence (GBP):** Tina `number` fields, no float rounding.

## Collections

| Collection | Path | Format | Notes |
|---|---|---|---|
| products | `content/products` | md | variants, subscription plans, purchase limits, media blocks |
| collections | `content/collections` | json | ordered product references |
| regions | `content/regions` | json | 46 countries; `isDefault` = GB/GBP; dummy `fxFromGBP` |
| testimonials | `content/testimonials` | json | athlete quotes from the crawl |
| reviews | `content/reviews` | json | Junip rating snapshot + optional curated reviews |
| bundles | `content/bundles` | json | dummy FastBundle rule |
| promotions | `content/promotions` | json | dummy BOGOS gift-with-purchase |
| forms | `content/forms` | json | restock form copy/config |
| settings | `content/settings` | json | singleton: name, nav, default OG image |
| pages | `content/pages` | json | singleton: home hero, featured collection |

Field-for-field Tina definitions: **`tina/schema.reference.ts`**. The Zod source of truth is
`src/lib/schemas/content.ts`; `npm test` validates every content file against it.

## Wiring steps (later phase)

```bash
npm i tinacms @tinacms/cli
```

```ts
// tina/config.ts
import { defineConfig } from 'tinacms';
import { collections } from './schema.reference';
export default defineConfig({
  branch: process.env.GITHUB_BRANCH ?? 'main',
  clientId: process.env.TINA_CLIENT_ID, token: process.env.TINA_TOKEN,
  build: { outputFolder: 'admin', publicFolder: 'public' },
  media: { tina: { publicFolder: '', mediaRoot: 'src/assets' } },
  schema: { collections: collections as any },
});
```

Then run `tinacms dev -c "astro dev"`. Price/stock edits flow through `scripts/build-data.mjs`
into `pricing.fallback.json` on the next build.
