import { useEffect, useRef, useState } from 'react';
import { productImage } from '../lib/img';
import type { RegionConfig } from '../lib/regions';

export interface VideoHeroItem {
  href: string;
  title: string;
  imageUrl: string;
  videoUrl?: string;
  price: string;
  /** Short chip over the media: "−31% vs usual", "1,200 sold a day". */
  badge?: string;
  badgeTone?: 'drop' | 'hot';
  caption?: string;
  /** Usual price, shown struck through beside the price. */
  was?: string;
  /** Recorded daily prices, oldest first; drawn as a small line under the price. */
  series?: number[];
  /** Plain label for that line, such as "Price over the last 14 days". */
  seriesLabel?: string;
}

/** A small price line. The last point is today's, marked with a dot. */
export function PriceLine({ series, label, rtl }: { series: number[]; label: string; rtl: boolean }) {
  const w = 240;
  const h = 44;
  const pad = 4;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const pts = series.map((v, i) => [
    pad + (i * (w - pad * 2)) / Math.max(1, series.length - 1),
    pad + (h - pad * 2) * (1 - (v - min) / span),
  ]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return (
    <figure className="m-0 flex flex-col gap-1">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height={h}
        role="img"
        aria-label={label}
        preserveAspectRatio="none"
        style={{ transform: rtl ? 'scaleX(-1)' : undefined }}
      >
        <path d={`${d} L${lx.toFixed(1)} ${h} L${pad} ${h} Z`} fill="var(--shopli-drop-bg)" opacity="0.7" />
        <path d={d} fill="none" stroke="var(--shopli-drop)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <circle cx={lx} cy={ly} r="3.5" fill="var(--shopli-drop)" />
      </svg>
      <figcaption className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
        {label}
      </figcaption>
    </figure>
  );
}

function mayAutoplay(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  const conn = (navigator as any).connection;
  return !(conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType || ''));
}

const SELLER_VIDEO: Record<RegionConfig['lang'], string> = {
  en: 'Seller video',
  he: 'וידאו מהמוכר',
  fr: 'Vidéo du vendeur',
  de: 'Video des Verkäufers',
  es: 'Vídeo del vendedor',
  it: 'Video del venditore',
  ru: 'Видео продавца',
};

/**
 * A product's own video, big. The poster is what paints first (and is the LCP
 * element); the video file (often 10-20 MB) is only fetched once the card is on
 * screen, and never under reduced motion or data saver.
 */
export default function VideoHero({ item, rtl, lang, eager = false, className = '' }: { item: VideoHeroItem; rtl: boolean; lang: RegionConfig['lang']; eager?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v || !item.videoUrl || !mayAutoplay()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
        else v.pause();
      },
      { threshold: 0.4 }
    );
    io.observe(v);
    return () => io.disconnect();
  }, [item.videoUrl]);

  const poster = item.imageUrl ? productImage(item.imageUrl, 640, '(max-width: 1024px) 92vw, 520px') : null;

  return (
    <a
      href={item.href}
      className={`group relative block overflow-hidden ${className}`}
      style={{ borderRadius: 12, background: 'var(--tile-butter)', color: 'var(--shopli-ink)', textDecoration: 'none' }}
      aria-label={item.title}
    >
      <div className="relative aspect-[4/3]">
        <div
          className="absolute overflow-hidden"
          style={{ inset: '9% 11% 4%', borderRadius: 8, background: '#fff', transform: `rotate(${rtl ? 2 : -2}deg)`, boxShadow: '0 2px 8px rgba(80, 50, 0, 0.12)' }}
        >
        {poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            {...poster}
            alt=""
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
            style={{ opacity: playing ? 0 : 1 }}
            loading={eager ? 'eager' : 'lazy'}
            fetchpriority={eager ? 'high' : 'auto'}
          />
        )}
        {item.videoUrl && (
          <video
            ref={ref}
            src={item.videoUrl}
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        </div>
        {item.badge && (
          <span
            className={`price-stamp ${item.badgeTone === 'drop' ? 'price-stamp--drop' : 'price-stamp--plain'} absolute top-4 end-4`}
            style={{ fontSize: '0.95rem', padding: '0.3rem 0.65rem' }}
          >
            {item.badge}
          </span>
        )}
        {item.videoUrl && (
          <span
            className="absolute bottom-3 start-4 text-xs font-bold px-2.5 py-1 rounded-full"
            style={{ background: 'rgba(20,20,20,.72)', color: '#fff' }}
          >
            ▶ {SELLER_VIDEO[lang]}
          </span>
        )}
      </div>
      <div className="px-5 pb-5 pt-2 flex flex-col gap-2">
        <span className="text-base sm:text-lg font-semibold leading-snug line-clamp-2">{item.title}</span>
        <span className="flex items-baseline gap-3 flex-wrap" dir="ltr" style={{ justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
          <span
            className="price-mono text-3xl font-bold"
            style={{ color: item.was && item.badgeTone === 'drop' ? 'var(--shopli-drop)' : 'var(--shopli-ink)' }}
          >
            {item.price}
          </span>
          {item.was && (
            <s className="price-mono text-lg" style={{ color: 'var(--shopli-warm-gray)' }}>
              {item.was}
            </s>
          )}
        </span>
        {item.series && item.series.length >= 3 ? (
          <PriceLine series={item.series} label={item.seriesLabel || ''} rtl={rtl} />
        ) : (
          item.caption && (
            <span className="text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>
              {item.caption}
            </span>
          )
        )}
      </div>
    </a>
  );
}
