// Builds the media manifest: every image/video in the crawl -> its new local path.
// Policy (from the migration brief):
//   * images: .png/.heic/.avif/.jxl references are renamed to .webp. Files whose bytes are
//     *already* WebP (Shopify content negotiation) are copied as-is ("staged"); everything
//     else must be converted manually by the user (no automated conversion pipeline).
//   * videos: .mp4/.m3u8 references are renamed to .webm. Nothing is converted here.
import { readFileSync, copyFileSync, mkdirSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { walk, toPosix, realFormat, slugifyFileBase, stripUuid, rel } from './util.mjs';

const IMAGE_EXT = /\.(jpe?g|png|webp|avif|heic|jxl|gif)$/i;

/**
 * Hand-curated names for every video referenced by the crawled pages (29 total).
 * Order inside a group follows the order of appearance on the page.
 */
export const VIDEO_TABLE = [
  ['1afcb33077254f8c96f5ca4c247ce443', 'home/hero', 'Home hero background loop'],
  ['40d12b50a1d9432eb8f1befa81405818', 'home/shop-simple', 'Home "shop simple" section'],
  ['dd23fe4686f1467ea7191344a6c1b0f6', 'shared/hero-loop', 'Home hero + product video_text (b3g1, sap-drink-mix)'],
  ['1c9e9ca4b1c643b487f3e426b8e09b18', 'shared/case-product-video', 'Home shop_simple + case-with-10-sap product media'],
  ['ad1f9eca2b214385b6773bb898f5e294', 'products/sap-drink-mix/product-video', 'sap-drink-mix product media'],
  ['78eace6b09234b63876294810ee9840b', 'products/sap40-case-of-10/product-video', 'sap40-case-of-10 product media'],
  ['9a755f7520844968973bc07b9177eeae', 'products/_shared/video-text-case', 'video_text on case-with-10-sap + sap40-case-of-10'],
  ['985b49b4397b40a3ad0eed03373459fe', 'products/block-bundle-2x-sap25-bottle/the-recipe', 'block bundle "the recipe" section'],
  ['45fdadd7cd1147538051d5667ff14812', 'products/_shared/why-accordion-1', 'why_accordion (race kits + summer bundles)'],
  ['f5c6937d1e8c4f0b88839f86334982f6', 'products/_shared/why-accordion-2', 'why_accordion'],
  ['8c5f6fc77a2b4b98a4d2f04c375dc92d', 'products/_shared/why-accordion-3', 'why_accordion'],
  ['7b3e3c7cadaf4e82a55ff2b638203057', 'products/_shared/why-accordion-4', 'why_accordion'],
  ['0bb454d8ac634a5288407b8e2378b0ea', 'products/_shared/why-accordion-5', 'why_accordion'],
  ['0f08b4f499d84bf98276c34d551854eb', 'products/block-bundle-2x-sap25-bottle/carousel-1', 'block bundle vertical video carousel'],
  ['a6eb7c8448064351833427d36c44cc3f', 'products/block-bundle-2x-sap25-bottle/carousel-2', 'block bundle vertical video carousel'],
  ['f8a47ea3c3534b2ebe498085ffbc0afd', 'products/block-bundle-2x-sap25-bottle/carousel-3', 'block bundle vertical video carousel'],
  ['08516903ec43400a8bb8612c8f3d2c1a', 'products/block-bundle-2x-sap25-bottle/carousel-4', 'block bundle vertical video carousel'],
  ['9255de495081439d92656276e8170d24', 'products/block-bundle-2x-sap25-bottle/carousel-5', 'block bundle vertical video carousel'],
  ['5c8848ef30ea4bbf921d8d391b01ca36', 'pages/why-wildcharge/story-1', '/pages/why-wildcharge story'],
  ['5b8245a3b99344e4ad68c78d31e67e9d', 'pages/why-wildcharge/story-2', '/pages/why-wildcharge story'],
  ['94a7422c4dee4a8bb080279bd75911a9', 'pages/why-wildcharge/story-3', '/pages/why-wildcharge story'],
  ['bf2c0ac90ef74197bafbbf85d9961f89', 'pages/magic-of-maple/maple-1', '/pages/magic-of-maple'],
  ['be355134b9094beeb9e4d07a15877f28', 'pages/magic-of-maple/maple-2', '/pages/magic-of-maple'],
  ['4c201cda51334f0ca7b079ab2d3a8666', 'pages/magic-of-maple/maple-3', '/pages/magic-of-maple'],
  ['9745c712323142069e8b42e598de1bda', 'pages/magic-of-maple/maple-4', '/pages/magic-of-maple'],
  ['feac5d8be8474f46aa24a4f817517710', 'blog/index/card-1', '/blogs/blog article cards'],
  ['4c36819776944394824cdf879db5a1ed', 'blog/index/card-2', '/blogs/blog article cards'],
  ['8465ed40b25e41d895ed6ed8bca7a20f', 'blog/index/card-3', '/blogs/blog article cards'],
  ['f6cd2a510bfd427e9844ade07ea791cf', 'blog/index/card-4', '/blogs/blog article cards'],
];

function pageKey(file, crawlRoot) {
  return rel(join(crawlRoot, 'sapgoodenergy.com'), file).replace(/\.html$/, '');
}

function groupFor(pages, assets) {
  if (pages.length === 0) {
    if (assets.some((a) => a.includes('/t/17/'))) return 'theme';
    return null; // unreferenced -> dropped
  }
  const kinds = new Set(pages.map((p) => p.split('/')[0]));
  if (pages.length >= 4 || (kinds.size > 1)) return 'shared';
  if (pages.length === 1) {
    const p = pages[0];
    if (p === 'index') return 'home';
    const parts = p.split('/');
    if (parts[0] === 'products') return `products/${parts[1]}`;
    if (parts[0] === 'blogs') return `blog/${parts[2] ?? 'index'}`;
    if (parts[0] === 'collections') return `collections/${parts[1]}`;
    return `${parts[0]}/${parts[parts.length - 1]}`;
  }
  if (kinds.has('products')) return 'products/_shared';
  if (kinds.has('blogs')) return 'blog/_shared';
  return 'shared';
}

export function buildMediaManifest({ crawlRoot }) {
  const files = walk(crawlRoot);
  const htmlFiles = files.filter((f) => f.endsWith('.html'));
  const html = htmlFiles.map((f) => ({ key: pageKey(f, crawlRoot), text: readFileSync(f, 'utf8') }));
  const assetTexts = files
    .filter((f) => /\.(css|js)$/.test(f))
    .map((f) => ({ key: rel(crawlRoot, f), text: readFileSync(f, 'utf8') }));

  // ---------- videos ----------
  const onDisk = new Map(); // id -> {mp4:[], m3u8: master, segments: n}
  for (const f of files) {
    const m = basename(f).match(/([0-9a-f]{32})/);
    if (!m) continue;
    const id = m[1];
    const entry = onDisk.get(id) ?? { mp4: [], master: null, segments: 0 };
    if (f.endsWith('.mp4')) entry.mp4.push(f);
    else if (f.endsWith('.ts')) entry.segments++;
    else if (f.endsWith('.m3u8') && !/\.(SD|HD)-/.test(basename(f))) entry.master = f;
    onDisk.set(id, entry);
  }
  const posterTargets = new Map();
  const videos = VIDEO_TABLE.map(([id, name, usage]) => {
    const d = onDisk.get(id);
    let source = null;
    let sourceKind = 'missing';
    if (d?.mp4.length) {
      source = d.mp4.sort((a, b) => statSync(b).size - statSync(a).size)[0];
      sourceKind = 'mp4';
    } else if (d?.master && d.segments > 0) {
      source = d.master;
      sourceKind = 'hls';
    }
    const usedOn = html.filter((h) => h.text.includes(id)).map((h) => h.key);
    const target = `src/assets/videos/${name}.webm`;
    const posterTarget = `src/assets/images/posters/${name}.webp`;
    posterTargets.set(id, posterTarget);
    return {
      id,
      usage,
      usedOn,
      status: source ? 'needs-conversion' : 'missing-source',
      sourceKind,
      source: source ? rel(crawlRoot, source) : null,
      hlsPlaylistWithoutSegments: Boolean(d?.master && d.segments === 0),
      target,
      posterTarget,
    };
  });

  // ---------- images ----------
  const raw = files
    .filter((f) => IMAGE_EXT.test(f))
    .map((f) => {
      const name = basename(f);
      const pages = html.filter((h) => h.text.includes(name)).map((h) => h.key).sort();
      const assets = assetTexts.filter((a) => a.text.includes(name)).map((a) => a.key);
      const fmt = realFormat(readFileSync(f));
      return { file: f, name, ext: name.split('.').pop().toLowerCase(), fmt, size: statSync(f).size, pages, assets };
    });

  // De-duplicate: same UUID-stripped name AND (different directory OR identical byte size).
  const byStem = new Map();
  for (const r of raw) {
    const k = stripUuid(r.name);
    byStem.set(k, [...(byStem.get(k) ?? []), r]);
  }
  const duplicateOf = new Map();
  for (const group of byStem.values()) {
    if (group.length < 2) continue;
    const dirs = new Set(group.map((g) => dirname(g.file)));
    const sizes = new Set(group.map((g) => g.size));
    if (dirs.size === 1 && sizes.size === group.length) continue; // genuinely different images
    // Prefer a real JPEG (no generation loss), then the largest file.
    const keep = [...group].sort(
      (a, b) => (b.fmt === 'jpeg') - (a.fmt === 'jpeg') || b.size - a.size,
    )[0];
    for (const g of group) if (g !== keep) duplicateOf.set(g.file, keep.file);
    keep.pages = [...new Set(group.flatMap((g) => g.pages))].sort();
  }

  const images = [];
  const usedTargets = new Set();
  for (const r of raw) {
    const posterId = r.file.includes('preview_images') ? r.name.match(/([0-9a-f]{32})/)?.[1] : undefined;
    let group = posterId ? 'posters' : groupFor(r.pages, r.assets);
    let action;
    if (duplicateOf.has(r.file)) action = 'duplicate';
    else if (!group) action = 'drop-unreferenced';
    else if (r.fmt === 'webp') action = 'staged-rename-only';
    else if (r.fmt === 'jpeg') action = 'staged-keep-jpeg';
    else action = `convert-from-${r.fmt}`;

    let target = null;
    if (posterId && posterTargets.has(posterId)) {
      target = posterTargets.get(posterId);
      // Two poster sizes exist for some videos; keep only the larger one.
      if (usedTargets.has(target)) action = 'duplicate';
    } else if (group) {
      const ext = r.fmt === 'jpeg' ? 'jpg' : 'webp';
      const base = `src/assets/images/${group}/${slugifyFileBase(r.name)}`;
      target = `${base}.${ext}`;
      let n = 2;
      while (usedTargets.has(target) && action !== 'duplicate') target = `${base}-${n++}.${ext}`;
    }
    if (target && action !== 'duplicate') usedTargets.add(target);
    images.push({
      source: rel(crawlRoot, r.file),
      sourceExt: r.ext,
      realFormat: r.fmt,
      bytes: r.size,
      usedOn: r.pages,
      action,
      target: action === 'duplicate' ? null : target,
      duplicateOf: duplicateOf.has(r.file) ? rel(crawlRoot, duplicateOf.get(r.file)) : undefined,
    });
  }
  // Poster duplicates: keep the bigger poster file for the same video.
  for (const [id, target] of posterTargets) {
    const candidates = images.filter((i) => i.source.includes(id) && i.source.includes('preview_images'));
    if (candidates.length > 1) {
      candidates.sort((a, b) => b.bytes - a.bytes);
      candidates.forEach((c, idx) => {
        c.target = idx === 0 ? target : null;
        if (idx > 0) {
          c.action = 'duplicate';
          c.duplicateOf = candidates[0].source;
        } else if (c.action === 'duplicate') {
          c.action = c.realFormat === 'webp' ? 'staged-rename-only' : c.realFormat === 'jpeg' ? 'staged-keep-jpeg' : `convert-from-${c.realFormat}`;
        }
      });
    }
    // A .jpg poster that is a real JPEG still gets a .webp target name for consistency with videos.
    for (const c of candidates) if (c.target && c.realFormat === 'jpeg') c.target = target.replace(/\.webp$/, '.jpg');
  }

  return { images, videos };
}

/** Copy only files that need no conversion (already WebP bytes, or real JPEG). */
export function stageReadyImages({ manifest, crawlRoot, projectRoot }) {
  let staged = 0;
  for (const img of manifest.images) {
    if (!img.target || !img.action.startsWith('staged')) continue;
    const dest = join(projectRoot, img.target);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(crawlRoot, img.source), dest);
    staged++;
  }
  return staged;
}

/** Lookup by original file name, used to re-point product/testimonial image URLs. */
export function indexByBasename(manifest) {
  const map = new Map();
  for (const img of manifest.images) {
    const name = basename(img.source);
    const target = img.target ?? (img.duplicateOf ? manifest.images.find((i) => i.source === img.duplicateOf)?.target : null);
    if (!target) continue;
    // Prefer entries from /files/ over /articles/.
    if (!map.has(name) || img.source.includes('/files/')) map.set(name, target);
  }
  return map;
}

export { toPosix };
