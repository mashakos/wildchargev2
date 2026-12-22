// Drops selectors in src/styles/* whose class names appear nowhere in src/ or content/.
// Run by css.mjs; can also be run alone: node scripts/port/purge.mjs
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import parser from 'postcss-selector-parser';

const root = path.resolve(import.meta.dirname, '../..');
const styles = path.join(root, 'src/styles');

// Add classes here that only exist at runtime (built from strings, or injected by a library or API).
const SAFELIST = [/^color-/, /^shopify-section/, /^mobile-sticky-atc--mode-/];

const used = new Set();
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (p === styles) continue;
    if (e.isDirectory()) walk(p);
    else if (/\.(astro|[cm]?[jt]sx?|json|mdx?|html)$/.test(e.name)) {
      const text = fs.readFileSync(p, 'utf8');
      // whole class tokens (incl. Tailwind's `md:w-[1px]`), plus bare words to stay on the safe side
      for (const t of text.split(/[\s"'`<>=\\{};]+/)) used.add(t);
      for (const t of text.match(/[\w-]+/g) ?? []) used.add(t);
    }
  }
})(path.join(root, 'src'));
if (!fs.existsSync(path.join(root, 'content'))) throw new Error('content/ is missing: not purging');
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else {
      const text = fs.readFileSync(p, 'utf8');
      for (const t of text.split(/[\s"'`<>=\\{};]+/)) used.add(t);
      for (const t of text.match(/[\w-]+/g) ?? []) used.add(t);
    }
  }
})(path.join(root, 'content'));

// A selector is dead if a class it *requires* is unused. Classes inside :not(), :is() etc. are ignored.
const isLive = (selector) =>
  selector.nodes.every((n) => n.type !== 'class' || used.has(n.value) || SAFELIST.some((re) => re.test(n.value)));

for (const name of ['base', 'sections', 'islands', 'pages']) {
  const file = path.join(styles, `${name}.css`);
  const before = fs.readFileSync(file, 'utf8');
  const ast = postcss.parse(before);
  ast.walkRules((rule) => {
    if (/keyframes$/.test(rule.parent?.name ?? '')) return;
    if (rule.parent?.type === 'rule') return; // leave nested rules to their parent
    const live = parser().astSync(rule.selector).nodes.filter(isLive).map((s) => s.toString());
    if (!live.length) rule.remove();
    else if (live.length < rule.selectors.length) rule.selector = live.join(',');
  });
  // remove wrappers emptied above, innermost first
  const wrappers = [];
  ast.walkAtRules((a) => { if (['media', 'supports', 'container'].includes(a.name)) wrappers.push(a); });
  for (const a of wrappers.reverse()) if (a.nodes && !a.nodes.length) a.remove();
  const after = ast.toString();
  fs.writeFileSync(file, after);
  console.log(`purge ${name}.css: ${before.length} -> ${after.length}`);
}
