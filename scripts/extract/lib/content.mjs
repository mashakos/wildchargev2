// Extracts catalog + supporting content from the crawled HTML into plain data.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';
import TurndownService from 'turndown';
import { jsonAt, decodeEntities, basenameFromUrl, egpToGbpPence, walk } from './util.mjs';

const turndown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-' });
turndown.remove(['meta', 'script', 'style']);

const MERCH = new Set(['cycling-bottles', 'mens-aw26-race-kit-vest-socks', 'womens-aw26-race-kit-vest-socks']);

function findProductJson(html, handle) {
  let best;
  const re = /\{"id":\d+,"title":/g;
  let m;
  while ((m = re.exec(html))) {
    const obj = jsonAt(html, m.index);
    if (obj && obj.handle === handle && Array.isArray(obj.variants)) {
      if (!best || JSON.stringify(obj).length > JSON.stringify(best).length) best = obj;
    }
  }
  return best;
}

function jsonLdBlocks(root) {
  return root
    .querySelectorAll('script[type="application/ld+json"]')
    .map((s) => {
      try {
        return JSON.parse(s.textContent);
      } catch {
        return undefined;
      }
    })
    .filter(Boolean);
}

const meta = (root, sel) => root.querySelector(sel)?.getAttribute('content')?.trim() || undefined;

function shopCurrencyRate(html) {
  const m = html.match(/Shopify\.currency = \{"active":"(\w+)","rate":"([\d.]+)"/);
  return { active: m?.[1] ?? 'GBP', rate: m ? Number(m[2]) : 1 };
}

function cleanDescription(htmlDesc) {
  if (!htmlDesc) return '';
  const md = turndown.turndown(htmlDesc);
  return md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function extractProducts({ crawlRoot, imageIndex }) {
  const dir = join(crawlRoot, 'sapgoodenergy.com', 'products');
  const files = walk(dir).filter((f) => f.endsWith('.html'));
  const products = [];
  const missingImages = [];

  for (const file of files) {
    const handle = file.replace(/\\/g, '/').split('/').pop().replace(/\.html$/, '');
    const html = readFileSync(file, 'utf8');
    const root = parse(html);
    const p = findProductJson(html, handle);
    if (!p) continue;
    const { active, rate } = shopCurrencyRate(html);
    const toGbp = (v) => (active === 'GBP' ? v : egpToGbpPence(v, rate));

    const ld = jsonLdBlocks(root).flat();
    const ldProduct = ld.find((b) => b['@type'] === 'Product');
    const rating = ldProduct?.aggregateRating;

    const mapImage = (url) => {
      const name = basenameFromUrl(url);
      if (!name) return undefined;
      const target = imageIndex.get(name);
      if (target) return '/' + target;
      // Referenced by the product but never downloaded by the crawler.
      const slug = name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
      const missing = `src/assets/images/products/${handle}/${slug}.webp`;
      missingImages.push({ product: handle, originalUrl: String(url).split('?')[0], target: missing });
      return '/' + missing;
    };

    const media = (p.media ?? []).map((m) => {
      if (m.media_type === 'image') {
        return { type: 'image', src: mapImage(m.src), alt: m.alt ?? p.title, width: m.width, height: m.height };
      }
      const id = (m.sources ?? []).map((s) => s.url).join(' ').match(/([0-9a-f]{32})/)?.[1];
      // Known videos get their poster from the media manifest (posters/<video>.webp); only map otherwise.
      const poster = !id && m.preview_image?.src ? mapImage(m.preview_image.src) : undefined;
      return { type: 'video', videoId: id ?? null, poster, alt: m.alt ?? p.title };
    });

    const optionNames = (p.options ?? []).map((o) => (typeof o === 'string' ? o : o.name));
    const plans = (p.selling_plan_groups ?? []).flatMap((g) =>
      (g.selling_plans ?? []).map((sp) => {
        const adj = sp.price_adjustments?.[0];
        return {
          id: String(sp.id),
          name: sp.name,
          group: g.name,
          description: sp.description ?? '',
          discountPercent: adj?.value_type === 'percentage' ? adj.value : 0,
        };
      }),
    );

    const variants = p.variants.map((v) => {
      const options = [];
      optionNames.forEach((name, i) => {
        const val = v[`option${i + 1}`];
        if (val != null) options.push({ name, value: val });
      });
      return {
        id: String(v.id),
        title: v.title,
        sku: v.sku || null,
        options,
        price: toGbp(v.price),
        compareAtPrice: v.compare_at_price ? toGbp(v.compare_at_price) : null,
        available: Boolean(v.available),
        // DUMMY: the crawl only exposes an availability boolean, not quantities.
        inventoryQuantity: v.available ? 24 : 0,
        weightGrams: v.weight ?? null,
        image: v.featured_image?.src ? mapImage(v.featured_image.src) : null,
        shopifyVariantId: String(v.id),
      };
    });

    const isMerch = MERCH.has(handle) || p.type === 'Merch';
    const isBundle = /bundle|case|b3g1/.test(handle);
    products.push({
      handle,
      title: p.title,
      seoTitle: root.querySelector('title')?.textContent?.trim().replace(/\s+/g, ' ') || p.title,
      seoDescription: meta(root, 'meta[name="description"]') ?? '',
      productType: isMerch ? 'merch' : isBundle ? 'bundle' : 'fuel',
      vendor: p.vendor ?? 'SAPGOODENERGY',
      collections: [isMerch ? 'merch' : 'fuel'],
      tags: p.tags ?? [],
      options: optionNames
        .map((name, i) => ({ name, values: [...new Set(p.variants.map((v) => v[`option${i + 1}`]).filter(Boolean))] }))
        .filter((o) => !(o.name === 'Title' && o.values.length === 1 && o.values[0] === 'Default Title')),
      variants,
      subscription: { enabled: plans.length > 0, plans },
      media,
      rating: rating
        ? { value: Number(rating.ratingValue), count: Number(rating.ratingCount ?? rating.reviewCount ?? 0) }
        : null,
      descriptionMarkdown: cleanDescription(p.description),
      shopifyProductId: String(p.id),
      sourceCurrency: active,
      sourceFxRate: rate,
    });
  }
  return { products: products.sort((a, b) => a.handle.localeCompare(b.handle)), missingImages };
}

export function extractRegions({ crawlRoot }) {
  const html = readFileSync(join(crawlRoot, 'sapgoodenergy.com', 'index.html'), 'utf8');
  const root = parse(html);
  const seen = new Map();
  for (const li of root.querySelectorAll('li.localization-form__list-item[data-value]')) {
    const code = li.getAttribute('data-value');
    if (!code || seen.has(code)) continue;
    const name = li.querySelector('.country')?.textContent.trim() ?? code;
    const cur = li.querySelector('.localization-form__currency')?.textContent.trim() ?? 'GBP £';
    const [currency, ...sym] = cur.split(/\s+/);
    seen.set(code, { code, name: decodeEntities(name), currency, symbol: sym.join(' ') || currency });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function extractTestimonials({ crawlRoot, imageIndex }) {
  const html = decodeEntities(readFileSync(join(crawlRoot, 'sapgoodenergy.com', 'index.html'), 'utf8'));
  const re = /\{"type":"image","image":"((?:[^"\\]|\\.)*)","quote":"((?:[^"\\]|\\.)*)","attribution":"((?:[^"\\]|\\.)*)","alt":"((?:[^"\\]|\\.)*)"\}/g;
  const out = [];
  let m;
  const seen = new Set();
  while ((m = re.exec(html))) {
    const [image, quote, attribution] = [m[1], m[2], m[3]].map((s) => JSON.parse(`"${s}"`));
    const [name, handle, role] = attribution.split('\n').map((s) => s.trim());
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const target = imageIndex.get(basenameFromUrl(image));
    out.push({
      name,
      handle: handle?.startsWith('@') ? handle : null,
      role: role ?? (handle?.startsWith('@') ? null : handle) ?? null,
      quote: quote.replace(/^[“”"\s]+|[“”"\s]+$/g, ''),
      image: target ? '/' + target : null,
    });
  }
  return out;
}
