// Shared helpers for the one-off crawl extraction.
// The crawl is treated as untrusted *data*: it is only read and parsed, never executed.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

export const toPosix = (p) => p.split(sep).join('/');

export function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

export const readText = (p) => readFileSync(p, 'utf8');

export function writeFile(p, content) {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
}

export const writeJson = (p, data) => writeFile(p, JSON.stringify(data, null, 2) + '\n');

export const rel = (from, to) => toPosix(relative(from, to));

export const exists = existsSync;

/** Decode the HTML entities Shopify uses when it embeds JSON inside attributes. */
export function decodeEntities(s) {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');
}

/**
 * Parse the JSON value that starts at `start` (an opening `{` or `[`) by
 * brace-matching while respecting string literals. Returns undefined on failure.
 */
export function jsonAt(s, start) {
  const open = s[start];
  if (open !== '{' && open !== '[') return undefined;
  let depth = 0;
  let inStr = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(s.slice(start, i + 1));
        } catch {
          return undefined;
        }
      }
    }
  }
  return undefined;
}

/** Magic-byte sniffing: Shopify served AVIF/WebP/JXL bytes under .jpg/.png names. */
export function realFormat(buf) {
  const h = buf.subarray(0, 16);
  if (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47) return 'png';
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return 'jpeg';
  const ascii = h.toString('latin1');
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return 'webp';
  const brand = ascii.slice(4, 12);
  if (brand === 'ftypavif' || brand === 'ftypavis') return 'avif';
  if (brand.startsWith('ftyp') && /heic|heix|mif1|msf1/.test(brand)) return 'heic';
  if ((h[0] === 0xff && h[1] === 0x0a) || ascii.slice(4, 8) === 'JXL ') return 'jxl';
  return 'unknown';
}

const UUID = /[_-]?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** "SAP_TS_17_583017a3-....png" -> "sap-ts-17" */
export function slugifyFileBase(name) {
  const base = name.replace(/\.[^.]+$/, '').replace(UUID, '');
  return (
    base
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'image'
  );
}

export const stripUuid = (name) => name.replace(/\.[^.]+$/, '').replace(UUID, '').toLowerCase();

/** "//sapgoodenergy.com/cdn/shop/files/X.jpg?v=1&width=2" -> "X.jpg" */
export function basenameFromUrl(url) {
  if (!url) return undefined;
  const clean = String(url).split('?')[0].split('#')[0];
  return decodeURIComponent(clean.slice(clean.lastIndexOf('/') + 1));
}

/** EGP minor units -> GBP pence using the crawl's own Shopify.currency.rate, rounded to 50p. */
export function egpToGbpPence(egpMinor, rate) {
  if (egpMinor == null) return null;
  const pence = (egpMinor / rate);
  return Math.round(pence / 50) * 50;
}

/** Minimal YAML emitter for frontmatter (strings are emitted JSON-quoted, which is valid YAML). */
export function toYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((v) => {
        if (v !== null && typeof v === 'object') {
          const inner = toYaml(v, indent + 1);
          return `${pad}- ${inner.trimStart()}`;
        }
        return `${pad}- ${scalar(v)}`;
      })
      .join('\n');
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return '{}';
    return entries
      .map(([k, v]) => {
        if (v !== null && typeof v === 'object' && (Array.isArray(v) ? v.length : Object.keys(v).length)) {
          return `${pad}${k}:\n${toYaml(v, indent + 1)}`;
        }
        if (v !== null && typeof v === 'object') return `${pad}${k}: ${Array.isArray(v) ? '[]' : '{}'}`;
        return `${pad}${k}: ${scalar(v)}`;
      })
      .join('\n');
  }
  return pad + scalar(value);
}

function scalar(v) {
  if (v === null) return 'null';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return JSON.stringify(String(v));
}
