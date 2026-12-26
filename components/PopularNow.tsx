import { deckPath } from '../lib/deck-nav';
import { searchBoxCopy } from '../lib/search-copy';
import { usePopular } from '../lib/usePopular';
import RailCard from './RailCard';
import Icon from './icons';

const CARDS = 8;

/** What sells fastest in the region today, where a search has nothing of its own to show. */
export default function PopularNow({ region, lang, symbol, rtl }: { region: string; lang: string; symbol: string; rtl: boolean }) {
  const cards = usePopular(region);
  const text = searchBoxCopy(lang);
  if (cards && !cards.length) return null;
  return (
    <section aria-labelledby="popular-now" className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 id="popular-now" className="text-xl font-bold m-0">
          {text.popular}
        </h2>
        <a href={deckPath(region)} className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold underline underline-offset-4" style={{ color: 'var(--shopli-ink)' }}>
          <Icon name="flash" size={16} />
          {text.surprise}
        </a>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4" aria-busy={!cards}>
        {cards
          ? cards.slice(0, cards.length >= CARDS ? CARDS : 4).map((c) => <RailCard key={c.productId} c={c} region={region} sym={symbol} rtl={rtl} rail="search_popular" buy />)
          : Array.from({ length: 4 }, (_, i) => <div key={i} aria-hidden className="shop-tile animate-pulse" style={{ background: 'var(--shopli-line)', opacity: 0.5 }} />)}
      </div>
    </section>
  );
}
