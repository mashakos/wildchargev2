import { useEffect, useRef, useState } from 'preact/hooks';

export interface HeroSlide {
  id: string;
  mediaType: 'image' | 'video' | 'vimeo';
  mediaUrl: string;
  mediaPoster: string;
  mobileMediaType?: 'image' | 'video' | 'vimeo';
  mobileMediaUrl?: string;
  mobilePoster?: string;
  buttonText: string;
  buttonLink: string;
  sideText?: string;
  largeText?: string;
  advanceOnVideoEnd?: boolean;
}
interface Props {
  slides: HeroSlide[];
  autoplay: number; // seconds per video slide
  autoplayImage: number; // seconds per image slide
  heightStyle?: string;
}

const vimeoId = (url: string) => url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1] ?? null;

/**
 * Mirror: hero.bundle.js `vimeo` slide. A muted, looping Vimeo background player (iframe sized to cover its box)
 * with a poster image on top that fades out once the player reports `play`/`timeupdate` via postMessage.
 * TODO(vimeo): this is the one third-party embed kept on request (the other Vimeo embeds are poster-only). To remove
 * it, swap the slide for a local `.webm` + poster (`mediaType: "video"`).
 */
function VimeoSlide({ url, poster, active }: { url: string; poster: string; active: boolean }) {
  const id = vimeoId(url);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const pid = `vimeo-${id ?? ''}`;
  const post = (msg: Record<string, unknown>) => frame.current?.contentWindow?.postMessage(JSON.stringify(msg), '*');

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (!String(e.origin).includes('vimeo.com')) return;
      let d: unknown = e.data;
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
      if (!d || typeof d !== 'object') return;
      const m = d as { player_id?: string; event?: string };
      if (m.player_id !== pid) return;
      if (m.event === 'ready') setReady(true);
      else if (m.event === 'play' || m.event === 'playing' || m.event === 'timeupdate' || m.event === 'playProgress') setPlaying(true);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [pid]);

  useEffect(() => {
    if (!ready) return;
    const go = () => post({ method: active ? 'play' : 'pause' });
    go();
    if (!active) return;
    const a = window.setTimeout(go, 250), b = window.setTimeout(go, 1000);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [ready, active]);

  if (!id) return null;
  const onLoad = () => {
    setReady(true);
    for (const value of ['ready', 'play', 'playing', 'timeupdate', 'playProgress']) post({ method: 'addEventListener', value });
  };
  const qs = `autoplay=1&muted=1&loop=1&background=1&playsinline=1&title=0&byline=0&portrait=0&controls=0&transparent=0&autopause=0&dnt=1&preload=none&api=1&player_id=${pid}`;
  return (
    <div class="absolute inset-0 flex items-center justify-center overflow-hidden [container-type:size] pointer-events-none">
      <iframe
        ref={frame}
        id={pid}
        class="w-[max(100cqw,calc(100cqh*16/9))] h-[max(100cqh,calc(100cqw*9/16))] min-w-full min-h-full shrink-0 z-10 pointer-events-none"
        src={`https://player.vimeo.com/video/${id}?${qs}`}
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
        style="border:0"
        onLoad={onLoad}
        title="Hero video"
      />
      <img
        alt=""
        class={`absolute inset-0 w-full h-full object-cover z-20 transition-opacity duration-500 ${playing ? 'opacity-0' : 'opacity-100'}`}
        src={poster || `https://vumbnail.com/${id}.jpg`}
      />
    </div>
  );
}

/**
 * Mirror: React island `hero` (hero.bundle.js). Same DOM and Tailwind classes; slides cross-fade with the same
 * `transition-opacity duration-1000`. Videos are local .webm (poster-only until converted).
 */
export default function HeroCarousel({ slides, autoplay, autoplayImage, heightStyle }: Props) {
  const [active, setActive] = useState(0);
  const [mobile, setMobile] = useState(false);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);

  // slides that have been shown; only these get a video URL
  const loaded = useRef(new Set<number>());
  loaded.current.add(active);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setMobile(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const mediaOf = (s: HeroSlide) =>
    mobile && s.mobileMediaUrl !== undefined
      ? { type: s.mobileMediaType ?? s.mediaType, url: s.mobileMediaUrl || s.mediaUrl, poster: s.mobilePoster || s.mediaPoster }
      : { type: s.mediaType, url: s.mediaUrl, poster: s.mediaPoster };

  useEffect(() => {
    slides.forEach((s, i) => {
      const v = videos.current[i];
      if (!v) return;
      if (i === active) {
        v.currentTime = 0;
        void v.play().catch(() => {});
      } else v.pause();
    });
    if (slides.length < 2) return;
    const cur = slides[active];
    const m = mediaOf(cur);
    if (m.type === 'video' && cur.advanceOnVideoEnd && m.url) return; // advanced by onEnded
    const seconds = m.type === 'video' ? autoplay : autoplayImage;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % slides.length), seconds * 1000);
    return () => window.clearTimeout(t);
  }, [active, mobile]);

  const cur = slides[active];
  const next = () => setActive((a) => (a + 1) % slides.length);
  const dots = (cls: string, w: string, hover: boolean) =>
    slides.map((s, i) => (
      <button
        key={s.id}
        type="button"
        class={`${cls} relative ${w} h-[10px] cursor-pointer flex items-center justify-center`}
        aria-label={`Go to slide ${i + 1}`}
        onClick={() => setActive(i)}
      >
        <span class={`w-full h-[2px] transition-colors duration-300 ${i === active ? 'bg-white' : `bg-white/50${hover ? ' hover:bg-white/75' : ''}`}`} />
      </button>
    ));

  return (
    <section class="relative w-full" id="sap" aria-label="Hero">
      <div class="relative w-[calc(100% - 8px)] overflow-hidden rounded-[15px] lg:rounded-[18px] mx-[4px]" style={heightStyle}>
        {slides.map((s, i) => {
          const m = mediaOf(s);
          return (
            <div key={s.id} class={`absolute inset-0 transition-opacity duration-1000 ${i === active ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}>
              <div class="absolute inset-0">
                {m.type === 'vimeo' ? (
                  <VimeoSlide url={m.url} poster={m.poster} active={i === active} />
                ) : m.type === 'video' ? (
                    <video
                        ref={(el) => {
                          videos.current[i] = el;
                        }}
                        className="absolute inset-0 w-full h-full object-cover  pointer-events-none"
                        src={loaded.current.has(i) ? m.url || undefined : undefined}
                        poster={loaded.current.has(i) ? m.poster || undefined : undefined}
                        muted
                        playsInline
                        loop={!s.advanceOnVideoEnd}
                        preload="none"
                        onEnded={s.advanceOnVideoEnd ? next : undefined}
                        data-missing-asset={m.url ? undefined : 'video'}
                    />
                ) : (
                    <img class="absolute inset-0 w-full h-full object-cover " src={m.poster || m.url} alt=""
                         fetchpriority={i === 0 ? 'high' : undefined}/>
                )}
              </div>
            </div>
          );
        })}

        <div class="absolute inset-x-0 bottom-0 z-20 px-[16px] pb-[20px] lg:px-[24px] lg:pb-[24px]">
          <div class="flex md:hidden items-end justify-between gap-[12px]">
            <div class="flex min-w-0 flex-col gap-[12px]">
              {cur.largeText && (
                <p class="font-sans text-[24px] leading-[24px] tracking-[-1.2px] text-[#cbcbcb] uppercase whitespace-pre-line">{cur.largeText}</p>
              )}
              {slides.length > 1 && <div class="flex gap-[6px] items-center">{dots('', 'w-[40px]', false)}</div>}
            </div>
            {cur.buttonText && (
              <a
                class="font-brand h-[40px] min-w-[100px] px-[20px] rounded-[7px] bg-white text-black hover:bg-white/90 uppercase inline-flex items-center justify-center cursor-pointer text-[14px] shrink-0 whitespace-nowrap"
                href={cur.buttonLink}
              >
                {cur.buttonText}
              </a>
            )}
          </div>
          <div class="hidden md:flex relative items-end justify-between">
            <div class="min-w-0 max-w-[60%]">
              {cur.largeText && (
                <p class="font-sans text-[40px] leading-[40px] tracking-[-2px] text-[#cbcbcb] uppercase whitespace-pre-line">{cur.largeText}</p>
              )}
            </div>
            {slides.length > 1 && (
              <div class="pointer-events-none absolute inset-x-0 bottom-0 flex gap-[10px] items-center justify-center">
                {dots('pointer-events-auto', 'w-[50px]', true)}
              </div>
            )}
            <div class="flex justify-end">
              {cur.buttonText && (
                <a
                  class="inline-flex items-center justify-center h-[55px] px-[32px] bg-white text-black font-brand text-[14px] uppercase rounded-[7px] hover:bg-white/90 transition-colors"
                  href={cur.buttonLink}
                >
                  {cur.buttonText}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
