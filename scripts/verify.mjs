#!/usr/bin/env node
// Proof-of-implementation: (1) every planned directory/file exists, (2) each requirement of the 1:1 port brief is
// mapped to its implementing files AND checked with an automated assertion against source and built output.
// Run after `npm run build`. Exits 1 if anything fails.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const ASSETS = '.cloudflare/output/v1/workers/default/assets';
const p = (f) => join(root, f);
const read = (f) => (existsSync(p(f)) ? readFileSync(p(f), 'utf8') : '');
const json = (f) => JSON.parse(read(f) || 'null');
const walk = (dir, out = []) => {
  if (!existsSync(p(dir))) return out;
  for (const n of readdirSync(p(dir))) {
    const f = `${dir}/${n}`;
    statSync(p(f)).isDirectory() ? walk(f, out) : out.push(f);
  }
  return out;
};
const srcFiles = ['src', 'scripts', 'content', 'tina', 'tests', 'docs'].flatMap((d) => walk(d)).filter((f) => !/\.(webp|jpe?g|png|svg|webm|woff2)$/.test(f));
const grepCount = (re, files = srcFiles) => files.reduce((n, f) => n + (read(f).match(re)?.length ?? 0), 0);
const codeFiles = walk('src').filter((f) => /\.(astro|ts|tsx)$/.test(f));
const html = walk(ASSETS).filter((f) => f.endsWith('.html'));
const builtCss = walk(ASSETS).filter((f) => f.endsWith('.css')).map(read).join('\n');
const builtText = walk(ASSETS).filter((f) => /\.(html|js|css|json|xml|txt)$/.test(f)).map(read).join('\n');
const sectionDirs = readdirSync(p('src/components/sections'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

// ------------------------------------------------------------------ 1. structure
const REQUIRED = [
  'package.json', 'astro.config.mjs', 'cloudflare.config.ts', 'tsconfig.json', '.env.example', 'README.md',
  // CSS architecture
  'src/styles/app.css', 'src/styles/tokens.css', 'src/styles/fonts.css', 'src/styles/base.css', 'src/styles/sections.css',
  'src/styles/islands.css', 'src/styles/pages.css', 'src/styles/local.css', 'scripts/port/css.mjs',
  // layout + chrome
  'src/layouts/BaseLayout.astro', 'src/components/chrome/RestockBar.astro', 'src/components/chrome/SapNav.astro',
  'src/components/chrome/SapFooter.astro', 'src/components/islands/CartDrawer.tsx', 'src/components/islands/NavCartButton.tsx',
  'src/components/islands/RegionSelector.tsx', 'src/components/islands/HeroCarousel.tsx', 'src/components/islands/ParticleCloud.tsx',
  'src/components/islands/ProductForm.tsx', 'src/components/port/Wordmark.astro', 'src/components/port/PImg.astro', 'src/components/port/PVideo.astro',
  'src/components/sections/SectionRenderer.astro',
  // pages
  'src/pages/index.astro', 'src/pages/collections/[handle].astro', 'src/pages/products/[handle].astro', 'src/pages/pages/[slug].astro',
  'src/pages/blogs/blog.astro', 'src/pages/blogs/blog/[slug].astro', 'src/pages/policies/privacy-policy.astro',
  'src/pages/api/pricing.ts', 'src/pages/robots.txt.ts', 'src/pages/404.astro',
  // content + data
  'content/templates/index.json', 'content/chrome/chrome.json', 'content/products', 'content/regions', 'content/reviews', 'content/bundles', 'content/promotions',
  'content/forms/restock.json', 'content/blog', 'content/policies/privacy-policy.md',
  'src/content.config.ts', 'src/lib/schemas/content.ts', 'tina/schema.reference.ts',
  'src/data/generated/pricing.fallback.json', 'src/data/generated/media-manifest.json', 'src/data/extracted/catalog.flat.json',
  // state, commerce, media, seo
  'src/stores/cart.ts', 'src/stores/region.ts', 'src/stores/waitlist.ts', 'src/stores/pricing.ts', 'src/lib/cart/engine.ts',
  'src/lib/commerce/local.ts', 'src/lib/commerce/shopify/client.ts', 'src/lib/media/images.ts', 'src/lib/media/videos.ts', 'src/lib/seo/jsonld.ts', 'src/components/seo/Seo.astro',
  // scripts + docs + tests
  'scripts/extract/run.mjs', 'scripts/build-data.mjs', 'scripts/media/check.mjs', 'tests/cart-engine.test.ts', 'tests/content-schemas.test.ts', 'tests/templates.test.ts',
  'docs/ARCHITECTURE.md', 'docs/MEDIA_CONVERSION.md', 'docs/MEDIA_MISSING.md', 'docs/TINACMS.md', 'docs/REMOVED_INTEGRATIONS.md',
];
const missing = REQUIRED.filter((f) => !existsSync(p(f)));
console.log(`\n=== 1. Planned directories & files: ${REQUIRED.length - missing.length}/${REQUIRED.length} present ===`);
missing.forEach((f) => console.log(`  ✘ MISSING ${f}`));

// ------------------------------------------------------------------ 2. requirements
const pkg = json('package.json');
const cssText = ['tokens', 'fonts', 'base', 'sections', 'islands', 'pages', 'local'].map((n) => read(`src/styles/${n}.css`)).join('\n');
const templates = walk('content/templates').filter((f) => f.endsWith('.json')).map((f) => json(f));
const homeOrder = (json('content/templates/index.json')?.sections ?? []).map((s) => s._template);
const thirdParty = /https?:\/\/(?:[a-z0-9-]+\.)?(?:shopify\.com|myshopify\.com|shopifycdn\.com|fastbundle\.co|junip\.co|klaviyo\.com|googletagmanager\.com|google-analytics\.com|facebook\.net|doubleclick\.net|vimeo\.com|hcaptcha\.com)/i;
const hasExternalScript = html.some((f) => /<script[^>]+src="(?!\/_astro\/)[^"]+"/.test(read(f)));
const jsText = (files) => files.map(read).join('\n');

const checks = [
  ['1.1 1:1 structure: mirror section list per template, in mirror order (home = 10 sections + chrome)',
    () => homeOrder.join() === 'hero,shop-simple,product-cards,scroll-highlights,particle-cloud,image-text,field-tested,bundle-promo,fuel-guides,run-with-sap' && templates.length >= 20,
    ['content/templates/*.json', 'src/components/sections/SectionRenderer.astro', 'src/pages/*.astro']],
  ['1.2 Every template section has a real Astro component (no raw-HTML fallback)',
    () => templates.every((t) => t.sections.every((s) => sectionDirs.includes(s._template))) && !existsSync(p('src/components/port/RawHtml.astro')),
    ['src/components/sections/<_template>/index.astro']],
  ['1.3 Chrome in mirror order: skip link → cart drawer → restock bar → sap_nav → main → sap_footer',
    () => { const b = read('src/layouts/BaseLayout.astro'); return ['skip-to-content-link', 'sap-cart-drawer-section', '<RestockBar', '<SapNav', 'MainContent', '<SapFooter'].every((s) => b.includes(s)) && b.indexOf('<RestockBar') < b.indexOf('<SapNav') && b.indexOf('<SapNav') < b.indexOf('<main id="MainContent" class'); },
    ['src/layouts/BaseLayout.astro', 'src/components/chrome/*']],
  ['1.4 Sticky add-to-cart bar, oversized wordmark and reviews overlay ported',
    () => html.some((f) => f.includes('/products/') && /mobile-sticky-atc/.test(read(f))) && existsSync(p('src/components/sections/wordmark-hero/index.astro')) && html.some((f) => /reviews-modal/.test(read(f))),
    ['src/components/islands/StickyAtc.tsx', 'src/components/port/Wordmark.astro', 'src/components/sections/field-tested/index.astro']],
  ['2.1 One Tailwind v4 entrypoint (src/styles/app.css); no tailwind.config / @tailwind directives',
    () => /@import "tailwindcss/.test(read('src/styles/app.css')) && !existsSync(p('tailwind.config.js')) && !existsSync(p('tailwind.config.ts')) && !/@tailwind /.test(cssText) && grepCount(/styles\/(?:global|site)\.css/g, codeFiles) === 0,
    ['src/styles/app.css', 'scripts/port/css.mjs']],
  ['2.2 Original BEM/section class names and :root tokens kept (sap-nav, shop-simple, reviews-modal…, --color-*, --layer-*)',
    () => ['.sap-nav', '.sap-footer__link', '.shop-simple', '.bundle-promo', '.reviews-modal', '.collection-page'].every((s) => cssText.includes(s)) && /--color-background/.test(read('src/styles/tokens.css')) && /--layer-/.test(cssText),
    ['src/styles/tokens.css', 'src/styles/sections.css', 'src/styles/base.css']],
  ['2.3 Fonts: the mirror\'s own GT Pressura LC Standard (500) and Helvetica Neue LT Std (800), self-hosted; no Schibsted/CDN',
    () => { const f = read('src/styles/fonts.css'); return /'GT Pressura LC Standard'[^}]*font-weight: 500[^}]*GT-Pressura-LC-Standard-Medium\.woff2/.test(f) && /'Helvetica Neue LT Std'[^}]*font-weight: 800[^}]*Helvetica_Neue_LT_Std_85_Heavy\.woff2/.test(f) && existsSync(p('src/assets/fonts/GT-Pressura-LC-Standard-Medium.woff2')) && existsSync(p('src/assets/fonts/Helvetica_Neue_LT_Std_85_Heavy.woff2')) && /Inter/.test(f) && /GTStandard-M/.test(f) && !/schibsted/i.test(f + read('package.json')) && !/shopify/i.test(f); },
    ['src/styles/fonts.css', 'src/assets/fonts/*.woff2']],
  ['2.4 Keyframes ported; third-party app / search CSS stripped',
    () => /@keyframes marquee/.test(builtCss) && !/fast-bundle|freegifts|data-skio|predictive-search/i.test(cssText),
    ['scripts/port/css.mjs', 'src/styles/*.css']],
  ['3.1 Animations use `motion` (no jQuery; no mirror inline scripts or window globals)',
    () => grepCount(/from 'motion'/g, codeFiles) >= 4 && grepCount(/jquery/gi, codeFiles) === 0 && !/window\.(SapCart|Shopify)\b/.test(jsText(codeFiles)),
    ['src/components/chrome/SapNav.astro', 'sections/scroll-highlights', 'sections/magic-of-maple', 'islands/ParticleCloud.tsx']],
  ['3.2 Particle cloud built with Framer Motion (`motion`)',
    () => /from 'motion'/.test(read('src/components/islands/ParticleCloud.tsx')) && Boolean(pkg.dependencies.motion),
    ['src/components/islands/ParticleCloud.tsx']],
  ['3.3 Static sections zero-JS; interactive pieces are Preact islands / scoped vanilla scripts',
    () => Boolean(pkg.dependencies.preact) && readdirSync(p('src/components/islands')).filter((f) => f.endsWith('.tsx')).length >= 8 && !/client:/.test(read('src/components/sections/product-cards/index.astro')) && !/client:/.test(read('src/components/sections/bundle-promo/index.astro')),
    ['src/components/islands/*.tsx', 'src/components/sections/*']],
  ['3.4 Junip reviews rendered statically from extracted data (no Junip script)',
    () => existsSync(p('content/reviews/sap-drink-mix.json')) && !html.some((f) => /<script[^>]+junip/i.test(read(f))),
    ['content/reviews/*.json', 'sections/field-tested', 'sections/shop-product']],
  ['3.5 Mailing list + contact UI static only; restock waitlist local only (no submission)',
    () => !/fetch\(|XMLHttpRequest|sendBeacon/.test(jsText(['src/components/sections/run-with-sap/index.astro', 'src/components/islands/RestockForm.tsx', 'src/components/islands/RestockSignup.tsx', 'src/stores/waitlist.ts'])) && /TODO\(klaviyo\)/.test(read('src/stores/waitlist.ts')),
    ['sections/run-with-sap', 'islands/RestockSignup.tsx', 'src/stores/waitlist.ts']],
  ['3.6 Region/currency selector defaults to GBP (nanostores); Shopify localization commented out',
    () => /'GB'/.test(read('src/stores/region.ts')) && /TODO\(shopify\)/.test(read('src/stores/region.ts')) && /nanostores/.test(read('src/stores/region.ts')),
    ['src/components/islands/RegionSelector.tsx', 'src/stores/region.ts', 'content/regions/*.json']],
  ['3.7 Cart: nanostores engine (limits, bundles, gifts, subscriptions) driving the mirror drawer',
    () => /computeCart/.test(read('src/stores/cart.ts')) && /data-island="cart-drawer"/.test(read('src/components/islands/CartDrawer.tsx')),
    ['src/lib/cart/engine.ts', 'src/stores/cart.ts', 'src/components/islands/CartDrawer.tsx']],
  ['4.1 Shopify / external APIs commented out with TODO markers; dummy placeholders; no live tokens',
    () => grepCount(/TODO\(shopify\)/g) >= 5 && /__REPLACE_ME__/.test(read('.env.example')) && !/shpat_/.test(jsText(codeFiles)) && grepCount(/x-shopify-storefront-access-token/gi, codeFiles.filter((f) => !f.includes('/commerce/shopify/'))) === 0,
    ['src/lib/commerce/shopify/*', '.env.example']],
  ['4.2 No tracking pixels / third-party scripts / third-party service hosts in built output',
    () => !hasExternalScript && !thirdParty.test(walk(ASSETS).filter((f) => /\.(html|js|css|json|xml|txt)$/.test(f) && !f.includes('/policies/')).map(read).join('\n').replace(/<a [^>]*>/g, '').replace(/https:\/\/(?:player\.)?vimeo\.com\/(?:video\/)?(?:\d+|\$\{[^}]*\})[^"'\s<\\`]*/g, '') /* allow-listed on request: Vimeo video embeds (Why SAP hero, home video, blog hero) */), // legal copy + outbound text links are not integrations
    ['docs/REMOVED_INTEGRATIONS.md', 'src/layouts/BaseLayout.astro']],
  ['5.1 Search completely removed (UI, lib, indexer, docker, deps, JSON-LD)',
    () => !existsSync(p('src/lib/search')) && !existsSync(p('typesense')) && !existsSync(p('scripts/typesense')) && !/typesense|instantsearch/i.test(read('package.json')) && !/SearchAction/.test(builtText) && !html.some((f) => /search-modal|predictive-search/.test(read(f))),
    ['package.json', 'src/lib/seo/jsonld.ts']],
  ['6.1 Local media: src/assets/images|videos (.webp/.webm), CDN logic commented, placeholder for missing files',
    () => /TODO\(cdn\)/.test(read('src/lib/media/images.ts')) && existsSync(p('src/assets/placeholders/missing-image.svg')) && !/\.(avif|jxl|heic|m3u8)["')]/.test(jsText(walk('content').filter((f) => /\.(json|md)$/.test(f)))),
    ['src/lib/media/{images,videos}.ts', 'src/components/port/PImg.astro', 'docs/MEDIA_MISSING.md']],
  ['7.1 SEO: absolute canonical/OG/Twitter from Astro `site` (no hardcoded domain)',
    () => { const h = read(`${ASSETS}/products/sap-drink-mix.html`); return /<link rel="canonical" href="https:\/\/staging\.example\.com\/products\/sap-drink-mix"/.test(h) && /property="og:image" content="https:\/\//.test(h) && /name="twitter:card"/.test(h) && !/sapgoodenergy\.com/.test(h); },
    ['src/components/seo/Seo.astro', 'astro.config.mjs']],
  ['7.2 Product JSON-LD (title, description body, fallback pricing) + BreadcrumbList',
    () => { const h = read(`${ASSETS}/products/sap-drink-mix.html`); return /"@type":"Product"/.test(h) && /"offers"/.test(h) && /BreadcrumbList/.test(h); },
    ['src/lib/seo/jsonld.ts', 'src/pages/products/[handle].astro']],
  ['8.1 Cloudflare Workers target (not Pages) + build-time fallback prices/stock JSON',
    () => /defineConfig/.test(read('cloudflare.config.ts')) && existsSync(p(`${ASSETS}/../worker.config.json`)) && Object.keys(json('src/data/generated/pricing.fallback.json')?.items ?? {}).length > 40,
    ['cloudflare.config.ts', 'scripts/build-data.mjs', 'src/data/generated/pricing.fallback.json']],
  ['8.2 Worker pricing endpoint with 60 s edge cache; live fetch commented out',
    () => /maxAge: 60/.test(read('src/pages/api/pricing.ts')) && /TODO\(live-pricing\)/.test(read('src/pages/api/pricing.ts')) && /maxAge: 60/.test(read('astro.config.mjs')),
    ['src/pages/api/pricing.ts', 'astro.config.mjs']],
  ['9.1 Formal Tina-compatible schemas/collections (products, templates, chrome, blog, policies…)',
    () => /templateSchema/.test(read('src/content.config.ts')) && /chromeSchema/.test(read('src/content.config.ts')) && existsSync(p('tina/schema.reference.ts')),
    ['src/lib/schemas/content.ts', 'src/content.config.ts', 'tina/schema.reference.ts']],
  ['9.2 Pages ported: home, 2 collections, 11 products, why-wildcharge, magic-of-maple, faq, restock, opt-out, privacy, blog index + 15 articles',
    () => ['index.html', 'collections/fuel.html', 'collections/merch.html', 'pages/why-wildcharge.html', 'pages/magic-of-maple.html', 'pages/faq.html', 'pages/restock.html', 'pages/data-sharing-opt-out.html', 'policies/privacy-policy.html', 'blogs/blog.html'].every((f) => existsSync(p(`${ASSETS}/${f}`))) && html.filter((f) => f.includes('/products/')).length === 11 && html.filter((f) => f.includes('/blogs/blog/')).length === 15,
    ['src/pages/**', 'content/templates/*.json', 'content/blog/*.md']],
];

console.log('\n=== 2. Requirement → implementation checklist ===');
let failedChecks = 0;
for (const [name, fn, files] of checks) {
  let ok = false;
  try { ok = Boolean(fn()); } catch (e) { console.log(`    (check threw: ${e.message})`); }
  if (!ok) failedChecks++;
  console.log(`${ok ? '✔' : '✘'} ${name}\n    → ${files.join(', ')}`);
}

const markers = ['shopify', 'live-pricing', 'cdn', 'klaviyo', 'junip', 'fastbundle', 'consent'].map((m) => `${m}:${grepCount(new RegExp(`TODO\\(${m}\\)`, 'g'))}`).join('  ');
console.log(`\nTODO markers: ${markers}`);
console.log(`Built pages: ${html.length} (products: ${html.filter((f) => f.includes('/products/')).length}, blog: ${html.filter((f) => f.includes('/blogs/blog/')).length}); site origin checked: https://staging.example.com`);
const fail = missing.length + failedChecks;
console.log(`\nRESULT: ${missing.length ? `${missing.length} files missing, ` : 'structure OK, '}requirements ${checks.length - failedChecks}/${checks.length} passed`);
process.exit(fail ? 1 : 0);
