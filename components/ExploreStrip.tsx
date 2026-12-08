import { useEffect, useRef } from 'react';
import RailCard from './RailCard';
import Icon from './icons';
import { trackRails } from '../lib/rail-beacon';
import { exploreCopy, type ExploreStrip as Strip } from '../lib/explore-strip';

interface Props {
  strip: Strip;
  region: string;
  currencySymbol: string;
  rtl: boolean;
  lang: string;
}

/**
 * A swipeable row of similar products straight under the buy button. Every card
 * opens its Shopli page, and its "view deal" button leaves through /api/go, so
 * the exit is credited like any other card's.
 */
export default function ExploreStrip({ strip, region, currencySymbol, rtl, lang }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => (ref.current ? trackRails(ref.current, region) : undefined), [region, strip]);
  const t = exploreCopy(lang);
  return (
    <section ref={ref} className="explore-strip mb-6" aria-labelledby="explore-strip-h">
      <div className="flex items-baseline justify-between gap-3 mb-2">
        <h2 id="explore-strip-h" className="text-base font-bold" style={{ color: 'var(--shopli-navy)' }}>
          {t.heading}
        </h2>
        {strip.nextId && (
          <a
            href={`/${region}/product/${encodeURIComponent(strip.nextId)}`}
            data-cta="pdp_explore_next"
            className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap hover:underline"
            style={{ color: 'var(--shopli-orange-text)' }}
          >
            {t.next}
            <Icon name={rtl ? 'chevron-left' : 'chevron-right'} size={14} />
          </a>
        )}
      </div>
      <ul className="explore-strip-row list-none m-0 p-0">
        {strip.cards.map((c) => (
          <li key={c.productId} className="explore-strip-item">
            <RailCard c={c} region={region} sym={currencySymbol} rtl={rtl} rail="pdp_explore" buy />
          </li>
        ))}
      </ul>
    </section>
  );
}
