#!/usr/bin/env node
// Runs before `astro dev` / `astro build`. Derives runtime JSON from the editable content files:
//   src/data/generated/pricing.fallback.json  build-time prices + stock (fallback for /api/pricing)
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';

const root = resolve(import.meta.dirname, '..');
const productsDir = join(root, 'content/products');
const outDir = join(root, 'src/data/generated');
mkdirSync(outDir, { recursive: true });

function readProduct(file) {
  const raw = readFileSync(join(productsDir, file), 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`No frontmatter in ${file}`);
  return { data: parseYaml(m[1]), body: m[2] };
}

const products = readdirSync(productsDir)
  .filter((f) => f.endsWith('.md'))
  .map(readProduct)
  .filter((p) => p.data.status !== 'archived');

const items = {};
for (const { data: p } of products) {
  for (const v of p.variants) {
    items[v.id] = {
      productHandle: p.handle,
      price: v.price,
      compareAtPrice: v.compareAtPrice ?? null,
      available: Boolean(v.available),
      inventoryQuantity: v.inventoryQuantity ?? 0,
    };
  }
}

writeFileSync(
  join(outDir, 'pricing.fallback.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), currency: 'GBP', source: 'build-time-fallback', items }, null, 2) + '\n',
);
console.log(`build-data: ${Object.keys(items).length} variants priced`);
