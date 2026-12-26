import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { trackSearchResultsViewed, trackSearchSuggestionClick } from '../lib/analytics';
import { isGoodPrice } from '../lib/deal-tag';
import { dealLabel, fill, searchBoxCopy } from '../lib/search-copy';
import type { SearchCard } from '../lib/search-live';
import { hasWord, narrowWords, splitMentions } from '../lib/search-narrow';
import { mergeLive, type LiveResults, type StoreHit } from '../lib/search-results';
import { sortProducts, type SortKey } from '../lib/sort-products';
import Icon from './icons';
import PopularNow from './PopularNow';
import ProductCard from './ProductCard';
import SortBar from './SortBar';
import StoreOffers from './StoreOffers';

type Live = 'asking' | 'answered' | 'failed';

/** Two rows on a desktop, four on a phone: what the page holds before another store's band. */
const LEAD = 8;
const GOOD = '*';

interface Props {
  region: string;
  query: string;
  /** Products from our own records, already on the page when it opens. */
  recorded: SearchCard[];
  offers: StoreHit[];
  /** True when the server already asked AliExpress. */
  settled: boolean;
  /** True when `recorded` holds most of the words searched for, not all. */
  near: boolean;
  symbol: string;
  rtl: boolean;
  lang: string;
  copy: { results: string; none: string; tryAnother: string; browse: string };
}

/** Our own matches at once, then AliExpress's after them. Cards already on screen stay where they are. */
export default function SearchResults({ region, query, recorded, offers, settled, near: opensNear, symbol, rtl, lang, copy }: Props) {
  const [products, setProducts] = useState(recorded);
  const [live, setLive] = useState<Live>(settled ? 'answered' : 'asking');
  const [sort, setSort] = useState<SortKey>('default');
  const [attempt, setAttempt] = useState(0);
  const [near, setNear] = useState(opensNear);
  /** '' for everything, GOOD for the well priced ones, else a word the title has to hold. */
  const [only, setOnly] = useState('');
  const onlyLabel = useRef('');
  const text = searchBoxCopy(lang);
  const asking = live === 'asking';
  const [opened] = useState(() => new Set(recorded.map((p) => p.id)));

  useEffect(() => {
    if (settled) return;
    const gone = new AbortController();
    setLive('asking');
    fetch(`/api/search/live?region=${region}&q=${encodeURIComponent(query)}`, { signal: gone.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((found: LiveResults<SearchCard>) => {
        setProducts((shown) => mergeLive(shown, found));
        if (found.ok) setNear(!!found.near);
        setLive(found.ok ? 'answered' : 'failed');
      })
      .catch(() => {
        if (!gone.signal.aborted) setLive('failed');
      });
    return () => gone.abort();
  }, [region, query, settled, attempt]);

  const view = useRef({ sent: false, live, near, count: products.length });
  view.current = { ...view.current, live, near, count: products.length };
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
      near: view.current.near,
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

  // Taken from the thing searched for, not from what only mentions it. A word picked before AliExpress answered stays on offer.
  const words = useMemo(() => {
    const { main } = near ? { main: products } : splitMentions(products, query);
    const count = (key: string) => products.filter((p) => hasWord(p, key)).length;
    const found = narrowWords(main, query);
    if (only && only !== GOOD && !found.some((w) => w.key === only)) found.unshift({ key: only, label: onlyLabel.current, count: 0 });
    return found.map((w) => ({ ...w, count: count(w.key) }));
  }, [near, products, query, only]);
  const goodPrices = products.filter((p) => isGoodPrice(p.deal)).length;
  const picked = !only ? products : products.filter((p) => (only === GOOD ? isGoodPrice(p.deal) : hasWord(p, only)));
  const sorted = sortProducts(picked, sort);
  // Only in our own order: a list sorted by price is by price all the way down.
  const { main: cards, mentions } = sort === 'default' && !asking && !near ? splitMentions(sorted, query) : { main: sorted, mentions: [] };
  // Places held for AliExpress's answer, so it fills the page instead of pushing it.
  const waiting = asking ? Math.max(4, LEAD - cards.length) : 0;
  const card = (p: SearchCard) => (
    <ProductCard
      key={p.id}
      product={p}
      currencySymbol={symbol}
      rtl={rtl}
      locale={lang}
      region={region}
      category="search"
      showCompareLink
      priceNote={p.deal ? { label: dealLabel(p.deal, text), tone: isGoodPrice(p.deal) ? 'drop' : 'plain' } : null}
      className={opened.has(p.id) ? '' : 'search-row'}
    />
  );
  const opens = (e: MouseEvent) => {
    const link = (e.target as Element).closest('a');
    const article = link?.closest<HTMLElement>('article[data-product-id]');
    if (!article || !link!.pathname.includes('/product/')) return;
    const position = [...e.currentTarget.querySelectorAll('article[data-product-id]')].indexOf(article) + 1;
    trackSearchSuggestionClick({ region, surface: 'page', suggestion_type: 'result', position, query_length: query.length, results_count: products.length, product_id: article.dataset.productId });
  };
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
  const again = (
    <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-semibold underline underline-offset-2 min-h-[44px]" style={{ color: 'var(--shopli-ink)' }}>
      {text.retry}
    </button>
  );

  return (
    <div className="min-h-[100vh]">
      <p className="text-sm mb-4 flex flex-wrap items-center gap-x-3 min-h-[1.25rem]" style={{ color: 'var(--shopli-warm-gray)' }} role="status">
        {asking ? (
          <span className="inline-flex items-center gap-2">
            <Icon name="search" size={15} className="search-look" />
            {text.checking}
          </span>
        ) : near && !empty ? (
          <span className="font-semibold" style={{ color: 'var(--shopli-ink)' }}>
            {fill(text.near, { q: query })}
          </span>
        ) : (
          !empty && <span>{fill(copy.results, { n: picked.length, q: query })}</span>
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
        </div>
      )}

      {(words.length > 1 || goodPrices > 1) && (
        <div className="flex items-center gap-2 mb-4 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={text.narrow}>
          <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--shopli-warm-gray)' }}>
            {text.narrow}
          </span>
          {[...(goodPrices > 1 ? [{ key: GOOD, label: text.goodPrice, count: goodPrices }] : []), ...words].map((w) => {
            const on = only === w.key;
            return (
              <button
                key={w.key}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onlyLabel.current = w.label;
                  setOnly(on ? '' : w.key);
                }}
                className="shrink-0 inline-flex items-center gap-1 min-h-[32px] text-xs font-semibold px-3 rounded-full border transition-colors"
                style={
                  on
                    ? { background: 'var(--shopli-ink)', color: 'var(--shopli-cream)', borderColor: 'var(--shopli-ink)' }
                    : { background: w.key === GOOD ? 'var(--shopli-drop-bg)' : '#fff', color: w.key === GOOD ? 'var(--shopli-drop)' : 'var(--shopli-ink)', borderColor: 'var(--shopli-line)' }
                }
              >
                <bdi>{w.label}</bdi>
                <span className="tabular-nums opacity-70">{w.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {!empty && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4" aria-busy={asking} onClick={opens}>
          {cards.slice(0, LEAD).map(card)}
          {held(inLead)}
          {/* With held places above it the band could still move up, so it waits for them to be filled. */}
          {!inLead && <StoreOffers offers={offers} region={region} lang={lang} symbol={symbol} rtl={rtl} />}
          {cards.slice(LEAD).map(card)}
          {held(waiting - inLead)}
          {mentions.length > 0 && (
            <h2 className="col-span-full m-0 mt-4 text-lg font-bold" style={{ color: 'var(--shopli-ink)' }}>
              {fill(text.mentions, { q: query })}
            </h2>
          )}
          {mentions.map(card)}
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
          <PopularNow region={region} lang={lang} symbol={symbol} rtl={rtl} />
        </>
      )}
    </div>
  );
}
