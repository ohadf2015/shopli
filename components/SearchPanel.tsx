import Link from 'next/link';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { trackSearchSuggestionClick, type SearchSurface } from '../lib/analytics';
import { productImage } from '../lib/img';
import { storeBuyHref } from '../lib/out-link';
import { getRegion } from '../lib/regions';
import { fill, searchBoxCopy, type SearchCopy } from '../lib/search-copy';
import { CHEAPER_COPY } from '../lib/cheaper-listing-copy';
import { cheapestOf } from '../lib/listing-id';
import type { PageHit, PageKind, ProductHit, StoreHit } from '../lib/search-results';
import { tileBg } from '../lib/tile';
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

const rowClass = (active: boolean) => `flex items-center gap-3 px-3 py-2 min-h-[52px] ${active ? 'rounded-lg bg-[#FFF4E4] shadow-[inset_0_0_0_2px_var(--shopli-ink)]' : ''}`;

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

const ProductRow = memo(function ProductRow({ hit, region, symbol, id, active, position, onHover, onPick }: RowProps & { hit: ProductHit; region: string; symbol: string }) {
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
        <span className="text-sm leading-snug line-clamp-2">{hit.title}</span>
        {cheapestOf(hit) > 0 && (
          <span className="block text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
            {(CHEAPER_COPY[getRegion(region).lang || 'en'] || CHEAPER_COPY.en).cheapestOf(cheapestOf(hit))}
          </span>
        )}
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
  query: string;
  active: string | null;
  label: string;
  onHover: (id: string | null) => void;
  onPick: () => void;
}

/** The list under the search field. */
export default function SearchPanel({ panelRef, base, listId, region, lang, surface, query, active, label, onHover, onPick }: Props) {
  const copy = searchBoxCopy(lang);
  const { data, state } = useSuggestions(region, query);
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
  const message = state === 'failed' || (data && !data.complete && !products.length) ? copy.failed : state === 'offline' ? copy.offline : state === 'ready' && !count ? fill(copy.none, { q: query }) : '';
  const summary = state === 'loading' ? '' : message || fill(copy.count, { n: count });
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
      {!data && state === 'loading' && (
        <div aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2">
              <span className="w-12 h-12 rounded-lg shrink-0" style={{ background: 'var(--shopli-cream)' }} />
              <span className="h-3 rounded flex-1" style={{ background: 'var(--shopli-cream)' }} />
              <span className="h-3 w-12 rounded" style={{ background: 'var(--shopli-cream)' }} />
            </div>
          ))}
        </div>
      )}
      <div role="listbox" id={listId} aria-label={label} aria-busy={state === 'loading'}>
        {products.length > 0 && (
          <div role="group" aria-labelledby={`${base}h1`}>
            {heading(`${base}h1`, copy.products)}
            {products.map((hit, i) => {
              const { key, ...r } = row(`p${hit.id}`, i + 1);
              return <ProductRow key={key} {...r} hit={hit} region={region} symbol={symbol} />;
            })}
          </div>
        )}
        {stores.length > 0 && (
          <div role="group" aria-labelledby={`${base}h2`}>
            {heading(`${base}h2`, fill(copy.store, { store: stores[0].storeName }))}
            {stores.map((hit, i) => {
              const { key, ...r } = row(`s${hit.store}${hit.offerId}`, products.length + i + 1);
              return <StoreRow key={key} {...r} hit={hit} region={region} symbol={symbol} />;
            })}
          </div>
        )}
        {pages.length > 0 && (
          <div role="group" aria-labelledby={`${base}h3`}>
            {heading(`${base}h3`, copy.pages)}
            {pages.map((hit, i) => {
              const { key, ...r } = row(`g${hit.href}`, products.length + stores.length + i + 1);
              return <PageRow key={key} {...r} hit={hit} copy={copy} />;
            })}
          </div>
        )}
        <Link
          href={`/${region}/search?q=${encodeURIComponent(query)}`}
          prefetch={false}
          role="option"
          id={allId}
          aria-selected={active === allId}
          tabIndex={-1}
          onMouseMove={() => onHover(allId)}
          onClick={() => pick('all_results', count + 1)}
          className={`${rowClass(active === allId)} sticky bottom-0 mt-1 text-sm font-semibold ${active === allId ? '' : 'bg-white border-t border-[var(--shopli-line)]'}`}
        >
          <span className="w-12 flex justify-center shrink-0">
            <Icon name="search" size={18} />
          </span>
          <span className="min-w-0 truncate">{fill(count || state === 'loading' ? copy.all : copy.wide, { q: query })}</span>
        </Link>
      </div>
    </div>
  );
}
