import { storeBuyHref } from '../lib/out-link';
import { fill, searchBoxCopy } from '../lib/search-copy';
import type { StoreHit } from '../lib/search-results';
import { storeLineCopy } from '../lib/store-copy';
import { tileBg } from '../lib/tile';
import Icon from './icons';

/** Another store's own items for this search, in a band of their own with that store's name, price and link. */
export default function StoreOffers({ offers, region, lang, symbol, rtl }: { offers: StoreHit[]; region: string; lang: string; symbol: string; rtl: boolean }) {
  if (!offers.length) return null;
  const copy = searchBoxCopy(lang);
  const name = offers[0].storeName;
  const day = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang === 'he' ? 'he-IL' : lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return (
    <section
      aria-labelledby="store-offers"
      className="col-span-full rounded-xl p-4 sm:p-5 my-2"
      style={{ background: 'var(--shopli-warm-card)', border: '1px solid var(--shopli-line)' }}
    >
      <h2 id="store-offers" className="text-lg font-bold m-0">
        {fill(copy.store, { store: name })}
      </h2>
      <p className="text-sm mt-1 mb-4 max-w-2xl" style={{ color: 'var(--shopli-warm-gray)' }}>
        {fill(copy.storeNote, { store: name })}
      </p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {offers.map((o, i) => (
          <a
            key={`${o.store}${o.offerId}`}
            href={storeBuyHref(o.store, o.offerId, region)}
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            data-cta={`search_${o.store}`}
            data-product-id={`${o.store}:${o.offerId}`}
            data-product-title={o.title}
            data-price={o.price.toFixed(2)}
            data-currency={symbol}
            data-region={region}
            data-position={i + 1}
            className="group flex flex-col gap-1.5"
            style={{ color: 'var(--shopli-ink)', textDecoration: 'none' }}
          >
            <span className="relative aspect-square rounded-xl overflow-hidden flex items-center justify-center" style={{ background: tileBg(o.offerId) }}>
              <Icon name="package" size={28} />
              {o.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={o.imageUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover"
                  // A picture that failed before React started never fires onError.
                  ref={(el) => {
                    if (el?.complete && !el.naturalWidth) el.style.display = 'none';
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}
            </span>
            <span className="text-sm font-semibold leading-tight line-clamp-2">{o.title}</span>
            <span className="price-mono font-bold text-base" dir="ltr" style={{ textAlign: rtl ? 'right' : 'left' }}>
              {symbol}
              {o.price.toFixed(2)}
            </span>
            <span className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
              {storeLineCopy(lang).readOn(name, day(o.readOn))}
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-semibold group-hover:underline underline-offset-2 mt-auto min-h-[32px]">
              {fill(copy.storeCta, { store: name })}
              <Icon name="external" size={14} rtl={rtl} />
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
