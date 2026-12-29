import { kitUi } from '../../../lib/mood-i18n/ui';
import { GetServerSideProps } from 'next';
import Header from '../../../components/Header';
import Icon from '../../../components/icons';
import BrowseNext from '../../../components/BrowseNext';
import SeoHead from '../../../components/SeoHead';
import ShareBar from '../../../components/ShareBar';
import { getRegion, isValidRegion, RegionCode } from '../../../lib/regions';
import RelatedReads from '../../../components/RelatedReads';
import { collectionLinks } from '../../../lib/related-links';
import { collectionsForComparison } from '../../../lib/related-content';
import { trackCompareNextAction } from '../../../lib/analytics';
import { compareT, makeTr } from '../../../lib/compare-i18n';
import { COMPARISON_PUBLISHED, comparisonServes, getComparison } from '../../../lib/comparisons';
import { collectionByline, guideCopy } from '../../../lib/collection-content';
import { headlineListing } from '../../../lib/compare-pick';
import { COMPARE_SIDES, fitsSide } from '../../../lib/compare-sides';
import { productImage } from '../../../lib/img';
import { articleJsonLd, breadcrumbJsonLd, isEnglishCopy, productJsonLd, SITE_URL } from '../../../lib/seo';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE, offersChecked } from '../../../lib/cache';
import { outHref } from '../../../lib/out-link';
import { tagged } from '../../../lib/call-source';

export default function ComparisonPage({ region, config, comparison, prod1Items, prod2Items, rtl, error }: any) {
  if (error) {
    return <div className="p-20 text-center" style={{ color: 'var(--shopli-warm-gray)' }}>Error: {error}</div>;
  }

  const lang = config?.lang || 'en';
  const t = (obj: any) => guideCopy(obj, lang, region);

  const c = comparison;
  if (!c) return null;
  const tr = makeTr(lang);
  const side = (prod: any) => {
    const own = { ...prod, ...prod.localized?.[lang] };
    const priced = (lines: string[]) => lines.map((line) => t({ en: line }));
    return { ...own, pros: priced(own.pros), cons: priced(own.cons) };
  };
  const sides = [side(c.product1), side(c.product2)];

  const hasLiveDeals = (prod1Items?.length || 0) + (prod2Items?.length || 0) > 0;
  const deadLanding = !hasLiveDeals;
  const listingGone = !!c.listings && !(prod1Items?.length && prod2Items?.length);
  const verdictTeaser = (() => {
    const [first = '', second] = (t(c.verdict) || '').split(/(?<=[.!?])\s+/);
    const both = second ? `${first} ${second}` : first;
    if (both.length <= 260) return both;
    return first.length > 180 ? first.slice(0, 177) + '…' : first;
  })();

  const pageUrl = `${SITE_URL}/${region}/compare/${c.slug}`;
  const title = `${t(c.title)} | ${rtl ? 'שופלי' : 'Shopli'}`;
  const description = t(c.metaDesc);
  const published = c.published || COMPARISON_PUBLISHED;
  const byline = collectionByline(published, lang);

  const structuredData: Record<string, unknown>[] = [
    breadcrumbJsonLd([
      { name: rtl ? 'דף הבית' : 'Home', url: `${SITE_URL}/${region}` },
      { name: rtl ? 'השוואות' : 'Comparisons', url: `${SITE_URL}/${region}/compare/french-press-vs-drip` },
      { name: t(c.title), url: pageUrl },
    ]),
    articleJsonLd({
      headline: t(c.title),
      description,
      url: pageUrl,
      datePublished: published,
    }),
  ];

  // Product schema with Offers for comparison sides
  for (const item of [prod1Items?.[0], prod2Items?.[0]]) {
    if (item?.title) {
      structuredData.push(
        productJsonLd({
          title: item.title,
          description: item.title,
          image: item.imageUrl || item.image,
          url: item.id ? `${SITE_URL}/${region}/product/${encodeURIComponent(item.id)}` : pageUrl,
          seller: item.shopName,
          price: typeof item.price === 'number' ? item.price : parseFloat(item.price) || undefined,
          currency: item.currency || config?.currency,
          sku: item.id,
          region,
        })
      );
    }
  }

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/compare/${c.slug}`}
        title={title}
        description={description}
        ogType="article"
        noindex={deadLanding || listingGone}
        hideFromGoogle={isEnglishCopy(`/${region}/compare/`) && (!c.listings || !!c.listings.eu)}
        hreflang={c.listings ? Object.keys(c.listings) : undefined}
        jsonLd={structuredData}
      />
      <Header currentRegion={region} dir={config?.direction} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16">
        <div className="flex items-center gap-2 text-xs mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>
          <a href={`/${region}`}>{kitUi(config?.lang).home}</a> <span>/</span>
          <span style={{ color: 'var(--shopli-navy)' }}>{t(c.title)}</span>
        </div>

        <h1 className="text-2xl md:text-4xl font-extrabold mb-4" style={{ color: 'var(--shopli-navy)' }}>{t(c.title)}</h1>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <p className="text-sm font-semibold" style={{ color: 'var(--shopli-warm-gray)' }}>
            <time dateTime={byline.iso}>{byline.text}</time>
          </p>
          <ShareBar
            title={t(c.title)}
            url={pageUrl}
            description={description}
            pageType="compare"
            region={region}
            locale={lang}
            rtl={rtl}
            googleFavorites
          />
        </div>
        <section
          className="mb-6 rounded-xl border border-orange-100 bg-gradient-to-r from-orange-50 to-amber-50 p-4 sm:p-5"
          aria-label={tr('Quick pick', 'בחירה מהירה')}
          data-compare-above-fold="1"
        >
          <p className="text-xs font-semibold uppercase tracking-wider mb-1 inline-flex items-center gap-1" style={{ color: 'var(--shopli-orange-text)' }}>
            <Icon name="check" size={12} />
            {tr('Quick pick', 'בחירה מהירה')}
          </p>
          <p className="text-sm font-medium mb-3 leading-snug" style={{ color: 'var(--shopli-navy)' }}>
            {deadLanding
              ? tr('We could not load live deals for this comparison. Keep browsing trending or search on-site.', 'לא הצלחנו לטעון דילים חיים להשוואה הזו. המשיכו לטרנדים או חפשו באתר.')
              : verdictTeaser}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {sides.map((prod: any, i: number) => {
              const pick = headlineListing(i === 0 ? prod1Items : prod2Items);
              return (
                <a
                  key={prod.keyword}
                  href={pick ? `/${region}/product/${encodeURIComponent(pick.id!)}` : `/${region}/search?q=${encodeURIComponent(COMPARE_SIDES[c.slug]?.[i].keywords[0] ?? prod.keyword)}`}
                  onClick={() =>
                    trackCompareNextAction({
                      region,
                      surface: 'compare_article',
                      target: pick ? 'pdp' : 'search',
                      ...(pick ? { product_id: String(pick.id) } : {}),
                    })
                  }
                  className="flex flex-col items-center justify-center gap-1 rounded-lg border border-[#141414] bg-white p-3 text-center"
                  data-compare-exit={pick ? 'pdp' : 'search'}
                >
                  {pick ? (
                    <img {...productImage(pick.imageUrl || pick.image, 120)} alt="" className="h-16 w-16 object-contain" />
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-[#FFF4E4]" style={{ color: 'var(--shopli-orange-text)' }}>
                      <Icon name="search" size={28} />
                    </span>
                  )}
                  <span className="flex flex-1 items-center text-sm font-bold leading-tight" style={{ color: 'var(--shopli-navy)' }}>{prod.name}</span>
                  {pick ? (
                    <>
                      <span className="text-xs line-clamp-1" style={{ color: 'var(--shopli-warm-gray)' }}>{pick.title}</span>
                      <span className="text-base font-bold tabular-nums" style={{ color: 'var(--shopli-orange-text)' }} dir="ltr">
                        {config?.currencySymbol || ''}{pick.price.toFixed(2)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-xs line-clamp-1" style={{ color: 'var(--shopli-warm-gray)' }}>{tr.t(compareT.noMatch, null)}</span>
                      <span className="text-base font-bold" style={{ color: 'var(--shopli-orange-text)' }}>{tr.t(compareT.searchResults, null)}</span>
                    </>
                  )}
                </a>
              );
            })}
          </div>
          {deadLanding ? (
            <a
              href={`/${region}/trending`}
              onClick={() => trackCompareNextAction({ region, surface: 'compare_article', target: 'trending' })}
              className="btn-primary justify-center text-sm mt-3 w-full sm:w-auto"
              data-compare-exit="trending"
            >
              {tr('Trending now', 'טרנדים עכשיו')}
            </a>
          ) : (
            <a href="#listings" className="btn-primary justify-center text-sm mt-3 w-full sm:w-auto">
              {tr.t(compareT.seeListings, null)}
            </a>
          )}
        </section>

        <p className="max-w-3xl text-base leading-relaxed mb-6" style={{ color: 'var(--shopli-warm-gray)' }}>{t(c.intro)}</p>

        {/* Side-by-side comparison */}
        <div id="listings" className="grid md:grid-cols-2 gap-6 mb-10 scroll-mt-24">
          {sides.map((prod: any, pi: number) => {
            const items = pi === 0 ? prod1Items : prod2Items;
            return (
              <div key={pi} className="bg-white rounded-xl  border border-[#141414] p-6">
                <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>{prod.name}</h2>

                <div className="mb-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-green-700 mb-2">
                    {tr('Pros', 'יתרונות')}
                  </h3>
                  <ul className="space-y-1">
                    {prod.pros.map((p: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="text-green-500 shrink-0">+</span> {p}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mb-6">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-red-700 mb-2">
                    {tr('Cons', 'חסרונות')}
                  </h3>
                  <ul className="space-y-1">
                    {prod.cons.map((c: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="text-red-500 shrink-0">−</span> {c}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Product items from AliExpress */}
                {items?.length > 0 && (
                  <div className="border-t pt-4">
                    <h3 className="text-xs font-semibold mb-3" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {tr.t(compareT.shop, prod.name)}
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {items.slice(0, 4).map((item: any, i: number) => (
                        <div key={i} className="bg-[#FFF4E4] rounded-lg p-2 hover:shadow transition">
                          <a href={outHref(item.affiliateLink)} target="_blank" rel="nofollow sponsored noopener noreferrer"
                            className="block"
                            data-product-id={item.id}
                            data-product-title={item.title}
                            data-price={typeof item.price === 'number' ? item.price.toFixed(2) : String(item.price)}
                            data-currency={config?.currencySymbol || item.currency || ''}
                            data-category={item.category || ''}
                          >
                            <img
                              {...productImage(item.imageUrl || item.image, 200)}
                              alt={item.title}
                              className="w-full h-20 object-contain mb-1"
                            />
                            <p className="text-xs text-gray-700 line-clamp-2">{item.title}</p>
                            <p className="text-xs font-bold mt-1 tabular-nums" style={{ color: 'var(--shopli-orange-text)' }} dir="ltr">
                              {config?.currencySymbol || ''}
                              {typeof item.price === 'number' ? item.price.toFixed(2) : item.price}
                            </p>
                          </a>
                          {item.id && (
                            <a
                              href={`/${region}/product/${encodeURIComponent(item.id)}`}
                              onClick={() =>
                                trackCompareNextAction({
                                  region,
                                  surface: 'compare_article',
                                  target: 'pdp',
                                  product_id: String(item.id),
                                })
                              }
                              className="mt-1 inline-block text-[0.7rem] font-semibold hover:underline"
                              style={{ color: 'var(--shopli-teal)' }}
                            >
                              {tr('Details & similar →', 'פרטים ומוצרים דומים ←')}
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Verdict */}
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl p-6 mb-6 border border-orange-100">
          <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
            {tr('The Verdict', 'פסק הדין')}
          </h2>
          <p className="text-gray-700 leading-relaxed text-sm">{t(c.verdict)}</p>
        </div>

        {/* FAQ */}
        {c.faq?.length > 0 && (
          <div className="bg-white rounded-xl  border border-[#141414] p-6">
            <h2 className="text-lg font-bold mb-4" style={{ color: 'var(--shopli-navy)' }}>
              {kitUi(config?.lang).faq}
            </h2>
            <div className="space-y-4">
              {c.faq.map((item: any, i: number) => (
                <div key={i} className="pb-4 border-b last:border-0">
                  <h3 className="font-semibold text-sm text-gray-800 mb-2">{t(item.q)}</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">{t(item.a)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <RelatedReads
          links={collectionLinks(collectionsForComparison(c.slug), region, lang)}
          region={region}
          lang={lang}
        />

        <BrowseNext region={region} rtl={rtl} lang={config.lang} surface="compare_article" />
      </main>

    </>
  );
}

export const getServerSideProps: GetServerSideProps = tagged('compare', async ({ params, res }) => {
  const slug = params?.slug as string;
  const region = (params?.region as string) || 'eu';
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';

  const comparison = getComparison(slug);
  if (!comparison || !comparisonServes(comparison, region)) return { notFound: true };
  const pair = comparison.listings?.[region];

  let prod1Items: any[] = [];
  let prod2Items: any[] = [];
  try {
    const { getProductsByIds, searchMoodSlots, withProductPageOffers } = await import('../../../lib/aliexpress');
    // Copy on a bound side describes that one listing, so a search result never stands in for it.
    const [p1, p2] = pair
      ? await Promise.all(pair.map(async (id) => withProductPageOffers(await getProductsByIds([id], region, { asOnPage: true }), region)))
      : await searchMoodSlots(region, COMPARE_SIDES[slug].map((side) => ({ ...side, fits: (p) => fitsSide(p, side, region) })), 4);
    prod1Items = p1 || [];
    prod2Items = p2 || [];
  } catch {}

  cacheIfNotEmpty(res, (prod1Items.length > 0 || prod2Items.length > 0) && offersChecked([...prod1Items, ...prod2Items]), PRICE_PAGE_CACHE);

  return {
    props: { region, config, comparison, prod1Items, prod2Items, rtl },
  };
});
