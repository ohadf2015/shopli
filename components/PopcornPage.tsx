import { useEffect, useState } from 'react';
import Header from './Header';
import { popcornCopy } from '../lib/popcorn-copy';
import { getRegion } from '../lib/regions';

/** Real clips by other creators. `start` skips ahead on the first play so the puffing arrives sooner. */
const VIDEOS = {
  puff: { id: 'IuczsFvY7k0', start: 8, by: '@eyeinspired' },
  howto: { id: '35lWn9Uiebg', start: 0, by: 'Craft Chutney' },
};

/** Listings whose seller photo shows the same box as the how-to clip, checked by eye. */
const SAME_BOX = ['1005013386506029', '3256813200191277'];

/** The still shows until the player loads, and stays under reduced motion until asked. */
export function DemoVideo({ clip, lang, setId }: { clip: keyof typeof VIDEOS; lang: string; setId?: string }) {
  const v = VIDEOS[clip];
  const t = popcornCopy(lang).video;
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlay(true);
  }, []);
  return (
    <figure className="m-0 mx-auto w-full max-w-[320px]">
      <div className="pop-tilt relative aspect-[9/16] overflow-hidden rounded-[2rem] border-4 border-[color:var(--shopli-ink)] bg-[color:var(--shopli-ink)] shadow-[var(--shopli-shadow-hover)]">
        {play ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&mute=1&loop=1&playlist=${v.id}&start=${v.start}&playsinline=1&rel=0&controls=0&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0`} title={t[clip].title} loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full [@media(hover:hover)]:pointer-events-none" />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="absolute inset-0 h-full w-full">
            <img src="/popcorn/hero.webp" alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-x-6 bottom-6 rounded-xl bg-white py-3 font-bold">{t.watch}</span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 text-center text-xs text-[color:var(--shopli-warm-gray)]">
        {t.by}{' '}
        <a className="underline" href={`https://www.youtube.com/shorts/${v.id}`} target="_blank" rel="noopener">{v.by} {t.onYouTube}</a>
        , {clip === 'howto' && !SAME_BOX.includes(setId || '') ? t.howto.otherNote : t[clip].note}.
      </figcaption>
    </figure>
  );
}

export function PopcornPage({ region, children }: { region: string; children: React.ReactNode }) {
  const { direction, lang } = getRegion(region);
  return (
    <>
      <span aria-hidden="true" className="pop-progress" />
      <Header currentRegion={region} dir={direction} />
      <main dir={direction} lang={lang} className="min-h-screen overflow-x-clip" style={{ fontFamily: direction === 'rtl' ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}>
        <div className="mx-auto max-w-5xl px-4 pt-5 pb-16 sm:px-6">{children}</div>
      </main>
    </>
  );
}
