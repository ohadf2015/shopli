import { useEffect, useState } from 'react';
import type { SearchProduct } from '../lib/aliexpress';
import { trackWishlistAdd } from '../lib/analytics';
import { notePrices, savedCopy } from '../lib/saved-prices';
import { isInWishlist, syncAdd, syncRemove } from '../lib/useWishlist';

/** Adds the product to the saved list. Read after load: the page itself is cached and the same for everyone. */
export default function SaveButton({ product, region, lang, priceIsCurrent }: { product: SearchProduct; region: string; lang: string; priceIsCurrent: boolean }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const read = () => setSaved(isInWishlist(product.id));
    read();
    window.addEventListener('shopli-wishlist-changed', read);
    return () => window.removeEventListener('shopli-wishlist-changed', read);
  }, [product.id]);
  const copy = savedCopy(lang);

  const toggle = () => {
    if (saved) return syncRemove(product.id);
    const { id, title, price, currency, originalPrice, imageUrl, affiliateLink, rating, reviewCount, volume, discount, freeShipping, shopName } = product;
    syncAdd({ id, title, price, currency, originalPrice, imageUrl, affiliateLink, rating, reviewCount, volume, discount, freeShipping, shopName });
    if (priceIsCurrent) notePrices(region, [{ id, price }]);
    trackWishlistAdd({ product_id: id, source: 'pdp', region });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      data-cta="pdp_save"
      className="absolute top-4 start-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 text-sm font-semibold cursor-pointer"
      style={{ minHeight: 44, color: 'var(--shopli-navy)', boxShadow: 'var(--shopli-shadow)' }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill={saved ? 'var(--shopli-orange)' : 'none'} stroke={saved ? 'var(--shopli-orange)' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
      </svg>
      {saved ? copy.saved : copy.save}
    </button>
  );
}
