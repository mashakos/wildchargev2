// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import { cacheCloudflare } from '@astrojs/cloudflare/cache';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// Canonical/OG URLs are derived from `site` at build time. Never hardcode the domain:
// set SITE_URL in the environment (Cloudflare build env / .env). Falls back to localhost.
const site = process.env.SITE_URL ?? 'http://localhost:4321';

export default defineConfig({
  site,
  // Static-first: every page is prerendered. Only /api/pricing opts into on-demand rendering.
  output: 'static',
  trailingSlash: 'never',
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  build: { format: 'directory' },

  // Target: Cloudflare Workers (static assets + one Worker route). Config lives in cloudflare.config.ts.
  adapter: cloudflare({ imageService: 'compile' }),

  // Route caching (Astro 7): the Cloudflare provider sets Cloudflare-CDN-Cache-Control + Cache-Tag.
  cache: { provider: cacheCloudflare() },
  routeRules: {
    // 60-second edge cache in front of the live price/stock endpoint.
    '/api/pricing': { maxAge: 60, swr: 30, tags: ['pricing'] },
  },

  integrations: [
    preact(),
    sitemap({
      filter: (page) => !page.includes('/api/') && !page.includes('/data/'),
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
    ssr: { optimizeDeps: { include: ['preact/devtools'] } },
  },
});
