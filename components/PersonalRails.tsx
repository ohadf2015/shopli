import { useEffect, useState } from 'react';
import RailCard, { type RailCardItem } from './RailCard';
import type { HomeCard } from '../lib/home-markdown';
import { becauseRail, becauseSource, forgetViewed, markNotForMe, personalOrder, readNotForMe, readViewed, type NotForMe, type ViewedItem } from '../lib/recently-viewed';
import { trackBecauseViewedClick, trackNotForMeClick, trackRecentlyViewedClick } from '../lib/analytics';

const COPY: Record<string, { recent: string; because: (title: string) => string; notForMe: string }> = {
  en: { recent: 'Recently viewed', because: (t) => `Because you viewed ${t}`, notForMe: 'Not for me' },
  he: { recent: 'צפיתם לאחרונה', because: (t) => `כי צפיתם ב־${t}`, notForMe: 'לא בשבילי' },
  fr: { recent: 'Vus récemment', because: (t) => `Parce que vous avez regardé ${t}`, notForMe: 'Pas pour moi' },
  de: { recent: 'Zuletzt angesehen', because: (t) => `Weil du ${t} angesehen hast`, notForMe: 'Nicht für mich' },
  es: { recent: 'Vistos recientemente', because: (t) => `Porque viste ${t}`, notForMe: 'No es para mí' },
  it: { recent: 'Visti di recente', because: (t) => `Perché hai visto ${t}`, notForMe: 'Non fa per me' },
  ru: { recent: 'Вы недавно смотрели', because: (t) => `Потому что вы смотрели ${t}`, notForMe: 'Не интересно' },
};

const RAIL_SIZE = 8;
const ROW = 'relative grid grid-flow-col auto-cols-[10rem] sm:auto-cols-[12rem] gap-3 sm:gap-5 overflow-x-auto overflow-y-hidden overscroll-x-contain h-[18rem] sm:h-[20rem] pb-1';

interface SimilarEntry {
  product: { id: string; title: string; price: number; imageUrl: string; category: string; discount?: string };
}

const short = (t: string) => (t.length > 42 ? `${t.slice(0, 40).trimEnd()}…` : t);

function fromViewed(v: ViewedItem): RailCardItem {
  return { productId: v.id, title: v.title, imageUrl: v.imageUrl, price: v.price, why: '', stars: 0, category: v.category };
}

function fromSimilar({ product: p }: SimilarEntry): RailCardItem {
  return {
    productId: String(p.id),
    title: p.title,
    imageUrl: p.imageUrl,
    price: p.price,
    why: '',
    stars: 0,
    category: p.category,
  };
}

export default function PersonalRails({ region, lang, rtl, sym, pool }: { region: string; lang?: string; rtl: boolean; sym: string; pool: HomeCard[] }) {
  const t = COPY[lang || 'en'] || COPY.en;
  const [viewed, setViewed] = useState<ViewedItem[]>([]);
  const [nfm, setNfm] = useState<NotForMe>({ ids: [], categories: {} });
  const [source, setSource] = useState<ViewedItem | null>(null);
  const [similar, setSimilar] = useState<RailCardItem[] | null>(null);

  useEffect(() => {
    const v = readViewed(region);
    const hidden = readNotForMe(region);
    const src = becauseSource(v, hidden);
    setViewed(v);
    setNfm(hidden);
    setSource(src);
    if (!src) return;
    const ctrl = new AbortController();
    fetch(`/api/products/similar?region=${encodeURIComponent(region)}&id=${encodeURIComponent(src.id)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (body?.gone) {
          setViewed(forgetViewed(region, src.id));
          setSource(null);
        }
        setSimilar(Array.isArray(body?.results) ? body.results.map(fromSimilar) : []);
      })
      .catch(() => setSimilar([]));
    return () => ctrl.abort();
  }, [region]);

  if (!viewed.length) return null;
  const recent = personalOrder(viewed.map(fromViewed), new Set(), nfm).slice(0, RAIL_SIZE);
  const because = becauseRail<RailCardItem>(source, viewed, similar || [], pool, nfm, RAIL_SIZE);

  const hide = (c: RailCardItem, surface: 'recent' | 'because') => () => {
    setNfm(markNotForMe(region, c.productId, c.category || ''));
    trackNotForMeClick({ region, product_id: c.productId, category: c.category || '', surface });
  };

  const heading = (id: string, title: string) => (
    <h2 id={id} className="text-xl sm:text-2xl font-bold m-0">
      {title}
    </h2>
  );

  const rail = (id: string, title: string, items: RailCardItem[], surface: 'recent' | 'because', onPick: (c: RailCardItem, rank: number) => void) =>
    items.length ? (
      <section aria-labelledby={id} className="flex flex-col gap-3 rr-mask" data-gr-no-capture="">
        {heading(id, title)}
        <div className={ROW}>
          {items.map((c, i) => (
            <RailCard
              key={c.productId}
              c={c}
              region={region}
              sym={sym}
              rtl={rtl}
              rail={surface}
              onClick={() => onPick(c, i + 1)}
              hideLabel={t.notForMe}
              onHide={hide(c, surface)}
            />
          ))}
        </div>
      </section>
    ) : null;

  return (
    <>
      {rail('recently-viewed', t.recent, recent, 'recent', (c, rank) =>
        trackRecentlyViewedClick({ region, product_id: c.productId, category: c.category || '', rank })
      )}
      {source && similar === null && (
        <section aria-labelledby="because-viewed" aria-busy="true" className="flex flex-col gap-3 rr-mask" data-gr-no-capture="">
          {heading('because-viewed', t.because(short(source.title)))}
          <div className={ROW}>
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="rounded-xl animate-pulse" style={{ background: '#F1ECE4' }} />
            ))}
          </div>
        </section>
      )}
      {source &&
        rail('because-viewed', t.because(short(source.title)), because, 'because', (c, rank) =>
          trackBecauseViewedClick({
            region,
            product_id: c.productId,
            source_product_id: source.id,
            category: c.category || '',
            rank,
            pick_kind: (c as (typeof because)[number]).kind,
          })
        )}
    </>
  );
}
