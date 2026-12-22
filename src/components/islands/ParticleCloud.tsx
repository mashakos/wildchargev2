import { useEffect, useRef } from 'preact/hooks';
import { frame, cancelFrame, inView, easeOut } from 'motion';

export interface ParticleCloudProps {
  shapeUrl: string; // built URL of shape.svg
  height: string;
  bgColor: string;
  dotColor: string;
  ambientColor: string;
  gap: number;
  scale: number;
  dotSizeMin: number;
  dotSizeMax: number;
  jitter: number;
  speed: number;
  cohesion: number;
  damping: number;
  brightnessVar: number;
  ambientCount: number;
  ambientJitter: number;
  twinkleSpeed: number;
  assemble: number;
  formationSpeed: number;
  mouseStrength: number;
  mouseRadius: number;
  heading?: string;
  body?: string;
  buttonText: string;
  buttonLink: string;
  textColor: string;
  buttonBgColor: string;
  buttonTextColor: string;
}

interface P {
  hx: number; hy: number; // home, 0..1 inside the shape box
  sx: number; sy: number; // scattered start, 0..1 of the canvas
  x: number; y: number; vx: number; vy: number;
  seed: number; bri: number; shape: boolean;
}

/** Sample the shape's opaque pixels into normalised points (+ aspect ratio of its bounding box). */
async function sampleShape(url: string, gap: number) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const W = 640;
  const ratio = (img.naturalWidth || W) / (img.naturalHeight || W);
  const w = ratio >= 1 ? W : Math.round(W * ratio);
  const h = ratio >= 1 ? Math.round(W / ratio) : W;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, w, h);
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 64) {
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const bw = Math.max(1, maxX - minX + 1), bh = Math.max(1, maxY - minY + 1);
  const step = Math.max(1, gap);
  const pts: { x: number; y: number }[] = [];
  for (let y = minY; y <= maxY; y += step) for (let x = minX; x <= maxX; x += step) {
    const px = x + (Math.random() - 0.5) * step, py = y + (Math.random() - 0.5) * step;
    const ix = Math.min(w - 1, Math.max(0, Math.round(px))), iy = Math.min(h - 1, Math.max(0, Math.round(py)));
    if (data[(iy * w + ix) * 4 + 3] > 110) pts.push({ x: (px - minX) / bw, y: (py - minY) / bh });
  }
  return { pts, aspect: bw / bh };
}

/**
 * Mirror: island `particle-cloud` (Magic of Maple teaser). Same DOM/classes (.pc-root/.pc-overlay/.pc-button) and the
 * same look: dots sampled from shape.svg assemble from a scatter, jitter, are repelled by the pointer, plus ambient
 * twinkling dots. Re-implemented with `motion`: frame drives the assemble progress and the physics loop, inView() pauses it off-screen. Respects prefers-reduced-motion (static, assembled).
 */
export default function ParticleCloud(p: ParticleCloudProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = root.current, cv = canvas.current;
    if (!el || !cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let parts: P[] = [], aspect = 1, w = 0, h = 0, dpr = 1;
    let assemble = still ? 1 : 0;
    let mouse: { x: number; y: number } | null = null;
    let visible = false, disposed = false, last = 0, t = 0;
    const [dr, dg, db] = hex(p.dotColor), [ar, ag, ab] = hex(p.ambientColor);

    const box = () => {
      let sh = h * p.scale, sw = sh * aspect;
      if (sw > w * 0.92) { sw = w * 0.92; sh = sw / aspect; }
      return { sw, sh, ox: (w - sw) / 2, oy: (h - sh) / 2 };
    };
    const resize = () => {
      const r = el.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const build = async () => {
      resize();
      const { pts, aspect: a } = await sampleShape(p.shapeUrl, p.gap);
      if (disposed) return;
      aspect = a;
      const mk = (shape: boolean, hx = 0, hy = 0): P => ({ hx, hy, sx: Math.random(), sy: Math.random(), x: 0, y: 0, vx: 0, vy: 0, seed: Math.random() * 6.283, bri: Math.random(), shape });
      parts = [...pts.map((q) => mk(true, q.x, q.y)), ...Array.from({ length: p.ambientCount }, () => mk(false))];
      for (const q of parts) { q.x = q.sx * w; q.y = q.sy * h; }
      if (still) draw(0, 0);
    };

    const draw = (dt: number, time: number) => {
      const { sw, sh, ox, oy } = box();
      const coh = p.cohesion * dt, damp = Math.pow(p.damping, dt), r2 = p.mouseRadius * p.mouseRadius;
      ctx.clearRect(0, 0, w, h);
      const sizeSpan = p.dotSizeMax - p.dotSizeMin;
      for (const pass of [false, true]) {
        // two passes (shape, then ambient) so each uses its own colour
        for (const q of parts) {
          if (q.shape === pass) continue;
          let tx: number, ty: number, a: number;
          if (q.shape) {
            const hx = ox + q.hx * sw, hy = oy + q.hy * sh;
            tx = q.sx * w + (hx - q.sx * w) * assemble; ty = q.sy * h + (hy - q.sy * h) * assemble;
            const j = still ? 0 : p.jitter;
            tx += Math.sin(time * 0.9 + q.seed) * j + Math.sin(time * 0.37 + q.seed * 1.7) * j * 0.5;
            ty += Math.cos(time * 1.1 + q.seed * 1.3) * j + Math.cos(time * 0.41 + q.seed * 0.7) * j * 0.5;
            a = 1 - p.brightnessVar * q.bri;
          } else {
            const j = still ? 0 : p.ambientJitter;
            tx = q.sx * w + Math.sin(time * 0.3 + q.seed) * j; ty = q.sy * h + Math.cos(time * 0.27 + q.seed * 1.7) * j;
            a = 0.25 + 0.6 * (still ? 0.5 : 0.5 + 0.5 * Math.sin(time * p.twinkleSpeed + q.seed * 3));
          }
          if (still) { q.x = tx; q.y = ty; }
          else {
            if (mouse && p.mouseStrength > 0) {
              const dx = q.x - mouse.x, dy = q.y - mouse.y, d2 = dx * dx + dy * dy;
              if (d2 < r2 && d2 > 1) { const d = Math.sqrt(d2), f = ((1 - d / p.mouseRadius) * p.mouseStrength * dt) / d; q.vx += dx * f; q.vy += dy * f; }
            }
            q.vx += (tx - q.x) * coh; q.vy += (ty - q.y) * coh;
            q.vx *= damp; q.vy *= damp; q.x += q.vx * dt; q.y += q.vy * dt;
          }
          const size = p.dotSizeMin + sizeSpan * q.bri;
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          ctx.fillStyle = q.shape ? `rgb(${dr},${dg},${db})` : `rgb(${ar},${ag},${ab})`;
          ctx.beginPath(); ctx.arc(q.x, q.y, size, 0, 6.283); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const loop = ({ timestamp }: { timestamp: number }) => {
      if (!visible || !parts.length) return;
      const dt = Math.min(2.5, last ? (timestamp - last) / 16.667 : 1);
      last = timestamp; t += (dt / 60) * p.speed;
      draw(dt, t);
    };
    let stopAssemble: (() => void) | undefined;
    const startAssemble = () => {
      stopAssemble?.();
      const from = assemble;
      const duration = (p.assemble > 0 ? 3 / Math.max(0.1, p.formationSpeed + 0.5) : 0.01) * 1000; // ms
      let start: number | undefined;
      const tick = ({ timestamp }: { timestamp: number }) => {
        start ??= timestamp;
        const k = Math.min(1, (timestamp - start) / duration);
        assemble = from + (1 - from) * easeOut(k);
        if (k === 1) cancelFrame(tick);
      };
      frame.update(tick, true);
      stopAssemble = () => cancelFrame(tick);
    };
    const stopInView = inView(el, () => {
      visible = true; last = 0;
      if (!still && assemble < 1) startAssemble();
      return () => { visible = false; };
    }, { amount: 0.05 });
    if (!still) frame.update(loop, true);

    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const leave = () => (mouse = null);
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    const ro = new ResizeObserver(() => { const ow = w, oh = h; resize(); for (const q of parts) { q.x *= w / (ow || w); q.y *= h / (oh || h); } if (still) draw(0, 0); });
    ro.observe(el);
    void build();
    return () => {
      disposed = true; stopInView(); stopAssemble?.(); cancelFrame(loop as never);
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); ro.disconnect();
    };
  }, []);

  return (
      <div class="pc-root" style={`min-height: ${p.height}; background: ${p.bgColor};`} ref={root}>
        <canvas ref={canvas} aria-hidden="true" style="position: absolute; inset: 0px; width: 100%; height: 100%; display: block;" />
        <div class="pc-overlay" style={`color: ${p.textColor};`}>
          {p.heading && <h2 class="pc-heading">{p.heading}</h2>}
          {p.body && <p class="pc-body">{p.body}</p>}
          <a class="pc-button" href={p.buttonLink} style={`background: ${p.buttonBgColor}; color: ${p.buttonTextColor};`}>{p.buttonText}</a>
        </div>
      </div>
  );
}

function hex(c: string): [number, number, number] {
  const s = c.replace('#', '');
  const f = s.length === 3 ? s.split('').map((x) => x + x).join('') : s;
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}