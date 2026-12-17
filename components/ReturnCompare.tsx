import { useEffect, useMemo, useRef, useState } from 'react';
import RailCard from './RailCard';
import type { PdpPickSets } from '../lib/recommend';
import { MIN_ROW, personalize, pickCard, picksCopy, rememberVia, type PickCard } from '../lib/pdp-picks';
import { readNotForMe } from '../lib/recently-viewed';
import { clearOut, markOut, returnShown, useReturnAway } from '../lib/return-visit';
import { trackPdpPickClick, trackReturnView } from '../lib/analytics';

interface Props {
  region: string;
  lang: string;
  rtl: boolean;
  sym: string;
  source: { id: string; price: number; currency: string };
  picks: PdpPickSets;
}

/** Shown in place, only to someone who left for AliExpress from this page and came back. */
export default function ReturnCompare({ region, lang, rtl, sym, source, picks }: Props) {
  const t = picksCopy(lang);
  const ref = useRef<HTMLElement>(null);
  const awayMs = useReturnAway(source.id);
  const [hidden, setHidden] = useState(false);

  const cards = useMemo(
    () => picks.instead.map((r) => pickCard(r, source, sym, lang, 'instead')).filter((c): c is PickCard => !!c),
    [picks, source, sym, lang]
  );

  useEffect(() => {
    setHidden(false);
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('a[data-cta^="pdp_"]')) markOut(source.id);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [source.id]);

  const shown = useMemo(() => {
    if (awayMs == null) return [];
    return returnShown(personalize(cards, [], readNotForMe(region), source.id), MIN_ROW, lang);
  }, [awayMs, cards, region, source.id, lang]);
  const open = !hidden && shown.length > 0;

  useEffect(() => {
    if (!open || awayMs == null) return;
    trackReturnView({ region, product_id: source.id, away_s: Math.round(awayMs / 1000), cards: shown.length });
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight - 120) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    }
  }, [open]);

  if (!open) return null;
  return (
    <section
      ref={ref}
      aria-labelledby="pdp-return-title"
      aria-live="polite"
      className="fade-in rounded-2xl p-4 mb-6 flex flex-col gap-3"
      style={{ border: '2px solid var(--shopli-ink)', background: 'var(--shopli-cream, transparent)' }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="pdp-return-title" className="text-xl font-bold m-0" style={{ color: 'var(--shopli-ink)' }}>
            {t.back}
          </h2>
          <p className="text-sm m-0 mt-1" style={{ color: 'var(--shopli-warm-gray)' }}>
            {t.backLine}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setHidden(true);
            clearOut();
          }}
          className="text-sm underline min-h-[44px] px-2 shrink-0"
          style={{ color: 'var(--shopli-warm-gray)' }}
        >
          {t.hide}
        </button>
      </div>
      <div className="grid grid-flow-col auto-cols-[9.5rem] md:grid-flow-row md:grid-cols-3 md:auto-cols-auto gap-3 items-start overflow-x-auto overscroll-x-contain pb-1">
        {shown.map((c, i) => (
          <div key={c.productId} className="flex flex-col">
            <RailCard
              c={c}
              region={region}
              sym={sym}
              rtl={rtl}
              rail="pdp_return"
              buy
              onClick={() => {
                rememberVia(c.productId, 'return');
                trackPdpPickClick({ region, product_id: c.productId, source_product_id: source.id, row: 'return', rank: i + 1, reason: c.reason, personalized: false });
              }}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
