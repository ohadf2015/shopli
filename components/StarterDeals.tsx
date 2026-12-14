import { useEffect, useRef, useState } from 'react';
import RailCard from './RailCard';
import { trackRails } from '../lib/rail-beacon';
import { starterCopy } from '../lib/starter-deals';
import type { HomeCard } from '../lib/home-markdown';

interface Props {
  region: string;
  lang: string;
  sym: string;
  rtl: boolean;
  /** Which empty page this sits on, to keep its exits apart from the other cards. */
  rail: string;
}

/** Today's picks under an empty page. Read from a cached endpoint that checks the prices, and only once the empty state is on screen. */
export default function StarterDeals({ region, lang, sym, rtl, rail }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [cards, setCards] = useState<HomeCard[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/products/starter?region=${encodeURIComponent(region)}`)
      .then((r) => r.json())
      .then((d: { cards?: HomeCard[] }) => {
        if (!cancelled && Array.isArray(d?.cards)) setCards(d.cards);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [region]);
  useEffect(() => (ref.current ? trackRails(ref.current, region) : undefined), [region, cards]);
  if (!cards.length) return null;
  const t = starterCopy(lang);
  return (
    <section ref={ref} className="mt-10" aria-labelledby={`${rail}-h`}>
      <h2 id={`${rail}-h`} className="text-lg font-bold mb-1" style={{ color: 'var(--shopli-navy)' }}>
        {t.heading}
      </h2>
      <p className="text-sm mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>{t.sub}</p>
      <ul className="grid grid-cols-2 md:grid-cols-4 gap-3 list-none m-0 p-0">
        {cards.map((c) => (
          <li key={c.productId}>
            <RailCard c={c} region={region} sym={sym} rtl={rtl} rail={rail} buy />
          </li>
        ))}
      </ul>
      <p className="text-xs mt-3" style={{ color: 'var(--shopli-warm-gray)' }}>{t.note}</p>
    </section>
  );
}
