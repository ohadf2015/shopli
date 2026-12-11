import type { OtherStoreOffer } from '../lib/store-offers';
import { storeBuyHref } from '../lib/out-link';
import { cheaperPct, storeLineCopy, storeName } from '../lib/store-copy';

/**
 * One quiet line under the main Buy button: a similar item at another store,
 * with that store's own price. The page keeps one main choice; this is only
 * there for shoppers who would rather buy elsewhere.
 */
export default function OtherStoreLine({
  offer,
  region,
  lang,
  currencySymbol,
  ourPrice,
  productId,
}: {
  offer: OtherStoreOffer;
  region: string;
  lang: string;
  currencySymbol: string;
  ourPrice: number;
  productId: string;
}) {
  const copy = storeLineCopy(lang);
  const name = storeName(offer.store, lang);
  const pct = cheaperPct(offer.price, ourPrice);
  const day = new Date(`${offer.readOn}T00:00:00Z`).toLocaleDateString(lang === 'he' ? 'he-IL' : lang, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return (
    <a
      href={storeBuyHref(offer.store, offer.offerId, region)}
      target="_blank"
      rel="nofollow sponsored noopener noreferrer"
      data-cta={`pdp_${offer.store}`}
      data-product-id={productId}
      data-product-title={offer.title}
      data-price={offer.price.toFixed(2)}
      data-currency={currencySymbol}
      data-region={region}
      className="mt-3 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm"
      style={{ border: '1px solid var(--shopli-line)', background: 'var(--shopli-warm-card)', color: 'var(--shopli-ink)', minHeight: 44 }}
    >
      <span className="flex flex-col min-w-0">
        <span className="font-medium">{copy.similar(name)}</span>
        <span className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
          {copy.readOn(name, day)}
        </span>
      </span>
      <span className="flex items-center gap-2 shrink-0">
        {pct != null && (
          <span className="text-xs font-bold rounded-md px-2 py-1" style={{ color: 'var(--shopli-drop)', background: 'var(--shopli-drop-bg)' }}>
            {copy.less(pct)}
          </span>
        )}
        <span className="price-mono font-bold" dir="ltr">
          {currencySymbol}
          {offer.price.toFixed(2)}
        </span>
        <span aria-hidden="true">{lang === 'he' ? '‹' : '›'}</span>
      </span>
    </a>
  );
}
