import { useEffect, useState } from 'react';
import Header from './Header';

/** Real clips by other creators. `start` skips ahead on the first play so the puffing arrives sooner. */
const VIDEOS = {
  puff: { id: 'IuczsFvY7k0', start: 8, by: '@eyeinspired', title: 'סרטון: צבע תופח מחום על ציור', note: 'עם עטים תופחים, לא בהכרח הסט שבחרנו' },
  howto: { id: '35lWn9Uiebg', start: 0, by: 'Craft Chutney', title: 'סרטון: ציור בעטי פופקורן וחימום במייבש שיער', note: 'עם אריזה כמו של הסט שבחרנו' },
};

/** The still shows until the player loads, and stays under reduced motion until asked. */
export function DemoVideo({ clip }: { clip: keyof typeof VIDEOS }) {
  const v = VIDEOS[clip];
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlay(true);
  }, []);
  return (
    <figure className="m-0 mx-auto w-full max-w-[320px]">
      <div className="pop-tilt relative aspect-[9/16] overflow-hidden rounded-[2rem] border-4 border-[color:var(--shopli-ink)] bg-[color:var(--shopli-ink)] shadow-[var(--shopli-shadow-hover)]">
        {play ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&mute=1&loop=1&playlist=${v.id}&start=${v.start}&playsinline=1&rel=0&controls=0&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0`} title={v.title} loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full [@media(hover:hover)]:pointer-events-none" />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="absolute inset-0 h-full w-full">
            <img src="/popcorn/hero.webp" alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-x-6 bottom-6 rounded-xl bg-white py-3 font-bold">לצפייה בסרטון</span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 text-center text-xs text-[color:var(--shopli-warm-gray)]">
        צילום של{' '}
        <a className="underline" href={`https://www.youtube.com/shorts/${v.id}`} target="_blank" rel="noopener">{v.by} ביוטיוב</a>
        , {v.note}.
      </figcaption>
    </figure>
  );
}

export function PopcornPage({ children }: { children: React.ReactNode }) {
  return (
    <>
      <span aria-hidden="true" className="pop-progress" />
      <Header currentRegion="il" dir="rtl" />
      <main dir="rtl" className="min-h-screen overflow-x-clip" style={{ fontFamily: 'var(--font-assistant), system-ui, sans-serif' }}>
        <div className="mx-auto max-w-5xl px-4 pt-5 pb-16 sm:px-6">{children}</div>
      </main>
    </>
  );
}
