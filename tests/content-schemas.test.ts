// Validates every content file against the same Zod schemas Astro uses (TinaCMS-ready shapes).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import * as s from '../src/lib/schemas/content.ts';

const root = new URL('../content/', import.meta.url);
const files = (dir: string) => readdirSync(new URL(`${dir}/`, root)).map((f) => new URL(`${dir}/${f}`, root));
const readJson = (u: URL) => JSON.parse(readFileSync(u, 'utf8'));

const jsonCollections: [string, { parse: (v: unknown) => unknown }][] = [
  ['collections', s.collectionSchema],
  ['regions', s.regionSchema],
  ['testimonials', s.testimonialSchema],
  ['reviews', s.reviewSummarySchema],
  ['bundles', s.bundleSchema],
  ['promotions', s.promotionSchema],
  ['forms', s.formSchema],
  ['settings', s.siteSettingsSchema],
  ['pages', s.homePageSchema],
];

for (const [dir, schema] of jsonCollections) {
  test(`content/${dir}/*.json matches schema`, () => {
    for (const f of files(dir)) assert.doesNotThrow(() => schema.parse(readJson(f)), f.pathname);
  });
}

test('content/products/*.md frontmatter matches schema; references normalise to ids', () => {
  for (const f of files('products')) {
    const raw = readFileSync(f, 'utf8');
    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    assert.ok(fm, `frontmatter in ${f.pathname}`);
    const product = s.productSchema.parse(parseYaml(fm[1]));
    assert.ok(product.collections.every((c) => !c.includes('/')), 'Tina reference paths are normalised');
  }
});

test('exactly one default region, and it is GBP', () => {
  const regions = files('regions').map((f) => s.regionSchema.parse(readJson(f)));
  const defaults = regions.filter((r) => r.isDefault);
  assert.equal(defaults.length, 1);
  assert.equal(defaults[0].currency, 'GBP');
});
