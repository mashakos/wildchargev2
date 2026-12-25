// Cloudflare Workers configuration (replaces wrangler.toml/jsonc for @astrojs/cloudflare >= 15).
// The Worker entrypoint, the ASSETS binding and the Worker cache layer are injected by the
// Astro adapter (see astro.config.mjs: `cache.provider = cacheCloudflare()`).
import { bindings, defineConfig } from '@cloudflare/config';

export default defineConfig({
  worker: {
    name: 'wildchargev2',
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    // Basic auth for the whole site: src/worker.ts runs before any static file is served.
    entrypoint: './src/worker.ts',
    assets: { runWorkerFirst: true },
    // the Worker cache sits in front of the code and could answer without a password
    cache: { enabled: false },
    env: { BASIC_AUTH_USER: bindings.secret(), BASIC_AUTH_PASS: bindings.secret() },
    // TODO(shopify): when reconnecting a store, add SHOPIFY_STOREFRONT_PRIVATE_TOKEN: bindings.secret() to env.
  },
});
