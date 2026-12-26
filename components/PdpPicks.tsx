import { useEffect, useMemo, useRef, useState } from 'react';
import RailCard from './RailCard';
import type { PdpPickSets } from '../lib/recommend';
import { MIN_ROW, nextSurprise, personalize, pickCard, picksCopy, rememberVia, type PickCard, type PickRow } from '../lib/pdp-picks';
import { readNotForMe, readViewed, type NotForMe, type ViewedItem } from '../lib/recently-viewed';
import { trackRails } from '../lib/rail-beacon';
import { needsSamePath, returnShown, useReturnAway } from '../lib/return-visit';
import { trackPdpPickClick, trackPdpPicksView, trackSurpriseReveal } from '../lib/analytics';

interface Props {
  region: string;
  lang: string;
  rtl: boolean;
  sym: string;
  source: { id: string; price: number; currency: string };
  picks: PdpPickSets;
  /** Phone copy sits under the price check; desktop copy under the whole product. */
  layout: 'phone' | 'desktop';
}

const ROW_CARDS = 3;
const NONE: NotForMe = { ids: [], categories: {} };

/** Whether the page has enough picks to show this section instead of the plain rail. */
export function hasPdpPicks(picks: PdpPickSets | null | undefined): picks is PdpPickSets {
  return !!picks && (picks.instead.length >= MIN_ROW || picks.with.length >= MIN_ROW);
}

export default function PdpPicks({ region, lang, rtl, sym, source, picks, layout }: Props) {
  const t = picksCopy(lang);
  const ref = useRef<HTMLElement>(null);
  const cards = useMemo(() => {
    const make = (row: Exclude<PickRow, 'return'>) => picks[row].map((r) => pickCard(r, source, sym, lang, row)).filter((c): c is PickCard => !!c);
    return { instead: make('instead'), with: make('with'), surprise: make('surprise') };
  }, [picks, source, sym, lang]);

  const [viewed, setViewed] = useState<ViewedItem[]>([]);
  const [nfm, setNfm] = useState<NotForMe>(NONE);
  const [shown, setShown] = useState<PickCard[]>([]);
  useEffect(() => {
    setViewed(readViewed(region));
    setNfm(readNotForMe(region));
    setShown([]);
  }, [region, source.id]);

  const away = useReturnAway(source.id);
  // Listings already offered in the return section are not offered again further down.
  const inReturn = new Set(away != null ? returnShown(personalize(cards.instead, [], nfm, source.id), MIN_ROW, lang).map((c) => c.productId) : []);
  const personalized = viewed.some((v) => v.id !== source.id);
  const instead = personalize(cards.instead.filter((c) => !inReturn.has(c.productId) && (!needsSamePath(lang) || c.samePath)), viewed, nfm, source.id);
  const others = personalize(cards.with, viewed, nfm, source.id);
  const showInstead = instead.length >= MIN_ROW;
  const showWith = others.length >= MIN_ROW;
  const pool = cards.surprise.filter((c) => !instead.some((x) => x.productId === c.productId) && !others.some((x) => x.productId === c.productId));
  const single = !(showInstead && showWith);
  const per = single ? ROW_CARDS + 2 : ROW_CARDS;
  // The surprise card takes the last place in the second row, or in the only one.
  const withCount = single ? per : per - 1;

  useEffect(() => (ref.current ? trackRails(ref.current, region) : undefined), [region, source.id]);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        trackPdpPicksView({
          region,
          product_id: source.id,
          instead: showInstead ? Math.min(instead.length, per) : 0,
          with: showWith ? Math.min(others.length, withCount) : 0,
          surprise: pool.length,
          personalized,
        });
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => io.disconnect();
    // Once per product page; the counts at that moment are what the visitor saw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, source.id]);

  const open = (row: PickRow, c: PickCard, rank: number) => () => {
    rememberVia(c.productId, row);
    trackPdpPickClick({ region, product_id: c.productId, source_product_id: source.id, row, rank, reason: c.reason, personalized });
  };

  const reveal = () => {
    const next = nextSurprise(pool, shown.map((s) => s.productId), viewed, nfm, source.id, Math.random());
    if (!next) return;
    setShown((s) => [...s, next]);
    trackSurpriseReveal({ region, source_product_id: source.id, product_id: next.productId, n: shown.length + 1 });
  };
  const current = shown[shown.length - 1];

  // Phones scroll a row sideways; desktop shows the whole row, so no scrollbar sits under it.
  const rowClass =
    layout === 'phone'
      ? 'grid grid-flow-col auto-cols-[9.5rem] gap-3 items-start overflow-x-auto overscroll-x-contain pb-1'
      : `grid ${single ? 'grid-cols-6' : 'grid-cols-3'} gap-3 items-start`;
  // The wrapper keeps each card at its own height, so the order line sits under the price, not at the row's foot.
  const item = (row: PickRow, c: PickCard, i: number, badge?: string) => (
    <div key={c.productId}>
      <RailCard c={{ ...c, badge }} region={region} sym={sym} rtl={rtl} rail={`pdp_${row}`} onClick={open(row, c, i + 1)} />
    </div>
  );

  const surprise = pool.length ? (
    current ? (
      <div key="surprise" className="flex flex-col gap-2">
        {item('surprise', current, shown.length - 1, t.badge)}
        <button
          type="button"
          onClick={reveal}
          className="rounded-full text-sm font-medium px-3 min-h-[44px]"
          style={{ border: '1px solid var(--shopli-ink)', color: 'var(--shopli-ink)', background: 'transparent' }}
        >
          {t.another}
        </button>
      </div>
    ) : (
      <button
        key="surprise"
        type="button"
        onClick={reveal}
        className="flex flex-col justify-between items-start text-start rounded-xl p-4 min-h-[15rem]"
        style={{ background: 'var(--shopli-ink)', color: 'var(--shopli-on-ink)' }}
      >
        <span className="text-sm font-semibold">{t.surprise}</span>
        <span className="text-xl font-bold leading-tight">{t.surpriseLine}</span>
        <span aria-hidden="true" className="text-2xl leading-none">
          {rtl ? '←' : '→'}
        </span>
      </button>
    )
  ) : null;

  const block = (id: string, title: string, children: React.ReactNode, note?: string) => (
    <div className="flex flex-col gap-3 min-w-0">
      <h2 id={id} className="text-xl sm:text-2xl font-bold m-0" style={{ color: 'var(--shopli-ink)' }}>
        {title}
      </h2>
      {note && (
        <p className="text-sm m-0" style={{ color: 'var(--shopli-warm-gray)' }}>
          {note}
        </p>
      )}
      <div className={rowClass}>{children}</div>
    </div>
  );

  const idp = `pdp-picks-${layout}`;
  if (!showInstead && !showWith) return null;
  return (
    <section
      ref={ref}
      aria-labelledby={showInstead ? `${idp}-instead` : `${idp}-with`}
      className={layout === 'phone' ? 'md:hidden flex flex-col gap-6 mb-6' : `hidden md:grid gap-8 mt-12 ${single ? '' : 'md:grid-cols-2'}`}
    >
      {showInstead && block(`${idp}-instead`, t.instead, [...instead.slice(0, per).map((c, i) => item('instead', c, i)), ...(showWith ? [] : [surprise])], t.insteadNote)}
      {showWith && block(`${idp}-with`, t.with, [...others.slice(0, withCount).map((c, i) => item('with', c, i)), surprise])}
    </section>
  );
}
