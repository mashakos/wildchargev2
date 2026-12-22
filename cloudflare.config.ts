// Cloudflare Workers configuration (replaces wrangler.toml/jsonc for @astrojs/cloudflare >= 15).
// The Worker entrypoint, the ASSETS binding and the Worker cache layer are injected by the
// Astro adapter (see astro.config.mjs: `cache.provider = cacheCloudflare()`).
import { defineConfig } from '@cloudflare/config';

export default defineConfig({
  worker: {
    name: 'wildchargev2',
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    // TODO(shopify): when reconnecting a store, add the Storefront token as a secret binding, e.g.
    // env: { SHOPIFY_STOREFRONT_PRIVATE_TOKEN: { type: 'secret' } },
  },
});
