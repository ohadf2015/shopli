import { useEffect, useState } from 'react';
import type { FeedCard } from './feed';

const held = new Map<string, FeedCard[]>();

/** What sells fastest in a region today, from the home page's own feed; null while asked, [] when there is none. */
export function usePopular(region: string, wanted = true): FeedCard[] | null {
  const [cards, setCards] = useState<FeedCard[] | null>(held.get(region) ?? null);
  useEffect(() => {
    if (!wanted) return;
    const have = held.get(region);
    if (have) return setCards(have);
    const gone = new AbortController();
    fetch(`/api/feed?region=${encodeURIComponent(region)}&chip=fast&offset=0&count=12`, { signal: gone.signal })
      .then((r) => r.json())
      .then((body) => {
        const found: FeedCard[] = Array.isArray(body?.cards) ? body.cards : [];
        if (found.length) held.set(region, found);
        setCards(found);
      })
      .catch(() => {
        if (!gone.signal.aborted) setCards([]);
      });
    return () => gone.abort();
  }, [region, wanted]);
  return cards;
}
