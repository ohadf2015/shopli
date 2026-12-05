import { GetServerSideProps } from 'next';
import { aliexpressIdFromInput } from '../../lib/ae-link';
import { parseProductRef, resolveShortLink } from '../../lib/agent';
import { watchProduct } from '../../lib/trend-velocity';
import { useRouter } from 'next/router';
import { FormEvent, useEffect, useState } from 'react';
import { trackSearchResultsViewed } from '../../lib/analytics';
import Header from '../../components/Header';
import Icon from '../../components/icons';
import ProductCard from '../../components/ProductCard';
import SortBar from '../../components/SortBar';
import { sortProducts, type SortKey } from '../../lib/sort-products';
import SeoHead from '../../components/SeoHead';
import { getRegion, isValidRegion, RegionCode, RegionConfig } from '../../lib/regions';
import { breadcrumbJsonLd, itemListJsonLd, productJsonLd, SITE_URL } from '../../lib/seo';
import type { SearchProduct } from '../../lib/aliexpress';
import { cacheIfNotEmpty, offersChecked } from '../../lib/cache';
import { endedProduct } from '../../lib/ended-products';

const SEARCH_PRICE_CAP_MS = 3000;

interface SearchPageProps {
  region: RegionCode;
  config: RegionConfig;
  query: string;
  products: SearchProduct[];
  rtl: boolean;
  error: string | null;
  /** Set when an ended listing redirected here: its id and name in the page's language. */
  ended?: { id: string; name: string } | null;
}

export default function SearchPage({
  region,
  config,
  query: initialQuery,
  products,
  rtl,
  error,
  ended = null,
}: SearchPageProps) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [sort, setSort] = useState<SortKey>('default');
  const lang = config.lang || 'en';

  useEffect(() => {
    if (!initialQuery) return;
    trackSearchResultsViewed({ region, results_count: products.length, query_length: initialQuery.length });
  }, [initialQuery, region, products.length]);

  useEffect(() => {
    if (!ended) return;
    try {
      window.posthog?.capture('ended_product_search_view', { product_id: ended.id, region, results: products.length });
    } catch {
      /* analytics must never break the page */
    }
  }, [ended, region, products.length]);

  const pageUrl = `${SITE_URL}/${region}/search${initialQuery ? `?q=${encodeURIComponent(initialQuery)}` : ''}`;
  const title = initialQuery
    ? rtl
      ? `חיפוש: ${initialQuery} | שופלי`
      : `Search: ${initialQuery} | Shopli`
    : rtl
      ? 'חיפוש מוצרים | שופלי'
      : 'Search products | Shopli';
  const description = initialQuery
    ? rtl
      ? `תוצאות חיפוש עבור "${initialQuery}" מאליאקספרס — מחירים, דירוגים ודילים.`
      : `Search results for "${initialQuery}" on AliExpress — prices, ratings and deals.`
    : rtl
      ? 'חפשו מוצרים מאליאקספרס. השוו מחירים ומצאו דילים.'
      : 'Search AliExpress products. Compare prices and find deals.';

  const structuredData: Record<string, unknown>[] = [
    breadcrumbJsonLd([
      { name: rtl ? 'דף הבית' : 'Home', url: `${SITE_URL}/${region}` },
      { name: rtl ? 'חיפוש' : 'Search', url: `${SITE_URL}/${region}/search` },
      ...(initialQuery
        ? [{ name: initialQuery, url: pageUrl }]
        : []),
    ]),
  ];

  if (products.length > 0) {
    structuredData.push(
      itemListJsonLd(
        title.replace(' | Shopli', '').replace(' | שופלי', ''),
        pageUrl,
        products.map((p, i) => ({
          name: p.title,
          url: p.affiliateLink || pageUrl,
          image: p.imageUrl,
          position: i + 1,
        }))
      )
    );
    for (const p of products.slice(0, 8)) {
      structuredData.push(
        productJsonLd({
          title: p.title,
          description: p.title,
          image: p.imageUrl,
          url: p.affiliateLink || pageUrl,
          seller: p.shopName,
          price: p.price,
          currency: p.currency || config.currency,
          sku: p.id,
          region,
        })
      );
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = q.trim();
    if (!next) return;
    router.push(`/${region}/search?q=${encodeURIComponent(next)}`);
  };

  return (
    <>
      <SeoHead
        region={region}
        path="/search"
        title={title}
        description={description}
        canonical={pageUrl}
        noindex={!initialQuery}
        jsonLd={structuredData}
      />
      <Header currentRegion={region} dir={config.direction} />

      <main
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16"
        style={{ fontFamily: rtl ? "var(--font-assistant), system-ui, sans-serif" : undefined }}
      >
        <nav
          className="flex items-center gap-2 text-xs mb-4 flex-wrap"
          style={{ color: 'var(--shopli-warm-gray)' }}
          aria-label="Breadcrumb"
        >
          <a href={`/${region}`} className="hover:underline">
            {rtl ? 'דף הבית' : 'Home'}
          </a>
          <span>/</span>
          <span style={{ color: 'var(--shopli-navy)' }}>
            {rtl ? 'חיפוש' : 'Search'}
          </span>
          {initialQuery && (
            <>
              <span>/</span>
              <span className="truncate max-w-[12rem]" style={{ color: 'var(--shopli-navy)' }}>
                {initialQuery}
              </span>
            </>
          )}
        </nav>

        <h1
          className="text-2xl md:text-3xl font-extrabold mb-4"
          style={{ color: 'var(--shopli-navy)' }}
        >
          {rtl ? 'חיפוש מוצרים' : 'Search products'}
        </h1>

        {ended && products.length > 0 && (
          <p
            className="text-sm sm:text-base mb-4 max-w-xl rounded-xl px-4 py-3"
            style={{ background: '#FFF4E4', color: 'var(--shopli-navy)' }}
            role="status"
          >
            {rtl
              ? `המוצר "${ended.name}" כבר לא נמכר באליאקספרס. אלה המוצרים הדומים שנמכרים שם היום.`
              : `The ${ended.name} is no longer sold on AliExpress. These are the closest listings on sale there today.`}
          </p>
        )}

        <form onSubmit={onSubmit} className="flex gap-2 mb-8 max-w-xl" role="search">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={rtl ? 'חפשו או הדביקו קישור מאליאקספרס' : 'Search or paste an AliExpress link'}
            className="flex-1 min-w-0 px-4 py-3 text-sm rounded-xl border border-[#141414] focus:outline-none focus:ring-2 focus:ring-orange-200"
            style={{ color: 'var(--shopli-navy)' }}
            autoFocus
          />
          <button type="submit" className="btn-primary shrink-0">
            <Icon name="search" size={16} />
            {rtl ? 'חפש' : 'Search'}
          </button>
        </form>

        {error && (
          <p className="text-sm text-red-600 mb-4" role="alert">
            {error}
          </p>
        )}

        {initialQuery && (
          <p className="text-sm mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>
            {rtl
              ? `${products.length} תוצאות עבור "${initialQuery}"`
              : `${products.length} results for "${initialQuery}"`}
          </p>
        )}

        {products.length > 3 && <SortBar value={sort} onChange={setSort} lang={lang} />}

        {products.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4">
            {sortProducts(products, sort).map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                currencySymbol={config.currencySymbol}
                rtl={rtl}
                locale={lang}
                region={region}
                category={initialQuery ? `search: ${initialQuery}` : 'search'}
                showCompareLink
              />
            ))}
          </div>
        ) : initialQuery ? (
          <div className="text-center py-16 rounded-xl border border-dashed border-[#141414] bg-[#FFF4E4]/50">
            <Icon name="search" size={32} className="mx-auto mb-3 opacity-40" />
            <p className="font-semibold mb-1" style={{ color: 'var(--shopli-navy)' }}>
              {rtl ? 'לא נמצאו מוצרים' : 'No products found'}
            </p>
            <p className="text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>
              {rtl ? 'נסו מילת חיפוש אחרת או עברו לקטגוריות' : 'Try another query or browse categories'}
            </p>
            <a
              href={`/${region}#categories`}
              className="inline-block mt-4 text-sm font-semibold"
              style={{ color: 'var(--shopli-orange-text)' }}
            >
              {rtl ? 'לקטגוריות ←' : 'Browse categories →'}
            </a>
          </div>
        ) : null}
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async ({ params, query, res }) => {
  const region = ((params?.region as string) || 'eu') as RegionCode;
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';
  const q = typeof query?.q === 'string' ? query.q.trim() : '';
  const endedListing = endedProduct(query?.ended);
  const ended = endedListing
    ? { id: String(query.ended), name: rtl ? endedListing.name.he : endedListing.name.en }
    : null;

  // A pasted AliExpress link goes to our page for it, where the verdict answers
  // "is this a good deal?", and joins the daily price record so that verdict fills in.
  const pasted = aliexpressIdFromInput(q);
  const ref = pasted ? { id: pasted } : parseProductRef(q);
  if (ref) {
    const pastedId = 'id' in ref ? ref.id : await resolveShortLink(ref.shortUrl);
    if (pastedId) {
      await Promise.race([watchProduct(region, { id: pastedId }), new Promise((r) => setTimeout(r, 800))]);
      return { redirect: { destination: `/${region}/product/${pastedId}`, permanent: false } };
    }
    return {
      props: {
        region,
        config,
        query: q,
        products: [],
        rtl,
        error: rtl
          ? 'הקישור הזה לא הוביל למוצר באליאקספרס. פתחו אותו והעתיקו את הכתובת של דף המוצר.'
          : "That link didn't lead to an AliExpress product. Open it, then copy the address of the product page.",
      },
    };
  }

  let products: SearchProduct[] = [];
  let error: string | null = null;

  if (q) {
    try {
      const { searchAliExpress, withProductPageOffers } = await import('../../lib/aliexpress');
      const { filterQuality } = await import('../../lib/quality');
      // Same floor as every other surface — a search result is a recommendation.
      const { rankByQuery } = await import('../../lib/search-rank');
      const found = rankByQuery(filterQuality(await searchAliExpress(q, region, 40)), q).slice(0, 20);
      products = await withProductPageOffers(found, region, SEARCH_PRICE_CAP_MS);
    } catch (e: any) {
      error = e?.message || String(e);
    }
  }

  cacheIfNotEmpty(res, products.length > 0 && offersChecked(products), 'public, s-maxage=120, stale-while-revalidate=600');

  return {
    props: {
      region,
      config,
      query: q,
      products: JSON.parse(JSON.stringify(products)),
      rtl,
      error,
      ended,
    },
  };
};
