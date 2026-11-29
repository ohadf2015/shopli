import { useEffect, useState } from 'react';
import RailCard, { type RailCardItem } from './RailCard';
import type { HomeCard } from '../lib/home-markdown';
import { markNotForMe, personalOrder, readNotForMe, readViewed, type NotForMe, type ViewedItem } from '../lib/recently-viewed';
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

type Item = RailCardItem & { kind: 'similar' | 'diversity' };

interface SimilarEntry {
  product: { id: string; title: string; price: number; imageUrl: string; category: string; discount?: string };
}

const short = (t: string) => (t.length > 42 ? `${t.slice(0, 40).trimEnd()}…` : t);

function fromViewed(v: ViewedItem): RailCardItem {
  return { productId: v.id, title: v.title, imageUrl: v.imageUrl, price: v.price, why: '', stars: 0, category: v.category };
}

function fromSimilar({ product: p }: SimilarEntry): Item {
  const pct = parseInt(String(p.discount || ''), 10) || 0;
  return {
    productId: String(p.id),
    title: p.title,
    imageUrl: p.imageUrl,
    price: p.price,
    why: '',
    stars: 0,
    category: p.category,
    ...(pct >= 10 ? { badge: `−${pct}%`, tone: 'drop' as const, dropPct: pct } : {}),
    kind: 'similar',
  };
}

export default function PersonalRails({ region, lang, rtl, sym, pool }: { region: string; lang?: string; rtl: boolean; sym: string; pool: HomeCard[] }) {
  const t = COPY[lang || 'en'] || COPY.en;
  const [viewed, setViewed] = useState<ViewedItem[]>([]);
  const [nfm, setNfm] = useState<NotForMe>({ ids: [], categories: {} });
  const [similar, setSimilar] = useState<Item[]>([]);

  useEffect(() => {
    const v = readViewed(region);
    setViewed(v);
    setNfm(readNotForMe(region));
    if (!v.length) return;
    const ctrl = new AbortController();
    fetch(`/api/products/similar?region=${encodeURIComponent(region)}&id=${encodeURIComponent(v[0].id)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => setSimilar(Array.isArray(body?.results) ? body.results.map(fromSimilar) : []))
      .catch(() => {});
    return () => ctrl.abort();
  }, [region]);

  if (!viewed.length) return null;
  const source = viewed[0];
  const viewedIds = new Set(viewed.map((v) => v.id));
  const recent = personalOrder(viewed.map(fromViewed), new Set(), nfm).slice(0, RAIL_SIZE);

  const close = personalOrder(similar, viewedIds, nfm).slice(0, RAIL_SIZE - 1);
  const taken = new Set([...viewedIds, ...close.map((c) => c.productId)]);
  const fresh = personalOrder<Item>(pool.map((c) => ({ ...c, kind: 'diversity' })), taken, nfm)[0];
  const because = close.length && fresh ? [...close.slice(0, 3), fresh, ...close.slice(3)] : close;

  const hide = (c: RailCardItem, surface: 'recent' | 'because') => () => {
    setNfm(markNotForMe(region, c.productId, c.category || ''));
    trackNotForMeClick({ region, product_id: c.productId, category: c.category || '', surface });
  };

  const rail = (id: string, title: string, items: RailCardItem[], surface: 'recent' | 'because', onPick: (c: RailCardItem, rank: number) => void) =>
    items.length ? (
      <section aria-labelledby={id} className="flex flex-col gap-3">
        <h2 id={id} className="text-xl sm:text-2xl font-bold m-0">
          {title}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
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
      {rail('because-viewed', t.because(short(source.title)), because, 'because', (c, rank) =>
        trackBecauseViewedClick({
          region,
          product_id: c.productId,
          source_product_id: source.id,
          category: c.category || '',
          rank,
          pick_kind: (c as Item).kind,
        })
      )}
    </>
  );
}
