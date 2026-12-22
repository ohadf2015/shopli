import Link from 'next/link';
import { useEffect, useRef } from 'react';
import type { Closest } from '../lib/closest';
import { closestCopy } from '../lib/closest-copy';
import { trackRails } from '../lib/rail-beacon';
import { getRegion } from '../lib/regions';
import RailCard from './RailCard';

/** What a guide without a pick offers instead, saying plainly that it is not one. */
export default function ClosestProducts({ region, closest, none, affiliate, compact = false }: { region: string; closest: Closest | null; none: string; affiliate?: string; compact?: boolean }) {
  const config = getRegion(region);
  const t = closestCopy(config.lang);
  const list = useRef<HTMLUListElement>(null);
  const cards = closest?.cards.slice(0, compact ? 2 : undefined) ?? [];
  useEffect(() => (list.current ? trackRails(list.current, region) : undefined), [region, cards.length]);
  return (
    <div>
      <p className={compact ? 'text-sm' : 'max-w-3xl rounded-2xl border border-[color:var(--shopli-line)] bg-white p-5'}>{closest ? t[closest.mode].note : none}</p>
      {cards.length > 0 && (
        <ul ref={list} className={`mt-4 grid list-none grid-cols-2 gap-3 p-0 ${compact ? '' : 'md:grid-cols-4'}`}>
          {cards.map((c) => (
            <li key={c.productId}>
              <RailCard c={c} region={region} sym={config.currencySymbol} rtl={config.direction === 'rtl'} rail="guide_closest" buy />
            </li>
          ))}
        </ul>
      )}
      {affiliate && cards.length > 0 && <p className="mt-3 text-xs text-[color:var(--shopli-warm-gray)]">{affiliate}</p>}
      <p className="mt-4"><Link href={`/${region}/trending`} className="font-semibold underline">{t.all}</Link></p>
    </div>
  );
}
