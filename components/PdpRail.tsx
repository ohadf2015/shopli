import { useEffect, useRef, useState } from 'react';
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

  // Cards whose stored price was too old to show get today's price once the rail is on screen.
  const [fresh, setFresh] = useState<Record<string, number>>({});
  useEffect(() => {
    const el = ref.current;
    const stale = items.filter((p) => p.price == null);
    if (!el || !stale.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      for (let i = 0; i < stale.length; i += 4) {
        const chunk = stale.slice(i, i + 4);
        fetch(`/api/products/by-ids?region=${region}&ids=${chunk.map((p) => p.productId).join(',')}`)
          .then((r) => r.json())
          .then((d: { products?: { id: string; price: number; currency: string }[] }) => {
            const found = (d.products || []).filter(
              (f) => f.price > 0 && chunk.some((p) => p.productId === String(f.id) && p.currency === f.currency)
            );
            if (found.length) setFresh((prev) => ({ ...prev, ...Object.fromEntries(found.map((f) => [String(f.id), f.price])) }));
          })
          .catch(() => {});
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [region, items]);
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
              price: p.price ?? fresh[p.productId] ?? 0,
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
