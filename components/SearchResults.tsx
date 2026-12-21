import { useEffect, useRef, useState } from 'react';
import { trackSearchResultsViewed } from '../lib/analytics';
import { CHEAPER_COPY } from '../lib/cheaper-listing-copy';
import { cheapestOf } from '../lib/listing-id';
import { fill, searchBoxCopy } from '../lib/search-copy';
import { applyFilters, filterChoices, FILTER_COPY, NO_FILTERS } from '../lib/search-filters';
import type { SearchCard } from '../lib/search-live';
import { mergeLive, type LiveResults, type StoreHit } from '../lib/search-results';
import { sortProducts, type SortKey } from '../lib/sort-products';
import FilterBar from './FilterBar';
import Icon from './icons';
import ProductCard from './ProductCard';
import SortBar from './SortBar';
import StoreOffers from './StoreOffers';

type Live = 'asking' | 'answered' | 'failed';

/** Two rows on a desktop, four on a phone: what the page holds before another store's band. */
const LEAD = 8;

interface Props {
  region: string;
  query: string;
  /** Products from our own records, already on the page when it opens. */
  recorded: SearchCard[];
  offers: StoreHit[];
  /** True when the server already asked AliExpress. */
  settled: boolean;
  symbol: string;
  rtl: boolean;
  lang: string;
  copy: { results: string; none: string; tryAnother: string; browse: string };
}

/** Our own matches at once, then AliExpress's after them. Cards already on screen stay where they are. */
export default function SearchResults({ region, query, recorded, offers, settled, symbol, rtl, lang, copy }: Props) {
  const [products, setProducts] = useState(recorded);
  const [live, setLive] = useState<Live>(settled ? 'answered' : 'asking');
  const [sort, setSort] = useState<SortKey>('default');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [attempt, setAttempt] = useState(0);
  const text = searchBoxCopy(lang);
  const asking = live === 'asking';

  useEffect(() => {
    if (settled) return;
    const gone = new AbortController();
    setLive('asking');
    fetch(`/api/search/live?region=${region}&q=${encodeURIComponent(query)}`, { signal: gone.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((found: LiveResults<SearchCard>) => {
        setProducts((shown) => mergeLive(shown, found));
        setLive(found.ok ? 'answered' : 'failed');
      })
      .catch(() => {
        if (!gone.signal.aborted) setLive('failed');
      });
    return () => gone.abort();
  }, [region, query, settled, attempt]);

  const view = useRef({ sent: false, live, count: products.length });
  view.current = { ...view.current, live, count: products.length };
  const report = useRef(() => {});
  report.current = () => {
    if (view.current.sent) return;
    view.current.sent = true;
    trackSearchResultsViewed({
      region,
      results_count: view.current.count,
      recorded_count: recorded.length,
      store_count: offers.length,
      live: view.current.live === 'asking' ? 'left_before' : view.current.live,
      query_length: query.length,
    });
  };
  useEffect(() => {
    if (!asking) report.current();
  }, [asking]);
  useEffect(() => {
    const leave = () => report.current();
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, []);

  const filtered = applyFilters(products, filters);
  const cards = sortProducts(filtered, sort);
  const filterText = FILTER_COPY[lang] || FILTER_COPY.en;
  const listings = (CHEAPER_COPY[lang] || CHEAPER_COPY.en).cheapestOf;
  // Places held for AliExpress's answer, so it fills the page instead of pushing it.
  const waiting = asking ? Math.max(4, LEAD - cards.length) : 0;
  const card = (p: SearchCard) => (
    <ProductCard key={p.id} product={p} currencySymbol={symbol} rtl={rtl} locale={lang} region={region} category="search" showCompareLink note={cheapestOf(p) ? listings(cheapestOf(p)) : undefined} />
  );
  const held = (n: number) =>
    Array.from({ length: n }, (_, i) => (
      <div key={`wait${i}`} aria-hidden className="flex flex-col gap-3">
        <div className="shop-tile" style={{ background: 'var(--shopli-line)', opacity: 0.5 }} />
        <div className="h-3 rounded w-4/5" style={{ background: 'var(--shopli-line)' }} />
        <div className="h-3 rounded w-2/5 mb-16" style={{ background: 'var(--shopli-line)' }} />
      </div>
    ));
  const inLead = Math.min(waiting, Math.max(0, LEAD - cards.length));
  const empty = !asking && !products.length;
  const narrowed = filtered.length < products.length;
  const clear = (
    <button type="button" onClick={() => setFilters(NO_FILTERS)} className="font-semibold underline underline-offset-2 min-h-[44px]" style={{ color: 'var(--shopli-ink)' }}>
      {filterText.clear}
    </button>
  );
  const again = (
    <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-semibold underline underline-offset-2 min-h-[44px]" style={{ color: 'var(--shopli-ink)' }}>
      {text.retry}
    </button>
  );

  return (
    <div className="min-h-[100vh]">
      <p className="text-sm mb-4 flex flex-wrap items-center gap-x-3 min-h-[1.25rem]" style={{ color: 'var(--shopli-warm-gray)' }} role="status">
        {asking ? (
          <span>{text.checking}</span>
        ) : (
          !empty && <span>{fill(copy.results, { n: products.length, q: query })}</span>
        )}
        {narrowed && (
          <>
            <span>{fill(filterText.shown, { n: filtered.length, m: products.length })}</span>
            {clear}
          </>
        )}
        {live === 'failed' && !empty && (
          <>
            <span>{text.partial}</span>
            {again}
          </>
        )}
      </p>

      {/* Keeps its place once shown, so a short answer does not pull the first row up. */}
      {(!settled || products.length > 1) && (
        <div className={asking || products.length > 1 ? '' : 'invisible'}>
          <SortBar value={sort} onChange={setSort} lang={lang} />
          <FilterBar choices={filterChoices(products, filters)} value={filters} onChange={setFilters} symbol={symbol} lang={lang} />
        </div>
      )}

      {!empty && !asking && !cards.length && <p className="py-10 text-center text-sm" style={{ color: 'var(--shopli-navy)' }}>{filterText.none}</p>}

      {!empty && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4" aria-busy={asking}>
          {cards.slice(0, LEAD).map(card)}
          {held(inLead)}
          {/* With held places above it the band could still move up, so it waits for them to be filled. */}
          {!inLead && <StoreOffers offers={offers} region={region} lang={lang} symbol={symbol} rtl={rtl} />}
          {cards.slice(LEAD).map(card)}
          {held(waiting - inLead)}
        </div>
      )}

      {empty && (
        <>
          <div className="text-center py-16 px-4 rounded-xl border border-dashed border-[#141414] bg-[#FFF4E4]/50">
            <Icon name="search" size={32} className="mx-auto mb-3 opacity-40" />
            <p className="font-semibold mb-1" style={{ color: 'var(--shopli-navy)' }}>
              {live === 'failed' ? text.noAnswer : copy.none}
            </p>
            {live === 'failed' ? (
              again
            ) : (
              <>
                <p className="text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {copy.tryAnother}
                </p>
                <a href={`/${region}#categories`} className="inline-block mt-4 text-sm font-semibold" style={{ color: 'var(--shopli-orange-text)' }}>
                  {copy.browse}
                </a>
              </>
            )}
          </div>
          <StoreOffers offers={offers} region={region} lang={lang} symbol={symbol} rtl={rtl} />
        </>
      )}
    </div>
  );
}
