import { useEffect, useRef } from 'react';
import ProductCard from './ProductCard';
import { trackRails } from '../lib/rail-beacon';
import type { Recommendation, RecommendTier } from '../lib/recommend';

interface Props {
  region: string;
  tier: RecommendTier;
  items: Recommendation[];
  heading: string;
  currencySymbol: string;
  rtl: boolean;
  lang: string;
}

export default function PdpRail({ region, tier, items, heading, currencySymbol, rtl, lang }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => (ref.current ? trackRails(ref.current, region) : undefined), [region, items]);
  if (!items.length) return null;
  return (
    <section ref={ref} className="mt-10 fade-in" aria-labelledby="pdp-rail">
      <h2 id="pdp-rail" className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
        {heading}
      </h2>
      <div className="relative grid grid-flow-col auto-cols-[10rem] sm:auto-cols-[12rem] gap-3 sm:gap-4 overflow-x-auto pb-1">
        {items.map((p) => (
          <ProductCard
            key={p.productId}
            product={{
              id: p.productId,
              title: p.title,
              price: p.price ?? 0,
              currency: p.currency,
              imageUrl: p.imageUrl,
              rating: p.rating,
              volume: p.volume,
            }}
            currencySymbol={currencySymbol}
            rtl={rtl}
            locale={lang}
            region={region}
            category={p.category}
            rail={`pdp_${tier}`}
          />
        ))}
      </div>
    </section>
  );
}
