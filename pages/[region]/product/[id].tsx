import type { GetServerSideProps, InferGetServerSidePropsType } from 'next';
import { useEffect, useRef, useState } from 'react';
import Header from '../../../components/Header';
import SeoHead from '../../../components/SeoHead';
import Icon from '../../../components/icons';
import ShareBar from '../../../components/ShareBar';
import ProductGallery from '../../../components/ProductGallery';
import PdpRail from '../../../components/PdpRail';
import PdpPicks, { hasPdpPicks } from '../../../components/PdpPicks';
import ReturnCompare from '../../../components/ReturnCompare';
import CheaperListing from '../../../components/CheaperListing';
import BuyerReviews from '../../../components/BuyerReviews';
import SaveButton from '../../../components/SaveButton';
import PriceDropAlert from '../../../components/PriceDropAlert';
import LandedCostBadge from '../../../components/LandedCostBadge';
import RegionHint from '../../../components/RegionHint';
import VerdictCard from '../../../components/VerdictCard';
import OtherStoreLine from '../../../components/OtherStoreLine';
import { findOtherStoreOffer, type OtherStoreOffer } from '../../../lib/store-offers';
import { storesIn } from '../../../lib/stores';
import { buyCopy } from '../../../lib/buy-copy';
import { computeVerdict, priceDropProof, sparklineSegments, type DropProof, type Verdict } from '../../../lib/verdict';
import { getPriceHistory, recordVisitPrice } from '../../../lib/trend-velocity';
import { PRICE_FOR } from '../../../lib/visitor-region';
import { recordedReadings } from '../../../lib/swept-prices';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from '../../../lib/cache';
import { capped } from '../../../lib/api-cache';
import { galleryPhotos } from '../../../lib/img';
import { getRegion, RegionCode, RegionConfig } from '../../../lib/regions';
import { getProductsByIds, isPromotionLink, SearchProduct } from '../../../lib/aliexpress';
import { getFeedProduct, getRecommendationCatalogue } from '../../../lib/feed-store';
import { isPriceFresh, pdpPicksFromCatalogue, recommendFromCatalogue, type PdpPickSets, type Recommendation, type RecommendTier } from '../../../lib/recommend';
import { BROAD_SETS } from '../../../lib/pdp-picks';
import { withHebrewTitles } from '../../../lib/hebrew-titles';
import { getProductCopy, saveProductCopy, trackedBuyLink } from '../../../lib/product-copy';
import { buildPdpMetaDescription } from '../../../lib/pdp-meta';
import { waitUntil } from '@vercel/functions';
import { DEMO_PRODUCT_IDS, getDemoProductById } from '../../../lib/demo-products';
import { getFamily } from '../../../lib/index-pages';
import { hideProductFromGoogle, pageIndexDecision } from '../../../lib/index-policy';
import { getProductReviews } from '../../../lib/review-store';
import type { ProductReviews } from '../../../lib/reviews';
import {
  buildPdpAbout,
  buildPdpSpecs,
  buildPdpProsCons,
  buildPdpFaq,
  relatedCollections,
  resolvePdpProduct,
  pdpGsspWhenMissing,
  SpecRow,
  FaqItem,
} from '../../../lib/pdp';
import { breadcrumbJsonLd, productJsonLd, getProductOgImage, SITE_URL, productPageTitle } from '../../../lib/seo';
import type { CollectionDef } from '../../../lib/collections';
import { outHref } from '../../../lib/out-link';
import { recordView } from '../../../lib/recently-viewed';
import { trackProductViewed } from '../../../lib/analytics';
import { tileBg } from '../../../lib/tile';
import { headlineTitle } from '../../../lib/titles';

// Worst case of a cold render: two AliExpress attempts, then reviews and history.
export const config = { maxDuration: 30 };

interface ProductPageProps {
  region: RegionCode;
  config: RegionConfig;
  product: SearchProduct | null;
  productId: string;
  rtl: boolean;
  description: string;
  specs: SpecRow[];
  pros: string[];
  cons: string[];
  faq: FaqItem[];
  related: Array<{ slug: string; name: string }>;
  rail: { tier: RecommendTier; items: Recommendation[] };
  picks: PdpPickSets | null;
  reviews: ProductReviews | null;
  otherStore: OtherStoreOffer | null;
  verdict: Verdict;
  drop: DropProof | null;
  sparkline: { solid: string[]; gaps: string[] };
  /** Day the shown price was read, when that was too long ago to call current. */
  priceDay: string | null;
  /** What search engines are told: noindex for a thin page, a canonical id for a duplicate of a better one. */
  indexing: { noindex: boolean; canonicalId: string | null; hideFromGoogle: boolean };
}

function ratingStars(rating: number): number {
  if (!rating || rating <= 0) return 0;
  return Math.max(1, Math.min(5, Math.round(rating / 20)));
}

function ratingDisplay(rating: number): string {
  if (!rating || rating <= 0) return '';
  return (rating / 20).toFixed(1);
}

export default function ProductPage({
  region,
  config,
  product,
  productId,
  rtl,
  description,
  specs,
  pros,
  cons,
  faq,
  related,
  rail,
  picks,
  reviews,
  otherStore,
  verdict,
  drop,
  priceDay,
  sparkline,
  indexing,
}: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const lang = config.lang || 'en';
  const pageUrl = `${SITE_URL}/${region}/product/${productId}`;

  const mainBuyRef = useRef<HTMLAnchorElement>(null);
  const [mainBuyInView, setMainBuyInView] = useState(true);
  useEffect(() => {
    const el = mainBuyRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setMainBuyInView(false);
    const io = new IntersectionObserver(([e]) => setMainBuyInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!product) return;
    recordView(region, {
      id: productId,
      title: product.title,
      price: product.price,
      imageUrl: product.imageUrl || '',
      category: product.category || '',
    });
    trackProductViewed({
      product_id: productId,
      category: product.category || undefined,
      price: product.price,
      currency: product.currency || config.currency,
      region,
    });
  }, [region, productId, product]);

  if (!product) {
    return (
      <>
        <SeoHead
          region={region}
          path={`/product/${productId}`}
          title={rtl ? 'מוצר לא נמצא | Shopli' : 'Product not found | Shopli'}
          description={rtl ? 'לא הצלחנו למצוא את המוצר המבוקש.' : 'We could not find the requested product.'}
          noindex
        />
        <Header currentRegion={region} dir={config.direction} />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16 text-center">
          <div
            className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center"
            style={{ background: 'oklch(90% 0.06 45)', color: 'var(--shopli-orange-text)' }}
          >
            <Icon name="package" size={32} />
          </div>
          <h1 className="text-xl font-bold mb-2" style={{ color: 'var(--shopli-navy)' }}>
            {rtl ? 'מוצר לא נמצא' : 'Product not found'}
          </h1>
          <p className="text-sm mb-6" style={{ color: 'var(--shopli-warm-gray)' }}>
            {rtl ? 'המוצר שחיפשת אינו קיים או שאינו זמין כרגע.' : 'The product you are looking for does not exist or is currently unavailable.'}
          </p>
          <a href={`/${region}`} className="btn-primary text-sm">
            {rtl ? 'חזרה לדף הבית' : 'Back to home'}
          </a>
        </main>
      </>
    );
  }

  const title = productPageTitle(product.title);
  // og:image: branded card with product image + title + price.
  // Always uses the dynamic card for consistent branding on shares.
  const ogImage = getProductOgImage({
    title: product.title,
    price: product.price,
    currencySymbol: config.currencySymbol,
    originalPrice: drop ? drop.wasPrice : undefined,
    discount: drop ? `${drop.pct}%` : undefined,
    image: product.imageUrl || undefined,
    lang,
  });
  const stars = ratingStars(product.rating);
  const about = buildPdpAbout(product, rtl);
  const copy = buyCopy(lang);
  // Hebrew titles come from their own pipeline and are already short.
  const headline = rtl ? product.title : headlineTitle(product.title);
  const locale = lang === 'he' ? 'he-IL' : lang;
  const trust = [
    product.rating > 0 ? `${Math.round(product.rating)}${copy.positive}` : '',
    product.volume > 0 ? `${product.volume.toLocaleString(locale)}${copy.orders}` : '',
    copy.protection,
    verdict.kind !== 'new' && verdict.spanDays > 0 ? copy.tracked(verdict.spanDays) : '',
  ].filter(Boolean);
  // A struck-through price is claimed only when our own readings back it; the
  // seller's list price is shown, but labelled as the seller's.
  const listPrice = product.originalPrice != null && product.originalPrice > product.price ? product.originalPrice : null;
  const dateFmt = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const checkedOn = priceDay ? `${copy.lastChecked}${lang === 'he' ? '' : ' '}${dateFmt(priceDay)}` : null;

  // Still no aggregateRating, deliberately, now that the page HAS reviews: they
  // are AliExpress buyers' reviews republished with attribution, and marking up
  // third-party review content as this site's own is a manual-action pattern
  // (docs/PDP-V1-SPEC.md). Displayed, not claimed.
  const photos = galleryPhotos(product.imageUrl, product.images);
  const structuredData = [
    breadcrumbJsonLd([
      { name: rtl ? 'דף הבית' : 'Home', url: `${SITE_URL}/${region}` },
      { name: product.title, url: pageUrl },
    ]),
    productJsonLd({
      title: product.title,
      description: about,
      image: photos,
      url: pageUrl,
      seller: product.shopName,
      price: product.price,
      currency: product.currency || config.currency,
      availability: 'https://schema.org/InStock',
      sku: product.sku || product.id,
      region,
    }),
  ];

  return (
    <>
      <SeoHead
        region={region}
        path={`/product/${productId}`}
        title={title}
        description={description}
        image={ogImage}
        ogType="product"
        // A product exists in a region only if AliExpress ships it there; alternates to the
        // other seven regions were dead links the crawler reported as 404.
        hreflang={false}
        canonical={indexing.canonicalId ? `${SITE_URL}/${region}/product/${indexing.canonicalId}` : pageUrl}
        noindex={indexing.noindex}
        hideFromGoogle={indexing.hideFromGoogle}
        jsonLd={structuredData}
      >
        <link rel="alternate" type="text/markdown" href={`/${region}/product/${productId}.md`} />
      </SeoHead>
      <Header currentRegion={region} dir={config.direction} />

      <main
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-32 md:pb-16"
        style={{ fontFamily: rtl ? "var(--font-assistant), system-ui, sans-serif" : undefined }}
      >
        {/* Breadcrumb */}
        <nav
          className="flex items-center gap-2 text-xs mb-4 flex-wrap"
          style={{ color: 'var(--shopli-warm-gray)' }}
          aria-label="Breadcrumb"
        >
          <a href={`/${region}`} className="hover:underline">
            {rtl ? 'דף הבית' : 'Home'}
          </a>
          <span>/</span>
          <span className="line-clamp-1" style={{ color: 'var(--shopli-navy)' }}>
            {headline}
          </span>
        </nav>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10 fade-in">
          <ProductGallery key={product.id} photos={photos} title={product.title} region={region} productId={product.id} rtl={rtl} labels={copy.photos}>
              <SaveButton product={product} region={region} lang={lang} priceIsCurrent={!priceDay} />
              {drop && (
                <span
                  className="price-stamp price-stamp--drop absolute top-4 end-4"
                  style={{ fontSize: '0.9rem', padding: '0.3rem 0.6rem' }}
                >
                  <span dir="ltr">−{drop.pct}%</span> · {copy.verified}
                </span>
              )}
          </ProductGallery>

          {/* Details */}
          <div className="flex flex-col">
            <h1
              className="text-3xl sm:text-5xl font-bold leading-[1.05] tracking-tight mb-2"
              style={{ color: 'var(--shopli-navy)' }}
              title={product.originalTitle || undefined}
            >
              {headline}
            </h1>
            {headline !== product.title && (
              <p className="text-xs leading-snug mb-3 line-clamp-2" style={{ color: 'var(--shopli-warm-gray)' }}>
                {product.title}
              </p>
            )}

            <div className="flex items-center gap-2 mb-4 flex-wrap">
              {stars > 0 && (
                <div className="flex items-center gap-1">
                  <Icon name="star" size={16} className="text-yellow-500" />
                  <span className="text-sm font-semibold" style={{ color: 'var(--shopli-navy)' }}>
                    {ratingDisplay(product.rating)}
                  </span>
                </div>
              )}
              {/*
                Was product.reviewCount, which reads last_5_days_trade_count —
                a field the affiliate API does not return, so this said "0" on
                every product and rendered nothing at all. The count now comes
                from the buyer reviews themselves.
              */}
              {reviews && reviews.ratingCount > 0 && (
                <a href="#buyer-reviews" className="text-xs hover:underline" style={{ color: 'var(--shopli-warm-gray)' }}>
                  ({reviews.ratingCount.toLocaleString(lang === 'he' ? 'he-IL' : 'en-US')}{' '}
                  {rtl ? 'דירוגים מקונים' : 'buyer ratings'})
                </a>
              )}
            </div>

            <div className="flex items-baseline gap-2 mb-1 flex-wrap">
              <span
                className="price-mono text-4xl sm:text-5xl font-bold"
                style={{ color: 'var(--shopli-ink)' }}
                dir="ltr"
              >
                {config.currencySymbol}
                {product.price.toFixed(2)}
              </span>
              {drop && (
                <span className="text-base sm:text-lg tabular-nums" style={{ color: 'var(--shopli-warm-gray)' }} dir="ltr">
                  <span className="line-through">
                    {config.currencySymbol}
                    {drop.wasPrice.toFixed(2)}
                  </span>
                </span>
              )}
            </div>
            <p className="mb-0.5 text-xs" style={{ color: 'var(--shopli-warm-gray)' }} data-price-country={config.defaultShipTo}>
              {PRICE_FOR[region]}
            </p>
            <p className="mb-5 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
              {checkedOn ? (
                checkedOn
              ) : drop ? (
                <>
                  {copy.was} {config.currencySymbol}
                  {drop.wasPrice.toFixed(2)} · {dateFmt(drop.wasDay)} · {copy.verified} <span dir="ltr">−{drop.pct}%</span>
                </>
              ) : listPrice != null ? (
                <>
                  {copy.listPrice}: <span className="line-through" dir="ltr">{config.currencySymbol}{listPrice.toFixed(2)}</span>
                </>
              ) : null}
            </p>

            <div className="mb-5">
              <a
                href={outHref(product.affiliateLink, product.id)}
                target="_blank"
                rel="nofollow sponsored noopener noreferrer"
                ref={mainBuyRef}
                data-cta="pdp_main"
                className="btn-primary w-full text-lg py-4"
                data-product-id={product.id}
                data-product-title={product.title}
                data-price={product.price.toFixed(2)}
                data-currency={config.currencySymbol}
                data-category={product.category || ''}
                data-region={region}
              >
                {copy.cta}
                <Icon name="external" size={16} rtl={rtl} />
              </a>
              {otherStore && (
                <OtherStoreLine
                  offer={otherStore}
                  region={region}
                  lang={lang}
                  currencySymbol={config.currencySymbol}
                  ourPrice={product.price}
                  productId={product.id}
                />
              )}
              {trust.length > 0 && (
                <p className="mt-3 text-sm font-medium flex flex-wrap gap-x-3 gap-y-1" style={{ color: 'var(--shopli-navy)' }}>
                  {trust.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1">
                      <span aria-hidden="true" style={{ color: 'var(--shopli-teal)' }}>✓</span>
                      {t}
                    </span>
                  ))}
                </p>
              )}
              <p className="mt-1 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                {copy.note}
              </p>
              <PriceDropAlert key={product.id} productId={product.id} region={region} rtl={rtl} placement="pdp_main" price={product.price} currencySymbol={config.currencySymbol} />
            </div>

            {picks && (
              <ReturnCompare region={region} lang={lang} rtl={rtl} sym={config.currencySymbol} source={{ id: productId, price: product.price, currency: product.currency || config.currency }} picks={picks} />
            )}

            <RegionHint region={region} productId={product.id} price={product.price} />

            {/* IL landed-cost breakdown: duty-free under $75 vs +18% VAT */}
            {region === 'il' && (
              <LandedCostBadge
                variant="full"
                price={product.price}
                currency={product.currency || config.currency}
                freeShipping={product.freeShipping}
              />
            )}

            <VerdictCard
              verdict={verdict}
              spark={sparkline}
              rating={product.rating}
              ratingCount={reviews && reviews.ratingCount > 0 ? reviews.ratingCount : null}
              currencySymbol={config.currencySymbol}
              rtl={rtl}
              drop={drop}
              priceNow={product.price}
            />

            <CheaperListing
              productId={product.id}
              region={region}
              lang={lang}
              currencySymbol={config.currencySymbol}
            />

            {hasPdpPicks(picks) && (
              <PdpPicks region={region} lang={lang} rtl={rtl} sym={config.currencySymbol} source={{ id: productId, price: product.price, currency: product.currency || config.currency }} picks={picks} layout="phone" />
            )}


            <div className="flex flex-wrap gap-3 mb-6">
              {product.freeShipping && (
                <span className="badge-shipping inline-flex items-center gap-1">
                  <Icon name="truck" size={12} />
                  {rtl ? 'משלוח חינם' : 'Free shipping'}
                </span>
              )}
              {product.category && (
                <span
                  className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-[#FFF4E4]"
                  style={{ color: 'var(--shopli-warm-gray)' }}
                >
                  <Icon name="tag" size={10} />
                  {product.category}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 mb-2">
              <ShareBar
                title={product.title}
                url={pageUrl}
                pageType="product"
                region={region}
                locale={lang}
                rtl={rtl}
                size="md"
              />
            </div>
          </div>
        </div>

        {hasPdpPicks(picks) && (
          <PdpPicks region={region} lang={lang} rtl={rtl} sym={config.currencySymbol} source={{ id: productId, price: product.price, currency: product.currency || config.currency }} picks={picks} layout="desktop" />
        )}

        {/* What buyers say — real reviews, clearly attributed to AliExpress */}
        {reviews && (
          <div id="buyer-reviews" className="scroll-mt-24">
            <BuyerReviews
              reviews={reviews}
              rtl={rtl}
              lang={lang}
              buy={
                product
                  ? {
                      href: outHref(product.affiliateLink, product.id),
                      label: copy.cta,
                      price: `${config.currencySymbol}${product.price.toFixed(2)}`,
                      priceNote: checkedOn ? `(${checkedOn})` : copy.now,
                      product: {
                        id: product.id,
                        title: product.title,
                        price: product.price.toFixed(2),
                        currency: config.currencySymbol,
                        category: product.category || '',
                        region,
                      },
                    }
                  : null
              }
            />
          </div>
        )}

        {/* Specs */}
        <section className="mt-10 fade-in" aria-label={rtl ? 'מפרט' : 'Specifications'}>
          <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
            {rtl ? 'מפרט' : 'Specifications'}
          </h2>
          <p className="text-sm leading-relaxed mb-3 max-w-3xl" style={{ color: 'var(--shopli-warm-gray)' }}>
            {about}
          </p>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 bg-white rounded-2xl p-4 sm:p-6" style={{ boxShadow: 'var(--shopli-shadow)' }}>
            {specs.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-4 text-sm border-b border-gray-50 pb-2">
                <dt style={{ color: 'var(--shopli-warm-gray)' }}>{row.label}</dt>
                <dd className="font-medium text-end" style={{ color: 'var(--shopli-navy)' }}>
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {!hasPdpPicks(picks) && (
          <PdpRail
            region={region}
            tier={rail.tier}
            items={rail.items}
            heading={rail.tier === 'similar' ? copy.similar : copy.popular}
            currencySymbol={config.currencySymbol}
            rtl={rtl}
            lang={lang}
          />
        )}

        {/* FAQ */}
        <section className="mt-8 fade-in" aria-label="FAQ">
          <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
            {rtl ? 'שאלות נפוצות' : 'Frequently asked questions'}
          </h2>
          <div className="space-y-3">
            {faq.map((item) => (
              <details
                key={item.q}
                className="bg-white rounded-2xl p-4" style={{ boxShadow: 'var(--shopli-shadow)' }}
              >
                <summary className="text-sm font-semibold cursor-pointer" style={{ color: 'var(--shopli-navy)' }}>
                  {item.q}
                </summary>
                <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Related collections */}
        {related.length > 0 && (
          <section className="mt-8 fade-in" aria-label={rtl ? 'קולקציות קשורות' : 'Related collections'}>
            <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
              {rtl ? 'קולקציות שאולי יעניינו אותך' : 'Related collections'}
            </h2>
            <div className="flex flex-wrap gap-2">
              {related.map((c) => (
                <a
                  key={c.slug}
                  href={`/${region}/collection/${c.slug}`}
                  className="text-sm px-3 py-1.5 rounded-full hover:shadow transition-shadow" style={{ background: tileBg(c.slug), color: 'var(--shopli-navy)' }}
                >
                  {c.name}
                </a>
              ))}
            </div>
          </section>
        )}
        {/* Phone: the buy button stays in reach while reading the verdict and reviews. */}
        {/* Keep the footer's last lines clear of the fixed bar on phones. */}
        <style>{'@media (max-width: 767px) { footer { padding-bottom: 96px; } }'}</style>
        <div
          className="md:hidden fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 px-4 pt-3 transition-transform duration-200 ease-out"
          aria-hidden={mainBuyInView}
          {...({ inert: mainBuyInView ? '' : undefined } as object)}
          style={{
            transform: mainBuyInView ? 'translateY(110%)' : 'none',
            background: '#FFF4E4',
            borderTop: '1px solid var(--shopli-line)',
            boxShadow: '0 -8px 24px rgba(60, 30, 0, 0.08)',
            paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
          }}
        >
          <div className="flex flex-col leading-tight">
            <span className="price-mono font-bold text-lg" dir="ltr" style={{ color: '#141414' }}>
              {config.currencySymbol}
              {product.price.toFixed(2)}
            </span>
            <span className="text-xs" style={{ color: '#5C554C' }}>
              {drop ? (
                <>
                  <span className="line-through" dir="ltr">{config.currencySymbol}{drop.wasPrice.toFixed(2)}</span>{' '}
                  <span dir="ltr">−{drop.pct}%</span>
                </>
              ) : (
                checkedOn || copy.now
              )}
            </span>
          </div>
          <a
            href={outHref(product.affiliateLink, product.id)}
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            data-cta="pdp_sticky"
            className="flex-1 inline-flex items-center justify-center gap-1.5 text-center font-bold rounded-full py-3 whitespace-nowrap transition-transform duration-150 active:scale-[0.97]"
            style={{ background: 'var(--shopli-orange)', boxShadow: '0 1px 2px rgba(60, 30, 0, 0.12), inset 0 -2px 0 rgba(0, 0, 0, 0.1)', color: '#141414' }}
            data-product-id={product.id}
            data-product-title={product.title}
            data-price={product.price.toFixed(2)}
            data-currency={config.currencySymbol}
            data-category={product.category || ''}
            data-region={region}
          >
            {copy.cta}
            <Icon name="external" size={16} rtl={rtl} />
          </a>
        </div>
      </main>

    </>
  );
}

/**
 * The daily sweep's copy of a product, shaped like a live one. Used only when
 * the live by-id call comes back empty, so a flaky API call no longer turns a
 * product we featured yesterday into a dead end.
 */
async function storedProduct(id: string, region: string): Promise<SearchProduct | null> {
  const [row, copy] = await Promise.all([getFeedProduct(id, region), getProductCopy(id, region)]);
  if (!row || !(row.price > 0)) return copy;
  if (copy?.pricedAt && copy.pricedAt >= row.pricedAt) return copy;
  return {
    id: row.id,
    sku: '',
    title: row.title,
    price: row.price,
    originalPrice: null,
    currency: row.currency,
    imageUrl: row.imageUrl,
    images: copy?.images ?? [],
    affiliateLink: trackedBuyLink(row.id),
    rating: row.rating,
    reviewCount: 0,
    volume: row.volume || 0,
    category: row.productType || '',
    categoryPath: row.productType || '',
    shopName: row.brand || '',
    shopId: '',
    discount: '',
    commissionRate: 0,
    freeShipping: false,
    pricedAt: row.pricedAt,
  };
}

export const getServerSideProps: GetServerSideProps<ProductPageProps> = async (context) => {
  const region = ((context.params?.region as string) || 'eu') as RegionCode;
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';
  const productId = String(context.params?.id || '');

  if (!productId) {
    return { notFound: true };
  }

  let live: SearchProduct | undefined;
  // Dual-source: AliExpress → demo catalog. Both miss → hard 404 (not soft-404 props).
  const product = await resolvePdpProduct(productId, region, config.currency, {
    getProductsByIds: async (ids, r) => {
      const found = await getProductsByIds(ids, r);
      live = found[0];
      if (live) waitUntil(Promise.all([saveProductCopy(r, live), recordVisitPrice(r, live)]));
      return found;
    },
    getStoredProduct: storedProduct,
    getDemoProductById,
    // Past this, a tap on a product card shows our stored copy instead of
    // hanging on a slow AliExpress answer.
    liveBudgetMs: 3000,
  });
  if (!product) {
    return pdpGsspWhenMissing();
  }

  const lang = config.lang || 'en';
  const collName = (c: CollectionDef) =>
    c.name?.[lang] || c.name?.en || c.tag?.[lang] || c.tag?.en || c.slug;

  // Buyer reviews, from the read-through store (lib/review-store.ts): a cached
  // row costs one cheap query, and only a product nobody has opened in a week
  // pays a live fetch. Bounded tightly and null on any failure — this section
  // enriches the page, it must never be why the page is slow or blank.
  const related = relatedCollections(product);
  const feedName = (c: CollectionDef) => c.name?.[lang] || c.name?.en || c.slug;
  // A similar item at another store, only where that store's feed is set up (lib/stores.ts).
  const otherStores = storesIn(region);
  const [reviews, history, rail, family, otherStore] = await Promise.all([
    getProductReviews(productId, region, { timeoutMs: 2500 }),
    // Time-boxed: a cold database must not hold the page; no history just
    // means "new to our tracking".
    Promise.race([
      getPriceHistory(productId, region),
      new Promise<Awaited<ReturnType<typeof getPriceHistory>>>((resolve) => setTimeout(() => resolve([]), 1500)),
    ]),
    // On il the stored titles need the Hebrew overrides to read well, so a rail that runs out of time is left out.
    capped(
      getRecommendationCatalogue(region).then(async (catalogue) => {
        if (!catalogue) return null;
        const seed = {
          id: productId,
          title: product.title,
          price: product.price,
          currency: product.currency || config.currency,
          categoryPath: product.categoryPath,
          // The feed names a product's collection the way the daily sweep does.
          collection: related[0] ? feedName(related[0]) : '',
        };
        const { tier, items } = recommendFromCatalogue([seed], catalogue, { spreadKey: productId });
        const set = related.find((c) => !BROAD_SETS.has(c.slug));
        const found = pdpPicksFromCatalogue({ ...seed, theme: set ? feedName(set) : '' }, catalogue, { spreadKey: productId });
        const local = (i: Recommendation) => (i.currency === config.currency ? i : { ...i, price: null });
        const lists = [items, found.instead, found.with, found.surprise];
        // One lookup for every list; then cut back at the same lengths.
        const all = (await withHebrewTitles(region, lists.flat(), (i) => i.productId)).map(local);
        const [titled, instead, withIt, surprise] = lists.map((l, n) => {
          const at = lists.slice(0, n).reduce((sum, x) => sum + x.length, 0);
          return all.slice(at, at + l.length);
        });
        return { tier, items: titled, picks: { instead, with: withIt, surprise } };
      }).catch((e) => {
        console.warn('pdp rail failed', region, String(e).slice(0, 300));
        return null;
      }),
      null,
      1000
    ),
    // Other listings of this item, to tell a thin or duplicate page from a real one.
    // Null (timed out or failed) leaves the page indexable: no answer is not a verdict.
    Promise.race([getFamily(productId, region), new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200))]),
    otherStores.length
      ? capped(
          findOtherStoreOffer(
            { title: product.originalTitle || product.title, price: product.price, currency: product.currency || config.currency },
            region,
            otherStores
          ),
          null,
          800
        )
      : Promise.resolve(null),
  ]);
  // Cache at the edge so repeat views don't re-hit the AliExpress API — but
  // only once we actually have a product. This header used to be set before
  // the fetch, so a rate-limited call pinned "Product not found" over a live
  // product for ten minutes.
  //
  // The stale window is what keeps long-tail pages fast: a cold render costs
  // ~3.2 s (two AliExpress calls, then the stored-copy fallback), and with a
  // 1 h window almost every crawler and AI-bot visit to a product page landed
  // cold. Inside the window the edge answers at once and re-renders in the
  // background, so the following view gets fresh price data. 6 h, not a day:
  // the page emits offers.price in its Product markup.
  //
  // A stored or demo copy, or a page whose rail could not be read, keeps a
  // short fresh period so the background re-render fills it in on the next view.
  cacheIfNotEmpty(
    context.res,
    !!product,
    product === live && isPromotionLink(product.affiliateLink) && rail
      ? PRICE_PAGE_CACHE
      : 'public, s-maxage=60, stale-while-revalidate=1800'
  );

  const verdict = computeVerdict({ priceNow: product.price, rating: product.rating, history });
  const drop = priceDropProof({ priceNow: product.price, history });
  const priceDay = product.pricedAt && !isPriceFresh(product.pricedAt) ? product.pricedAt.slice(0, 10) : null;

  const readings = family?.self?.readings ?? family?.regions?.find((r) => r.region === region)?.readings ?? recordedReadings(history);
  const indexDecision = pageIndexDecision(
    {
      id: productId,
      region,
      title: product.originalTitle || product.title,
      price: product.price,
      rating: product.rating || 0,
      volume: product.volume || 0,
      imageUrl: product.imageUrl || '',
      readings,
    },
    family,
    (DEMO_PRODUCT_IDS as readonly string[]).includes(productId)
  );

  const description = product ? buildPdpMetaDescription(product, config.lang || 'en') : '';
  const { pros, cons } = product
    ? buildPdpProsCons(product, rtl)
    : { pros: [] as string[], cons: [] as string[] };

  return {
    props: {
      region,
      config,
      product,
      productId,
      rtl,
      description,
      specs: buildPdpSpecs(product, rtl),
      pros,
      cons,
      faq: product ? buildPdpFaq(product, rtl) : [],
      related: related.map((c) => ({ slug: c.slug, name: collName(c) })),
      rail: rail ? { tier: rail.tier, items: rail.items } : { tier: 'similar' as RecommendTier, items: [] as Recommendation[] },
      picks: rail?.picks ?? null,
      reviews,
      otherStore,
      verdict,
      drop: priceDay ? null : drop,
      priceDay,
      indexing: { noindex: !indexDecision.index, canonicalId: indexDecision.canonicalId, hideFromGoogle: hideProductFromGoogle(region, family?.regions, family?.asked) },
      sparkline: verdict.kind === 'new' ? { solid: [], gaps: [] } : sparklineSegments(history, product.price, 320, 72),
    },
  };
};
