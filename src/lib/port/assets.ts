// Asset helpers for ported sections. Content stores `/src/assets/...` paths; these resolve them
// into optimised, hashed URLs at build time (astro:assets), or a placeholder if not converted yet.
import { getImage } from 'astro:assets';
import { resolveImage } from '../media/images';
import { resolveVideo } from '../media/videos';

export interface ImageSet {
  src: string;
  srcset?: string;
  width: number;
  height: number;
  missing: boolean;
  path: string | null;
}

const DEFAULT_WIDTHS = [480, 800, 1200, 1600, 2000];

/** Responsive WebP set for a content image path. */
export async function imageSet(path: string | null | undefined, widths: number[] = DEFAULT_WIDTHS): Promise<ImageSet> {
  const r = resolveImage(path);
  if (r.missing) return { src: r.src.src, width: 800, height: 800, missing: true, path: r.path };
  const usable = widths.filter((w) => w <= r.src.width);
  if (usable.length === 0) usable.push(r.src.width);
  const img = await getImage({ src: r.src, widths: usable, format: r.src.format === 'svg' ? 'svg' : 'webp' });
  return {
    src: img.src,
    srcset: img.srcSet.attribute || undefined,
    width: r.src.width,
    height: r.src.height,
    missing: false,
    path: r.path,
  };
}

/** Single optimised URL (e.g. for posters, CSS backgrounds, island props). */
export async function imageUrl(path: string | null | undefined, width = 1600): Promise<string | null> {
  if (!path) return null;
  const r = resolveImage(path);
  if (r.missing) return r.src.src;
  const img = await getImage({ src: r.src, width: Math.min(width, r.src.width), format: 'webp' });
  return img.src;
}

/** Local .webm URL, or null when the video has not been converted yet (poster-only fallback). */
export function videoUrl(path: string | null | undefined): string | null {
  if (!path || !path.startsWith('/src/assets/')) return path && /^https?:/.test(path) ? null : null;
  return resolveVideo(path);
}

/** Recursively replace `/src/assets/…` strings in island props with built URLs. */
export async function resolveAssetsDeep<T>(value: T, width = 1600): Promise<T> {
  if (Array.isArray(value)) return (await Promise.all(value.map((v) => resolveAssetsDeep(v, width)))) as T;
  if (value && typeof value === 'object') {
    const entries = await Promise.all(
      Object.entries(value as Record<string, unknown>).map(async ([k, v]) => [k, await resolveAssetsDeep(v, width)] as const),
    );
    return Object.fromEntries(entries) as T;
  }
  if (typeof value === 'string' && value.startsWith('/src/assets/')) {
    if (value.startsWith('/src/assets/videos/')) return (videoUrl(value) ?? '') as T;
    return ((await imageUrl(value, width)) ?? '') as T;
  }
  return value;
}

/** Replace asset paths inside a raw HTML string (fallback `rich-content` sections). */
export async function resolveAssetsInHtml(html: string): Promise<string> {
  const paths = [...new Set(html.match(/\/src\/assets\/[^"'\s)]+/g) ?? [])];
  const map = new Map(await Promise.all(paths.map(async (p) => [p, (await resolveAssetsDeep(p)) as string] as const)));
  return html.replace(/\/src\/assets\/[^"'\s)]+/g, (p) => map.get(p) ?? p);
}
