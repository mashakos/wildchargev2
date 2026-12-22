// Page templates (the mirror's section lists) and the site chrome: schema + structural invariants.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as s from '../src/lib/schemas/content.ts';

const root = new URL('../', import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const templates = readdirSync(new URL('content/templates/', root)).filter((f) => f.endsWith('.json'));

test('content/templates/*.json match the template schema', () => {
  assert.ok(templates.length >= 19, 'expected the home, collection, product and page templates');
  for (const f of templates) assert.doesNotThrow(() => s.templateSchema.parse(read(`content/templates/${f}`)), f);
});

test('every template section has a component in src/components/sections/<_template>/', () => {
  const missing: string[] = [];
  for (const f of templates) {
    for (const sec of read(`content/templates/${f}`).sections as { _template: string }[]) {
      if (!existsSync(new URL(`src/components/sections/${sec._template}/index.astro`, root))) missing.push(`${f}: ${sec._template}`);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});

test('the home template keeps the mirror section order', () => {
  const order = (read('content/templates/index.json').sections as { _template: string }[]).map((x) => x._template);
  const expected = ['hero', 'shop-simple', 'product-cards', 'scroll-highlights', 'particle-cloud', 'image-text', 'field-tested', 'bundle-promo', 'fuel-guides', 'run-with-sap'];
  assert.deepEqual(order, expected); // sap_nav / cart drawer / sap_footer are chrome (BaseLayout)
});

test('content/chrome/chrome.json matches the chrome schema', () => {
  assert.doesNotThrow(() => s.chromeSchema.parse(read('content/chrome/chrome.json')));
});

test('no template stores remote (CDN) media URLs or tracking hosts', () => {
  const bad = /cdn\.shopify|myshopify|sapgoodenergy\.com\/cdn|fastbundle|junip\.co\/|klaviyo\.com/i;
  for (const f of templates) assert.doesNotMatch(readFileSync(new URL(`content/templates/${f}`, root), 'utf8'), bad, f);
});

test('search has been removed', () => {
  for (const p of ['src/lib/search', 'scripts/typesense', 'typesense', 'src/components/islands/SearchModal.tsx']) {
    assert.equal(existsSync(new URL(p, root)), false, `${p} should not exist`);
  }
  const pkg = read('package.json');
  for (const dep of ['typesense', 'typesense-instantsearch-adapter', 'instantsearch.js']) assert.equal(pkg.dependencies[dep], undefined, dep);
});
