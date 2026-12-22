// Video resolution: `/src/assets/videos/**/*.webm` paths -> hashed asset URLs emitted by Vite.
// Until a video is converted (docs/MEDIA_CONVERSION.md) the component renders its poster only.
const modules = import.meta.glob<string>('/src/assets/videos/**/*.{webm,mp4}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const reported = new Set<string>();

export function resolveVideo(path: string | null | undefined): string | null {
  if (!path) return null;
  const url = modules[path];
  if (url) return url;
  if (!reported.has(path)) {
    reported.add(path);
    console.warn(`[media] missing video (see docs/MEDIA_CONVERSION.md): ${path}`);
  }
  return null;
}

// TODO(cdn): Shopify-hosted video (HLS .m3u8 via cdn.shopify.com) is disabled. If videos move
// back to a CDN (Shopify Files, Cloudflare Stream, R2), resolve remote URLs here instead:
// export const remoteVideoUrl = (shopifyVideoId: string) =>
//   `https://__REPLACE_ME__/videos/${shopifyVideoId}.webm`;
