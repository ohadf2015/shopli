import Link from 'next/link';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { trackSearchSuggestionClick, type SearchSurface } from '../lib/analytics';
import { productImage } from '../lib/img';
import { storeBuyHref } from '../lib/out-link';
import { getRegion } from '../lib/regions';
import { deckPath } from '../lib/deck-nav';
import { forgetSearches, readSearches, rememberSearch } from '../lib/recent-searches';
import { dealLabel, fill, searchBoxCopy, shortCount, type SearchCopy } from '../lib/search-copy';
import type { PageHit, PageKind, ProductHit, StoreHit } from '../lib/search-results';
import { matchParts } from '../lib/search-text';
import { tileBg } from '../lib/tile';
import { usePopular } from '../lib/usePopular';
import { useSuggestions } from '../lib/useSuggestions';
import Icon, { type IconName } from './icons';

const PAGE_ICON: Record<PageKind, IconName> = { collection: 'grid', guide: 'info', compare: 'list', trend: 'trending-up' };

interface RowProps {
  id: string;
  active: boolean;
  position: number;
  onHover: (id: string | null) => void;
  onPick: (type: string, position: number, productId?: string) => void;
}

const rowClass = (active: boolean) => `search-row flex items-center gap-3 px-3 py-2 min-h-[52px] ${active ? 'rounded-lg bg-[#FFF4E4] shadow-[inset_0_0_0_2px_var(--shopli-ink)]' : ''}`;

function Thumb({ id, src }: { id: string; src: string }) {
  return (
    <span className="relative w-12 h-12 rounded-lg shrink-0 overflow-hidden flex items-center justify-center" style={{ background: tileBg(id) }}>
      <Icon name="package" size={20} className="opacity-60" />
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          {...productImage(src, 100)}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      )}
    </span>
  );
}

const Price = ({ symbol, value }: { symbol: string; value: number }) => (
  <span className="price-mono font-bold text-sm shrink-0" dir="ltr">
    {symbol}
    {value.toFixed(2)}
  </span>
);

const Title = ({ text, query }: { text: string; query: string }) => (
  <>
    {matchParts(text, query).map((p, i) =>
      p.hit ? (
        <mark key={i} className="bg-transparent font-bold" style={{ color: 'inherit' }}>
          {p.text}
        </mark>
      ) : (
        p.text
      )
    )}
  </>
);

interface ProductRowProps extends RowProps {
  hit: ProductHit;
  region: string;
  symbol: string;
  query: string;
  copy: SearchCopy;
}

const ProductRow = memo(function ProductRow({ hit, region, symbol, query, copy, id, active, position, onHover, onPick }: ProductRowProps) {
  return (
    <Link
      href={`/${region}/product/${hit.id}`}
      prefetch={false}
      role="option"
      id={id}
      aria-selected={active}
      tabIndex={-1}
      onMouseMove={() => onHover(id)}
      onClick={() => onPick('product', position, hit.id)}
      className={rowClass(active)}
    >
      <Thumb id={hit.id} src={hit.imageUrl} />
      <span className="flex-1 min-w-0">
        <span className="text-sm leading-snug line-clamp-2">
          <Title text={hit.title} query={query} />
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
          {hit.rating > 0 && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Icon name="star" size={11} className="text-yellow-500" />
              {(hit.rating / 20).toFixed(1)}
            </span>
          )}
          {hit.volume > 0 && <span>{fill(copy.sold, { n: shortCount(hit.volume) })}</span>}
          {hit.deal && (
            <span className="font-semibold" style={hit.deal.kind === 'over' ? undefined : { color: 'var(--shopli-drop)' }}>
              {dealLabel(hit.deal, copy)}
            </span>
          )}
        </span>
      </span>
      {hit.price != null && <Price symbol={symbol} value={hit.price} />}
    </Link>
  );
});

const StoreRow = memo(function StoreRow({ hit, region, symbol, id, active, position, onHover, onPick }: RowProps & { hit: StoreHit; region: string; symbol: string }) {
  return (
    <a
      href={storeBuyHref(hit.store, hit.offerId, region)}
      target="_blank"
      rel="nofollow sponsored noopener noreferrer"
      role="option"
      id={id}
      aria-selected={active}
      tabIndex={-1}
      data-cta={`search_${hit.store}`}
      data-product-id={`${hit.store}:${hit.offerId}`}
      data-product-title={hit.title}
      data-price={hit.price.toFixed(2)}
      data-currency={symbol}
      data-region={region}
      data-position={position}
      onMouseMove={() => onHover(id)}
      onClick={() => onPick(hit.store, position)}
      className={rowClass(active)}
    >
      <Thumb id={hit.offerId} src={hit.imageUrl} />
      <span className="flex-1 min-w-0">
        <span className="text-sm leading-snug line-clamp-2">{hit.title}</span>
        <span className="block text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
          {hit.storeName}
        </span>
      </span>
      <Price symbol={symbol} value={hit.price} />
      <Icon name="external" size={14} rtl={getRegion(region).direction === 'rtl'} className="shrink-0" />
    </a>
  );
});

const PageRow = memo(function PageRow({ hit, copy, id, active, position, onHover, onPick }: RowProps & { hit: PageHit; copy: SearchCopy }) {
  return (
    <Link
      href={hit.href}
      prefetch={false}
      role="option"
      id={id}
      aria-selected={active}
      tabIndex={-1}
      onMouseMove={() => onHover(id)}
      onClick={() => onPick(hit.kind, position)}
      className={rowClass(active)}
    >
      <span className="w-12 flex justify-center shrink-0" style={{ color: 'var(--shopli-warm-gray)' }}>
        <Icon name={PAGE_ICON[hit.kind]} size={18} />
      </span>
      <span className="flex-1 min-w-0 text-sm leading-snug line-clamp-2">{hit.title}</span>
      <span className="text-xs shrink-0" style={{ color: 'var(--shopli-warm-gray)' }}>
        {copy.kinds[hit.kind]}
      </span>
    </Link>
  );
});

interface Props {
  panelRef: RefObject<HTMLDivElement>;
  base: string;
  listId: string;
  region: string;
  lang: string;
  surface: SearchSurface;
  /** What the field holds: nothing to search yet, words, or a link to a product. */
  mode: 'start' | 'typed' | 'link';
  query: string;
  active: string | null;
  label: string;
  onHover: (id: string | null) => void;
  onPick: () => void;
  onSubmit: () => void;
}

/** Whole rows of three only, so none is left standing alone. */
const POPULAR_TILES = 6;
const wholeRows = <T,>(cards: T[]): T[] => cards.slice(0, cards.length >= POPULAR_TILES ? POPULAR_TILES : 3);

/** The list under the search field. */
export default function SearchPanel({ panelRef, base, listId, region, lang, surface, mode, query, active, label, onHover, onPick, onSubmit }: Props) {
  const copy = searchBoxCopy(lang);
  const typed = mode === 'typed';
  const { data, state } = useSuggestions(region, typed ? query : '');
  const found = usePopular(region, mode === 'start');
  const popular = found && wholeRows(found);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(readSearches(region)), [region]);
  const [said, setSaid] = useState('');
  const symbol = getRegion(region).currencySymbol;
  const { products = [], stores = [], pages = [] } = data || {};
  const count = products.length + stores.length + pages.length;
  const allId = `${base}all`;

  const [room, setRoom] = useState<number>();
  // The list ends above the bottom of the screen, or above a phone's keyboard, so its last row is always reachable.
  useLayoutEffect(() => {
    const view = window.visualViewport;
    const fit = () => {
      const top = panelRef.current?.getBoundingClientRect().top ?? 0;
      setRoom(Math.max(260, (view ? view.offsetTop + view.height : window.innerHeight) - top - 12));
    };
    fit();
    view?.addEventListener('resize', fit);
    return () => view?.removeEventListener('resize', fit);
  }, [panelRef]);

  const latest = useRef<RowProps['onPick']>(() => {});
  latest.current = (type, position, productId) => {
    trackSearchSuggestionClick({ region, surface, suggestion_type: type, position, query_length: query.length, results_count: count, product_id: productId });
    onPick();
  };
  // One function for every render, so only the rows that changed draw again.
  const pick = useCallback<RowProps['onPick']>((...args) => latest.current(...args), []);
  const row = (key: string, position: number): RowProps & { key: string } => {
    const id = `${base}${key}`;
    return { key, id, active: active === id, position, onHover, onPick: pick };
  };
  const heading = (id: string, text: string) => (
    <p id={id} role="presentation" className="px-3 pt-3 pb-1 m-0 text-xs font-semibold" style={{ color: 'var(--shopli-warm-gray)' }}>
      {text}
    </p>
  );
  const message = !typed ? '' : state === 'failed' || (data && !data.complete && !products.length) ? copy.failed : state === 'offline' ? copy.offline : state === 'ready' && !count ? fill(copy.none, { q: query }) : '';
  const summary = !typed || state === 'loading' ? '' : message || fill(copy.count, { n: count });
  // Read out only once typing pauses.
  useEffect(() => {
    if (!summary) return;
    const t = setTimeout(() => setSaid(summary), 500);
    return () => clearTimeout(t);
  }, [summary]);

  return (
    <div
      ref={panelRef}
      // Keeps focus in the field while the list is clicked or scrolled.
      onMouseDown={(e) => e.preventDefault()}
      className={`absolute top-full mt-2 z-50 bg-white rounded-xl overflow-y-auto overscroll-contain px-1.5 pt-1.5 text-start max-h-[36rem] ${
        surface === 'header' ? 'end-0 w-full min-w-[28rem]' : 'inset-x-0'
      }`}
      style={{ border: '1px solid var(--shopli-line)', boxShadow: 'var(--shopli-shadow-hover)', color: 'var(--shopli-ink)', maxHeight: room && `min(36rem, ${room}px)` }}
    >
      <span role="status" className="sr-only">
        {said}
      </span>
      {message && (
        <p className="m-0 px-3 py-3 text-sm leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
          {message}
        </p>
      )}
      {typed && !data && state === 'loading' && (
        <div aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2">
              <span className="w-12 h-12 rounded-lg shrink-0 animate-pulse" style={{ background: 'var(--shopli-cream)' }} />
              <span className="h-3 rounded flex-1" style={{ background: 'var(--shopli-cream)' }} />
              <span className="h-3 w-12 rounded" style={{ background: 'var(--shopli-cream)' }} />
            </div>
          ))}
        </div>
      )}
      {mode === 'start' && recent.length > 0 && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            forgetSearches(region);
            setRecent([]);
          }}
          className="float-end px-3 min-h-[36px] text-xs font-semibold underline underline-offset-2"
          style={{ color: 'var(--shopli-warm-gray)' }}
        >
          {copy.clear}
        </button>
      )}
      <div role="listbox" id={listId} aria-label={label} aria-busy={typed && state === 'loading'}>
        {mode === 'link' && (
          <div
            role="option"
            id={`${base}link`}
            aria-selected={active === `${base}link`}
            onMouseMove={() => onHover(`${base}link`)}
            onClick={onSubmit}
            className={`${rowClass(active === `${base}link`)} mb-1.5 text-sm font-semibold cursor-pointer`}
          >
            <span className="w-12 flex justify-center shrink-0">
              <Icon name="tag" size={18} />
            </span>
            {copy.link}
          </div>
        )}
        {mode === 'start' && recent.length > 0 && (
          <div role="group" aria-labelledby={`${base}h4`}>
            {heading(`${base}h4`, copy.recent)}
            <div className="flex flex-wrap gap-2 px-3 py-1.5 rr-mask" data-gr-no-capture="">
              {recent.map((q, i) => {
                const id = `${base}r${i}`;
                return (
                  <Link
                    key={q}
                    href={`/${region}/search?q=${encodeURIComponent(q)}`}
                    prefetch={false}
                    role="option"
                    id={id}
                    aria-selected={active === id}
                    tabIndex={-1}
                    onMouseMove={() => onHover(id)}
                    onClick={() => {
                      rememberSearch(region, q);
                      pick('recent', i + 1);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[36px] max-w-full px-3 rounded-full text-sm"
                    style={{ border: `1px solid ${active === id ? 'var(--shopli-ink)' : 'var(--shopli-line-strong)'}`, background: active === id ? '#FFF4E4' : '#fff' }}
                  >
                    <Icon name="clock" size={13} className="shrink-0 opacity-60" />
                    <span className="truncate">{q}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        {mode === 'start' && popular?.length !== 0 && (
          <div role="group" aria-labelledby={`${base}h5`}>
            {heading(`${base}h5`, copy.popular)}
            <div className={`grid gap-1 px-1.5 ${surface === 'home' && popular?.length !== 3 ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-3'}`} aria-busy={!popular}>
              {!popular &&
                Array.from({ length: POPULAR_TILES }, (_, i) => (
                  <span key={i} aria-hidden className="m-1.5 aspect-square rounded-lg animate-pulse" style={{ background: 'var(--shopli-cream)' }} />
                ))}
              {popular?.map((c, i) => {
                const id = `${base}f${c.productId}`;
                return (
                  <Link
                    key={c.productId}
                    href={`/${region}/product/${c.productId}`}
                    prefetch={false}
                    role="option"
                    id={id}
                    aria-selected={active === id}
                    tabIndex={-1}
                    onMouseMove={() => onHover(id)}
                    onClick={() => pick('popular', recent.length + i + 1, c.productId)}
                    className={`search-row p-1.5 rounded-lg min-w-0 ${active === id ? 'bg-[#FFF4E4] shadow-[inset_0_0_0_2px_var(--shopli-ink)]' : ''}`}
                  >
                    <span className="relative block aspect-square rounded-lg overflow-hidden" style={{ background: tileBg(c.productId) }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img {...productImage(c.imageUrl, 200, '180px')} alt="" className="w-full h-full object-cover" />
                    </span>
                    <span className="mt-1.5 text-xs leading-snug line-clamp-2">{c.title}</span>
                    <Price symbol={symbol} value={c.price} />
                    <span className="block text-[0.7rem] leading-snug" style={{ color: c.tone === 'drop' ? 'var(--shopli-drop)' : 'var(--shopli-warm-gray)' }}>
                      {c.why}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
        {mode === 'start' && (
          <Link
            href={deckPath(region)}
            prefetch={false}
            role="option"
            id={`${base}deck`}
            aria-selected={active === `${base}deck`}
            tabIndex={-1}
            onMouseMove={() => onHover(`${base}deck`)}
            onClick={() => pick('surprise', recent.length + (popular?.length ?? 0) + 1)}
            className={`${rowClass(active === `${base}deck`)} mt-1 mb-1.5 text-sm font-semibold`}
          >
            <span className="w-12 flex justify-center shrink-0" style={{ color: 'var(--shopli-orange)' }}>
              <Icon name="flash" size={20} />
            </span>
            {copy.surprise}
          </Link>
        )}
        {typed && products.length > 0 && (
          <div role="group" aria-labelledby={`${base}h1`}>
            {heading(`${base}h1`, copy.products)}
            {products.map((hit, i) => {
              const { key, ...r } = row(`p${hit.id}`, i + 1);
              return <ProductRow key={key} {...r} hit={hit} region={region} symbol={symbol} query={query} copy={copy} />;
            })}
          </div>
        )}
        {typed && stores.length > 0 && (
          <div role="group" aria-labelledby={`${base}h2`}>
            {heading(`${base}h2`, fill(copy.store, { store: stores[0].storeName }))}
            {stores.map((hit, i) => {
              const { key, ...r } = row(`s${hit.store}${hit.offerId}`, products.length + i + 1);
              return <StoreRow key={key} {...r} hit={hit} region={region} symbol={symbol} />;
            })}
          </div>
        )}
        {typed && pages.length > 0 && (
          <div role="group" aria-labelledby={`${base}h3`}>
            {heading(`${base}h3`, copy.pages)}
            {pages.map((hit, i) => {
              const { key, ...r } = row(`g${hit.href}`, products.length + stores.length + i + 1);
              return <PageRow key={key} {...r} hit={hit} copy={copy} />;
            })}
          </div>
        )}
        {typed && (
          <Link
            href={`/${region}/search?q=${encodeURIComponent(query)}`}
            prefetch={false}
            role="option"
            id={allId}
            aria-selected={active === allId}
            tabIndex={-1}
            onMouseMove={() => onHover(allId)}
            onClick={() => {
              rememberSearch(region, query);
              pick('all_results', count + 1);
            }}
            className={`${rowClass(active === allId)} sticky bottom-0 mt-1 text-sm font-semibold ${active === allId ? '' : 'bg-white border-t border-[var(--shopli-line)]'}`}
          >
            <span className="w-12 flex justify-center shrink-0">
              <Icon name="search" size={18} />
            </span>
            <span className="min-w-0 truncate">{fill(count || state === 'loading' ? copy.all : copy.wide, { q: query })}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
