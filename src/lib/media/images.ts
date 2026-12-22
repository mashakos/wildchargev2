// Image resolution: content stores `/src/assets/images/...` path strings (Tina-compatible);
// here they are resolved to Vite-imported assets so astro:assets can optimise them.
// Files that the user has not converted yet resolve to a placeholder and are reported.
import type { ImageMetadata } from 'astro';
import placeholder from '../../assets/placeholders/missing-image.svg';

const modules = import.meta.glob<{ default: ImageMetadata }>('/src/assets/images/**/*.{webp,jpg,jpeg,png,avif,svg}', {
  eager: true,
});

const reported = new Set<string>();

export interface ResolvedImage {
  src: ImageMetadata;
  missing: boolean;
  path: string | null;
}

export function resolveImage(path: string | null | undefined): ResolvedImage {
  if (path) {
    const mod = modules[path];
    if (mod) return { src: mod.default, missing: false, path };
    if (!reported.has(path)) {
      reported.add(path);
      console.warn(`[media] missing image (see docs/MEDIA_CONVERSION.md): ${path}`);
    }
  }
  return { src: placeholder as unknown as ImageMetadata, missing: true, path: path ?? null };
}

export const missingImages = () => [...reported];

// ---------------------------------------------------------------------------------------------
// TODO(cdn): Shopify CDN delivery is disabled — all media is served locally from src/assets.
// When a Shopify store is reconnected, product images can be served from Shopify's image CDN
// (it negotiates AVIF/WebP and resizes via `width=`). Re-enable with something like:
//
// export function shopifyImageUrl(url: string, width: number): string {
//   const u = new URL(url.startsWith('//') ? `https:${url}` : url);
//   u.searchParams.set('width', String(width));
//   return u.toString();
// }
//
// export function shopifySrcset(url: string, widths = [400, 800, 1200, 1600]): string {
//   return widths.map((w) => `${shopifyImageUrl(url, w)} ${w}w`).join(', ');
// }
// ---------------------------------------------------------------------------------------------
