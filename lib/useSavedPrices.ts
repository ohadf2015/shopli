import { useEffect, useState } from 'react';
import { chunkIds } from './chunk';
import { moveOf, notePrices, seenKey, type PriceMove } from './saved-prices';

/** The product page and this call read the same listing number, so a move is a real one. */
const PER_CALL = 4;
const MAX_ITEMS = 40;

export interface FreshPrice {
  price: number;
  currency: string;
  move: PriceMove | null;
}

/** Today's prices for the saved list, and how each moved since the last visit. Items with no answer are left out. */
export function useSavedPrices(ids: string[], region: string): Map<string, FreshPrice> {
  const [fresh, setFresh] = useState<Map<string, FreshPrice>>(new Map());
  const wanted = ids.filter((id) => /^\d{6,20}$/.test(id)).slice(0, MAX_ITEMS).join(',');
  useEffect(() => {
    if (!wanted) return;
    let left = false;
    Promise.all(
      chunkIds(wanted.split(','), PER_CALL).map((chunk) =>
        fetch(`/api/products/by-ids?ids=${chunk.join(',')}&region=${region}`)
          .then(async (r) => ((await r.json()).products ?? []) as Array<{ id: string; price: number; currency: string }>)
          .catch(() => [])
      )
    ).then((answers) => {
      if (left) return;
      const found = answers.flat().filter((p) => p.price > 0);
      const seen = notePrices(region, found);
      setFresh(new Map(found.map((p) => [p.id, { price: p.price, currency: p.currency, move: moveOf(seen[seenKey(region, p.id)]) }])));
    });
    return () => { left = true; };
  }, [wanted, region]);
  return fresh;
}
