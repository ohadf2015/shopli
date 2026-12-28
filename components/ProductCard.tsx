import { kitUi } from '../lib/mood-i18n/ui';
import { useState, useEffect } from 'react';
import Icon from './icons';
import WhatsAppShare from './WhatsAppShare';
import { buyCopy } from '../lib/buy-copy';
import { SITE_URL } from '../lib/seo';
import { isInWishlist, syncAdd, syncRemove } from '../lib/useWishlist';
import { productImage } from '../lib/img';
import LandedCostBadge from './LandedCostBadge';
import CouponChip from './CouponChip';
import type { PromoCode } from '../lib/aliexpress';
import { outHref } from '../lib/out-link';
import { trackWishlistAdd } from '../lib/analytics';
import { tileBg } from '../lib/tile';

export interface ProductCardProduct {
  id: string;
  title: string;
  /** Full source title, shown as the h3 tooltip when `title` is a short override. */
  /**
   * `string | null`, never undefined: these products are passed straight
   * through getServerSideProps and Next refuses to serialize undefined.
   */
  originalTitle?: string | null;
  price: number;
  originalPrice?: number | null;
  /** ISO currency of `price` (IL feed rows are ILS). Drives the IL landed-cost badge. */
  currency?: string | null;
  imageUrl?: string;
  affiliateLink?: string;
  rating?: number; // 0–100 (AliExpress evaluate_rate)
  reviewCount?: number;
  volume?: number;
  discount?: string;
  freeShipping?: boolean;
  shopName?: string;
  promoCode?: PromoCode | null;
}

interface ProductCardProps {
  product: ProductCardProduct;
  currencySymbol: string;
  rtl?: boolean;
  locale?: string;
  /** Share page URL when affiliate link missing */
  fallbackUrl?: string;
  compact?: boolean;
  /** Show the outbound AliExpress button even on a compact card. */
  dealButton?: boolean;
  showShare?: boolean;
  showCompareLink?: boolean;
  region?: string;
  /** Category/collection name — attached to affiliate_click analytics events */
  category?: string;
  className?: string;
  /** Marks this card as part of the trending hub for analytics */
  trendingHub?: boolean;
  /** When true, link the whole card directly to the affiliate URL (outbound) instead of the on-site PDP */
  directAffiliate?: boolean;
  /** Rail name for the discovery beacon (lib/rail-beacon.ts). */
  rail?: string;
  /** Price verdict stamp, only from recorded prices (e.g. "Lowest in 14 days"), or with the 'pick' tone what sets this card apart in its list. */
  stamp?: { label: string; tone: 'drop' | 'plain' | 'pick' } | null;
  /** The page already says that small orders are free of VAT and customs, so the card speaks up only when VAT is added. */
  dutyOnPage?: boolean;
  /** The same verdict as a line under the price, where a stamp would not fit its words. */
  priceNote?: { label: string; tone: 'drop' | 'plain' } | null;
}

function formatSold(n: number, lang: string): string {
  if (n <= 0) return '';
  const label = n > 999 ? `${(n / 1000).toFixed(1)}k` : String(n);
  return kitUi(lang).sold(label);
}

function ratingStars(rating: number): number {
  if (!rating || rating <= 0) return 0;
  // evaluate_rate is 0–100; map to 1–5 stars
  return Math.max(1, Math.min(5, Math.round(rating / 20)));
}

function ratingDisplay(rating: number): string {
  if (!rating || rating <= 0) return '';
  return (rating / 20).toFixed(1);
}

export default function ProductCard({
  product,
  currencySymbol,
  rtl = false,
  locale = 'en',
  fallbackUrl,
  compact = false,
  dealButton = false,
  showShare = false,
  showCompareLink = false,
  region,
  category,
  className = '',
  trendingHub = false,
  directAffiliate = false,
  rail,
  stamp = null,
  dutyOnPage = false,
  priceNote = null,
}: ProductCardProps) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    setSaved(isInWishlist(product.id));
  }, [product.id]);

  const stars = ratingStars(product.rating || 0);
  const ui = kitUi(locale && locale !== 'en' ? locale : rtl ? 'he' : 'en');
  const sold = formatSold(product.volume || 0, locale && locale !== 'en' ? locale : rtl ? 'he' : 'en');
  const price = Number(product.price) || 0;
  const productPageUrl = region && product.id && !directAffiliate
    ? `/${region}/product/${encodeURIComponent(product.id)}`
    : undefined;
  const externalHref = outHref(product.affiliateLink || fallbackUrl || '#', product.id);
  const isExternal = !productPageUrl;
  const cardHref = productPageUrl || externalHref;
  // Shares always point at the on-site product page (canonical URL) so every
  // share is a site acquisition event; the affiliate link stays one tap away
  // on the PDP. Falls back to the external link only when no PDP is possible.
  const shareUrl =
    region && product.id
      ? `${SITE_URL}/${region}/product/${encodeURIComponent(product.id)}`
      : product.affiliateLink || fallbackUrl || '#';

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isInWishlist(product.id)) {
      syncRemove(product.id);
      setSaved(false);
    } else {
      syncAdd({
        id: product.id,
        title: product.title,
        price,
        currency: product.currency || null,
        originalPrice: product.originalPrice,
        imageUrl: product.imageUrl,
        affiliateLink: product.affiliateLink,
        rating: product.rating,
        reviewCount: product.reviewCount,
        volume: product.volume,
        discount: product.discount,
        freeShipping: product.freeShipping,
        shopName: product.shopName,
      });
      trackWishlistAdd({ product_id: product.id, source: 'card', region: region || undefined });
      setSaved(true);
    }
  };

  return (
    <article
      className={`product-card shop-card group flex flex-col h-full relative ${className}`}
      data-product-id={product.id}
      data-product-title={product.title}
      data-price={price > 0 ? price.toFixed(2) : undefined}
      data-currency={currencySymbol}
      data-category={category}
      data-region={region}
      data-trending-hub={trendingHub || undefined}
    >
      {/* Main link covering the entire card */}
      <a
        href={cardHref}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'nofollow sponsored noopener noreferrer' : undefined}
        className="absolute inset-0 z-0"
        aria-label={product.title}
        data-rail={rail}
        data-pid={rail ? product.id : undefined}
      />

      <div className="shop-tile pointer-events-none" style={{ background: tileBg(product.id) }}>
        {product.imageUrl ? (
          <img
            {...productImage(product.imageUrl, compact ? 200 : 400, '(max-width: 640px) 50vw, 400px')}
            alt={product.title}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ color: 'var(--shopli-warm-gray)' }}
          >
            <Icon name="package" size={compact ? 24 : 32} />
          </div>
        )}

        {product.freeShipping && (
          <span className="badge-shipping absolute bottom-2 start-2 flex items-center gap-0.5">
            <Icon name="truck" size={10} />
            {ui.freeShip}
          </span>
        )}

        {stamp && (
          <span className={`price-stamp price-stamp--${stamp.tone} absolute top-3 end-3`}>{stamp.label}</span>
        )}

        {/* Wishlist heart toggle */}
        <button
          type="button"
          onClick={toggleWishlist}
          className={`absolute top-2 start-2 w-8 h-8 rounded-full flex items-center justify-center z-10 pointer-events-auto transition-[background-color,box-shadow] duration-150 ${
            saved
              ? 'bg-white shadow-sm'
              : 'bg-white/80 hover:bg-white hover:shadow-sm'
          }`}
          aria-label={saved ? ui.removeWish : ui.addWish}
        >
          {saved ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--shopli-orange)" stroke="var(--shopli-orange)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--shopli-warm-gray)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
            </svg>
          )}
        </button>
      </div>

      <div className={`flex flex-col flex-1 ${compact ? 'pt-2 px-0.5' : 'pt-3 px-1'}`}>
        <h3
          className={`font-semibold leading-tight line-clamp-2 mb-1.5 ${
            compact ? 'text-xs' : 'text-sm'
          }`}
          style={{ color: 'var(--shopli-navy)' }}
          title={product.originalTitle || undefined}
        >
          {product.title}
        </h3>

        {price > 0 && (
          <div className="flex items-baseline gap-1.5 flex-wrap mb-1">
            <span
              className={`price-mono font-bold ${compact ? 'text-sm' : 'text-base sm:text-lg'}`}
              style={{ color: 'var(--shopli-ink)' }}
              dir="ltr"
            >
              {currencySymbol}
              {price.toFixed(2)}
            </span>
          </div>
        )}

        {priceNote && (
          <p className="m-0 mb-1 text-xs font-semibold leading-snug" style={{ color: priceNote.tone === 'drop' ? 'var(--shopli-drop)' : 'var(--shopli-warm-gray)' }}>
            {priceNote.label}
          </p>
        )}

        {/* IL landed-cost chip: duty-free up to $75 vs +18% VAT, est. total */}
        {region === 'il' && price > 0 && (
          <LandedCostBadge
            variant="chip"
            price={price}
            currency={product.currency || 'ILS'}
            freeShipping={product.freeShipping}
            onlyWithVat={dutyOnPage}
          />
        )}

        <div
          className="flex items-center gap-1 flex-wrap mt-auto"
          style={{ color: 'var(--shopli-warm-gray)' }}
        >
          {stars > 0 && (
            <>
              <Icon name="star" size={11} className="text-yellow-500 shrink-0" />
              <span className="text-[0.65rem] font-medium tabular-nums">
                {ratingDisplay(product.rating || 0)}
              </span>
            </>
          )}
          {sold && (
            <span className="text-[0.6rem] sm:text-[0.65rem]">{sold}</span>
          )}
          {(product.reviewCount || 0) > 0 && (
            <span className="text-[0.6rem]">
              (
              {(product.reviewCount || 0) > 999
                ? `${((product.reviewCount || 0) / 1000).toFixed(1)}k`
                : product.reviewCount}
              )
            </span>
          )}
        </div>
        {product.promoCode && (
          <CouponChip promo={product.promoCode} productId={product.id} locale={locale} placement="product_card" />
        )}
      </div>

      {/* Explicit outbound CTA: the card itself links to the on-site PDP, so
          the money link gets its own unmissable button. */}
      {(!compact || dealButton) && product.affiliateLink && (
        <div className="px-0.5 pt-2 relative z-10">
          <a
            href={outHref(product.affiliateLink, product.id)}
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            data-cta="card_button"
            aria-label={buyCopy(locale).cta}
            className="flex items-center justify-center gap-1 w-full h-10 whitespace-nowrap text-sm font-bold px-3 rounded-full transition-opacity duration-150 hover:opacity-90"
            style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
          >
            {buyCopy(locale).ctaShort}
            <Icon name="external" size={16} rtl={rtl} />
          </a>
        </div>
      )}
      {(showShare || showCompareLink) && (
        <div className="px-2 pb-1.5 pt-0 flex items-center justify-between gap-2 relative z-10">
          {showShare && (
            <WhatsAppShare
              title={product.title}
              url={shareUrl}
              locale={(locale as 'he' | 'en' | 'fr' | 'de' | 'es' | 'it' | 'ru') || 'en'}
              size="sm"
              variant="text"
              iconOnly
              className="justify-center w-8 h-8 rounded-lg text-[#128C7E] hover:bg-[#128C7E]/10"
            />
          )}
          {showCompareLink && region && product.id && (
            <a
              href={`/${region}/compare?ids=${encodeURIComponent(product.id)}`}
              rel="nofollow"
              onClick={() => {
                try {
                  sessionStorage.setItem('shopli:compare-from', location.pathname + location.search);
                } catch {}
              }}
              className="ms-auto text-[0.7rem] font-semibold px-2 py-2 hover:underline underline-offset-2"
              style={{ color: 'var(--shopli-warm-gray)' }}
            >
              {ui.compare}
            </a>
          )}
        </div>
      )}

    </article>
  );
}
