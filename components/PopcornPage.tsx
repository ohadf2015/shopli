import { useEffect, useRef } from 'react';
import Header from './Header';

/** Looping illustration. The still stays for visitors who ask for reduced motion. */
export function HeroLoop() {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) ref.current?.play().catch(() => {});
  }, []);
  return (
    <figure className="m-0">
      <video ref={ref} src="/popcorn/hero.mp4" poster="/popcorn/hero.webp" muted loop playsInline preload="none" width={960} height={540}
        aria-label="איור של מייבש שיער מחמם ציור על כרטיס" className="aspect-video w-full rounded-3xl border-2 border-[color:var(--shopli-ink)] object-cover" />
      <figcaption className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">איור להמחשה, לא צילום של המוצר.</figcaption>
    </figure>
  );
}

export function PopcornPage({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header currentRegion="il" dir="rtl" />
      <main dir="rtl" className="min-h-screen" style={{ fontFamily: 'var(--font-assistant), system-ui, sans-serif' }}>
        <div className="mx-auto max-w-5xl px-4 pt-5 pb-16 sm:px-6">{children}</div>
      </main>
    </>
  );
}
