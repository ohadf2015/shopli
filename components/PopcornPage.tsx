import { useEffect, useState } from 'react';
import Header from './Header';

const VIDEO_ID = '35lWn9Uiebg';

/** A creator's real demo of the same boxed set. The still shows until it loads, and stays under reduced motion until asked. */
export function DemoVideo() {
  const [src, setSrc] = useState('');
  const embed = `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&mute=1&loop=1&playlist=${VIDEO_ID}&playsinline=1&rel=0`;
  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setSrc(embed);
  }, [embed]);
  return (
    <figure className="m-0 mx-auto w-full max-w-[300px]">
      <div className="pop-tilt relative aspect-[9/16] overflow-hidden rounded-[2rem] border-4 border-[color:var(--shopli-ink)] bg-[color:var(--shopli-ink)] shadow-[var(--shopli-shadow-hover)]">
        {src ? (
          <iframe src={src} title="סרטון: ציור בעטי פופקורן וחימום במייבש שיער" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full" />
        ) : (
          <button type="button" onClick={() => setSrc(embed)} className="absolute inset-0 h-full w-full">
            <img src="/popcorn/hero.webp" alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-x-6 bottom-6 rounded-xl bg-white py-3 font-bold">לצפייה בסרטון</span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 text-center text-xs text-[color:var(--shopli-warm-gray)]">
        צילום אמיתי של{' '}
        <a className="underline" href={`https://www.youtube.com/shorts/${VIDEO_ID}`} target="_blank" rel="noopener">Craft Chutney ביוטיוב</a>
        , עם אריזה כמו של הסטים האלה. לא אנחנו צילמנו.
      </figcaption>
    </figure>
  );
}

export function PopcornPage({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header currentRegion="il" dir="rtl" />
      <main dir="rtl" className="min-h-screen overflow-x-clip" style={{ fontFamily: 'var(--font-assistant), system-ui, sans-serif' }}>
        <div className="mx-auto max-w-5xl px-4 pt-5 pb-16 sm:px-6">{children}</div>
      </main>
    </>
  );
}
