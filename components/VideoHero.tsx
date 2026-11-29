import { useEffect, useRef, useState } from 'react';
import { productImage } from '../lib/img';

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
}

function mayAutoplay(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  const conn = (navigator as any).connection;
  return !(conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType || ''));
}

/**
 * A product's own video, big. The poster is what paints first (and is the LCP
 * element); the video file (often 10-20 MB) is only fetched once the card is on
 * screen, and never under reduced motion or data saver.
 */
export default function VideoHero({ item, rtl, eager = false, className = '' }: { item: VideoHeroItem; rtl: boolean; eager?: boolean; className?: string }) {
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
      className={`group relative block overflow-hidden rounded-3xl ${className}`}
      style={{ border: '2.5px solid var(--shopli-ink)', boxShadow: '8px 8px 0 var(--shopli-ink)', background: '#F1ECE4', color: '#fff', textDecoration: 'none' }}
      aria-label={item.title}
    >
      <div className="relative aspect-[4/5] sm:aspect-square">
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
        {item.badge && (
          <span
            className="absolute top-3 start-3 text-sm font-extrabold px-3 py-1 rounded-full"
            style={{ background: item.badgeTone === 'drop' ? '#B8F2C9' : '#FFE08A', border: '2px solid var(--shopli-ink)', color: 'var(--shopli-ink)' }}
          >
            {item.badge}
          </span>
        )}
        {item.videoUrl && (
          <span
            className="absolute top-3 end-3 text-xs font-bold px-2.5 py-1 rounded-full"
            style={{ background: 'rgba(20,20,20,.72)', color: '#fff' }}
          >
            {rtl ? '▶ וידאו מהמוכר' : '▶ Seller video'}
          </span>
        )}
        <div
          className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex flex-col gap-1"
          style={{ background: 'linear-gradient(to top, rgba(20,20,20,.88), rgba(20,20,20,.55) 60%, transparent)' }}
        >
          {item.caption && <span className="text-xs font-semibold uppercase tracking-wide opacity-80">{item.caption}</span>}
          <span className="text-base sm:text-lg font-semibold leading-snug line-clamp-2">{item.title}</span>
          <span className="text-2xl sm:text-3xl font-extrabold tabular-nums" dir="ltr" style={{ textAlign: rtl ? 'right' : 'left' }}>
            {item.price}
          </span>
        </div>
      </div>
    </a>
  );
}
