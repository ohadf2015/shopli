import { GetServerSideProps } from 'next';
import { blogHeroSrcSet } from '../../../lib/img';
import Link from 'next/link';
import Header from '../../../components/Header';
import PageCouponsRow from '../../../components/PageCouponsRow';
import { couponsForPage } from '../../../lib/coupon-topics';
import { couponNote } from '../../../lib/coupon-view';
import SeoHead from '../../../components/SeoHead';
import ShareBar from '../../../components/ShareBar';
import { getRegion, isValidRegion, localCurrency, RegionCode } from '../../../lib/regions';
import { blogPostNativeRegions, getBlogPost, getBlogPostLive, isBlogPostInRegion } from '../../../lib/blog';
import { cheapestSeller, pickCandidates, pickPageSize, BlogPick } from '../../../lib/blog-picks';
import RelatedReads from '../../../components/RelatedReads';
import BlogComparison from '../../../components/BlogComparison';
import { collectionLinks } from '../../../lib/related-links';
import { collectionsForBlog } from '../../../lib/related-content';
import { blogPostingJsonLd, breadcrumbJsonLd, faqJsonLd, itemListJsonLd, SITE_URL } from '../../../lib/seo';
import ProductCard, { ProductCardProduct } from '../../../components/ProductCard';
import PriceDropAlert from '../../../components/PriceDropAlert';
import MoodBoardsRow from '../../../components/MoodBoardsRow';
import { moodBoardLinks } from '../../../lib/moodboards';
import { getProductsByIds, searchAliExpress, withProductPageOffers } from '../../../lib/aliexpress';
import { filterQuality } from '../../../lib/quality';
import { getReviewCounts } from '../../../lib/review-store';
import { cacheIfNotEmpty, offersChecked } from '../../../lib/cache';

interface PickProduct extends ProductCardProduct {
  /** What the card is captioned with, in the page's language. */
  pickName: string;
  /** The pick's `name`, to tell which picks resolved. */
  pickKey: string;
}

/**
 * The picks from a guide, as products.
 *
 * This section used to be a row of text chips linking to a search page: the
 * guide named "adjustable dumbbells set", and the reader got a link, a click,
 * a search results page, and only then something to look at. Buying guides are
 * the bottom of the funnel — the products belong in the guide.
 *
 * Each pick is resolved to a real listing at render time, quality-gated the
 * same way every other surface is (lib/quality.ts). A pick that resolves to
 * nothing falls back to its old chip rather than disappearing from the guide.
 */
function ShopThePicks({
  region,
  rtl,
  lang,
  currencySymbol,
  products,
  items,
}: {
  region: string;
  rtl: boolean;
  lang: string;
  currencySymbol: string;
  products?: PickProduct[];
  items?: BlogPick[];
}) {
  if (!items?.length) return null;
  const resolved = products || [];
  const unresolved = items.filter((it) => !resolved.some((p) => p.pickKey === it.name));

  return (
    <div className="mt-6 p-4 sm:p-5 rounded-xl border border-orange-100 bg-orange-50/50">
      <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--shopli-navy)' }}>
        {rtl ? 'הפריטים מהמדריך' : 'The picks from this guide'}
      </h3>
      <p className="text-xs mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>
        {rtl ? 'מחירים חיים מאליאקספרס, אחרי סינון איכות.' : 'Live AliExpress prices, quality-filtered.'}
      </p>

      {resolved.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {resolved.map((product) => (
            <div key={product.id}>
              <div className="text-xs font-semibold mb-1.5 truncate" style={{ color: 'var(--shopli-orange-text)' }}>
                {product.pickName}
              </div>
              <ProductCard
                product={product}
                currencySymbol={currencySymbol}
                rtl={rtl}
                locale={lang}
                region={region}
              />
              <PriceDropAlert productId={product.id} region={region} rtl={rtl} placement="blog_picks" />
            </div>
          ))}
        </div>
      )}

      {unresolved.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {unresolved.map((rp) => (
            <a
              key={rp.keyword}
              href={`/${region}/search?q=${encodeURIComponent(rp.keyword)}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white border border-orange-200 hover:border-orange-400 hover:shadow-sm transition-all"
              style={{ color: 'var(--shopli-orange-text)' }}
            >
              {rp.label?.[lang] || rp.name}
              <span aria-hidden="true">{rtl ? '←' : '→'}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

const LABELS: Record<string, { all: string; guide: string; cmp: string }> = {
  en: { all: 'All Articles', guide: 'Buying Guide', cmp: 'Comparison' },
  he: { all: 'כל הכתבות', guide: 'מדריך קנייה', cmp: 'השוואה' },
  fr: { all: 'Tous les articles', guide: "Guide d'achat", cmp: 'Comparatif' },
  de: { all: 'Alle Artikel', guide: 'Kaufberatung', cmp: 'Vergleich' },
  es: { all: 'Todos los artículos', guide: 'Guía de compra', cmp: 'Comparativa' },
  it: { all: 'Tutti gli articoli', guide: "Guida all'acquisto", cmp: 'Confronto' },
  ru: { all: 'Все статьи', guide: 'Как выбрать', cmp: 'Сравнение' },
};

const MORE: Record<string, string> = { en: 'Read more', he: 'להמשך קריאה', fr: 'Lire la suite', de: 'Weiterlesen', es: 'Seguir leyendo', it: 'Continua a leggere', ru: 'Читать дальше' };

/**
 * A section's paragraphs; past the first one, long sections fold behind
 * "Read more" so the page scans. Folded text stays in the HTML for search.
 */
function SectionBody({ text, more }: { text: string; more: string }) {
  const paras = text.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const cls = 'text-base leading-relaxed mb-3';
  const color = { color: 'var(--shopli-warm-gray)' };
  const cut = text.indexOf('. ', 280);
  if (paras.length < 2 && (text.length < 600 || cut < 0)) return <p className={cls} style={color}>{text}</p>;
  const [first, ...rest] = paras.length > 1 ? paras : [text.slice(0, cut + 1), text.slice(cut + 2)];
  return (
    <>
      <p className={cls} style={color}>{first}</p>
      {rest.filter(Boolean).length > 0 && (
        <details className="blog-fold group">
          <summary className="cursor-pointer inline-flex items-center gap-1 text-sm font-semibold text-orange-700 mb-3">
            {more}
            <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
          </summary>
          {rest.filter(Boolean).map((x, k) => <p key={k} className={cls} style={color}>{x}</p>)}
        </details>
      )}
    </>
  );
}

export default function BlogPostPage({ region, config, post, rtl, regionOnly, nativeRegions, pickProducts, cheapest, relatedLinks, moodLinks, pageCoupons, error }: any) {
  if (error) {
    return <div className="p-20 text-center" style={{ color: 'var(--shopli-warm-gray)' }}>Error: {error}</div>;
  }

  const lang = config?.lang || 'en';
  const t = (obj: any) => localCurrency(obj?.[lang] || obj?.en || '', region);

  const p = post;
  if (!p) return null;

  const pageUrl = `${SITE_URL}/${region}/blog/${p.slug}`;
  const title = `${t(p.title)} | Shopli Blog`;
  const description = t(p.metaDesc);
  const modified = p.updatedDate || p.publishDate;
  const hero = p.heroImage ? `${SITE_URL}${p.heroImage.src}` : undefined;

  const structuredData = [
    breadcrumbJsonLd([
      { name: rtl ? 'דף הבית' : 'Home', url: `${SITE_URL}/${region}` },
      { name: rtl ? 'בלוג' : 'Blog', url: `${SITE_URL}/${region}/blog` },
      { name: t(p.title), url: pageUrl },
    ]),
    blogPostingJsonLd({
      headline: t(p.title),
      description,
      url: pageUrl,
      image: hero,
      datePublished: p.publishDate,
      dateModified: modified,
    }),
    // The guide already renders this Q&A; marking it up is what makes it
    // quotable by AI Overviews and assistants.
    faqJsonLd((p.faq || []).map((f: any) => ({ question: t(f.q), answer: t(f.a) }))),
    // The picks as an ordered list, so "best X" answers can cite them in order.
    pickProducts?.length
      ? itemListJsonLd(
          t(p.title),
          pageUrl,
          pickProducts.map((pp: PickProduct) => ({
            name: pp.pickName,
            url: `${SITE_URL}/${region}/product/${pp.id}`,
            image: pp.imageUrl || undefined,
          }))
        )
      : null,
  ].filter(Boolean);

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/blog/${p.slug}`}
        title={title}
        description={pageCoupons ? `${description} ${couponNote(pageCoupons.coupons.length)}` : description}
        ogType="article"
        image={hero}
        articlePublishedTime={p.publishDate}
        articleModifiedTime={modified}
        hreflang={regionOnly ? false : nativeRegions}
        canonical={nativeRegions.includes(region) ? undefined : `${SITE_URL}/${nativeRegions.includes('eu') ? 'eu' : nativeRegions[0]}/blog/${p.slug}`}
        jsonLd={structuredData}
      />
      <Header currentRegion={region} dir={config?.direction} />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16">
        <Link href={`/${region}/blog`} className="text-orange-700 hover:underline text-sm mb-6 inline-block">
          &larr; {(LABELS[lang] || LABELS.en).all}
        </Link>

        <article>
          <header className="mb-8">
            <span className="text-xs font-semibold uppercase tracking-wider text-orange-700">
              {(LABELS[lang] || LABELS.en)[p.comparison ? 'cmp' : 'guide']}
            </span>
            <h1 className="text-2xl md:text-4xl font-extrabold mt-2 mb-4" style={{ color: 'var(--shopli-navy)' }}>
              {t(p.title)}
            </h1>
            <div className="max-w-2xl">
              <SectionBody text={t(p.intro)} more={MORE[lang] || MORE.en} />
            </div>
            <time className="text-xs mt-3 block" style={{ color: 'var(--shopli-warm-gray)' }} dateTime={modified}>
              {new Date(modified).toLocaleDateString(config?.locale || 'en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })}
            </time>
            <div className="mt-4">
              <ShareBar
                title={t(p.title)}
                url={pageUrl}
                description={description}
                pageType="blog"
                region={region}
                locale={lang}
                rtl={rtl}
                googleFavorites
              />
            </div>
          </header>

          {p.heroImage && (
            <picture>
              <source
                type="image/webp"
                srcSet={blogHeroSrcSet(p.heroImage.src, p.heroImage.width)}
                sizes="(max-width: 800px) calc(100vw - 32px), 768px"
              />
              <img
                src={p.heroImage.src}
                width={p.heroImage.width}
                height={p.heroImage.height}
                alt={t(p.heroImage.alt)}
                className="w-full h-auto rounded-xl mb-6"
                fetchpriority="high"
                decoding="async"
              />
            </picture>
          )}

          <div className="prose prose-gray max-w-none" style={{ color: 'var(--shopli-navy)' }}>
            {p.sections.map((section: any, i: number) => (
              <section key={i} className={`py-8 ${i % 2 === 1 ? 'bg-[#FFF4E4]/50' : 'bg-white'} -mx-4 sm:-mx-6 px-4 sm:px-6`}>
                <div className="max-w-3xl mx-auto">
                  <h2 className="text-xl font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
                    {t(section.heading)}
                  </h2>
                  <SectionBody text={t(section.body)} more={MORE[lang] || MORE.en} />

                  {i === 0 && !p.comparison && (
                    <ShopThePicks
                      region={region}
                      rtl={rtl}
                      lang={lang}
                      currencySymbol={config?.currencySymbol || ''}
                      products={pickProducts}
                      items={p.relatedProducts}
                    />
                  )}
                </div>
                {i === 0 && p.comparison && (
                  <BlogComparison comparison={p.comparison} lang={lang} t={t} region={region} currencySymbol={config?.currencySymbol || ''} currency={config?.currency || 'USD'} cheapest={cheapest} picked={pickProducts} />
                )}
              </section>
            ))}

            {pageCoupons && <PageCouponsRow {...pageCoupons} placement="guide" />}

            {/* FAQ */}
            {p.faq?.length > 0 && (
              <section className="py-8 bg-white -mx-4 sm:-mx-6 px-4 sm:px-6">
                <div className="max-w-3xl mx-auto">
                  <h2 className="text-xl font-bold mb-6" style={{ color: 'var(--shopli-navy)' }}>
                    {rtl ? 'שאלות נפוצות' : 'FAQ'}
                  </h2>
                  <div className="space-y-4">
                    {p.faq.map((item: any, i: number) => (
                      <div key={i} className="pb-4 border-b last:border-0">
                        <h3 className="font-semibold text-sm text-gray-800 mb-2">{t(item.q)}</h3>
                        <p className="text-gray-600 text-sm leading-relaxed">{t(item.a)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Readers who reach the end of a buying guide are the ones ready
                to buy, so repeat the route out rather than ending on the FAQ. */}
            <section className="pt-4">
              <ShopThePicks
                region={region}
                rtl={rtl}
                lang={lang}
                currencySymbol={config?.currencySymbol || ''}
                products={pickProducts}
                items={p.relatedProducts}
              />
            </section>

            {relatedLinks?.length > 0 && (
              <nav aria-label={rtl ? 'מדריכים קשורים' : 'Related buying guides'} className="pt-8">
                <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
                  {rtl ? 'מדריכים קשורים' : 'Related buying guides'}
                </h2>
                <ul className="space-y-2">
                  {relatedLinks.map((l: { href: string; label: string }) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-orange-700 hover:underline text-sm">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            <RelatedReads
              links={collectionLinks(collectionsForBlog(p.slug), region, lang)}
              region={region}
              lang={lang}
            />

            <div className="pt-8">
              <MoodBoardsRow links={moodLinks} region={region} rtl={rtl} lang={lang} />
            </div>
          </div>
        </article>
      </main>

    </>
  );
}


export const getServerSideProps: GetServerSideProps = async ({ params, res }) => {
  const slug = params?.slug as string;
  const region = (params?.region as string) || 'eu';
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';
  const lang = config.lang || 'en';

  // 404 rather than render: a country-specific post (import tax rules, say) is
  // wrong in the other locales, not merely untranslated.
  const post = await getBlogPostLive(slug, region);
  if (!post) return { notFound: true };

  // Resolve each pick to a real listing. Bounded to six: these are six
  // independent AliExpress searches, and lib/aliexpress caps real concurrency,
  // so this cannot stampede the rate limiter.
  const picks = (post.relatedProducts || []).slice(0, 6);
  // A comparison names exact listings; resolve those first, in one call.
  const boundIds = picks.map((pk) => pk.productId).filter(Boolean) as string[];
  const bound = boundIds.length ? await getProductsByIds(boundIds, region).catch(() => []) : [];
  const found = await Promise.all(
    picks.map(async (pick: BlogPick) => {
      const exact = pick.productId && bound.find((b) => b.id === pick.productId);
      if (exact) {
        const [priced] = await withProductPageOffers([exact], region);
        return { pick, best: priced };
      }
      const products = await searchAliExpress(pick.keyword, region, pickPageSize(pick)).catch(() => []);
      // Best-quality of the top three results, not of all six: the API returns
      // them in relevance order and filterQuality re-sorts on quality alone, so
      // scoring the whole set can answer "adjustable dumbbells set" with the
      // sixth-most relevant listing. A pick with a price floor drops the
      // accessories under it first (lib/blog-picks.ts).
      const best = filterQuality(pickCandidates(products, pick.minPriceUsd, pick.titleIncludes, pick.titleExcludes).slice(0, 3))[0];
      if (!best) return null;
      const [priced] = await withProductPageOffers([best], region);
      return { pick, best: priced };
    })
  );

  const resolved = found.filter(Boolean) as Array<{ pick: BlogPick; best: any }>;
  // One query for real rating counts, for the products whose reviews we already
  // hold. Cards show nothing rather than a zero for the rest.
  const counts = await getReviewCounts(region, resolved.map((r) => r.best.id)).catch(() => ({}));

  const pickProducts = resolved.map(({ pick, best }) => ({
    id: best.id,
    title: best.title,
    price: best.price,
    originalPrice: best.originalPrice ?? null,
    imageUrl: best.imageUrl || '',
    affiliateLink: best.affiliateLink || '',
    rating: best.rating,
    // null, not undefined: Next refuses to serialize undefined props.
    reviewCount: counts[best.id]?.ratingCount ?? null,
    volume: best.volume,
    discount: best.discount,
    freeShipping: best.freeShipping,
    shopName: best.shopName,
    promoCode: best.promoCode ?? null,
    pickName: pick.label?.[lang] || pick.name,
    pickKey: pick.name,
  }));

  // Editorial content is stable, but these are live listings — and an empty
  // result must not be frozen at the CDN for a day (lib/cache.ts).
  cacheIfNotEmpty(
    res,
    (pickProducts.length > 0 || picks.length === 0) && offersChecked(resolved.map((r) => r.best)),
    'public, s-maxage=3600, stale-while-revalidate=86400'
  );

  // For each compared pick: who sells the same model cheapest right now.
  const comparedNames = new Set((post.comparison?.picks || []).map((c) => c.pick));
  const cheapestEntries = await Promise.all(
    picks
      .filter((pk) => comparedNames.has(pk.name))
      .map(async (pk) => {
        const results = await searchAliExpress(pk.keyword, region, 20).catch(() => []);
        const low = cheapestSeller(results, pk);
        if (!low) return null;
        const [priced] = await withProductPageOffers([low], region, 3000);
        return [pk.name, {
          id: priced.id,
          price: priced.price,
          shopName: priced.shopName || '',
          promoCode: priced.promoCode ?? null,
        }] as const;
      })
  );
  const cheapest = Object.fromEntries(cheapestEntries.filter(Boolean) as any);

  const relatedLinks = [
    // Guide-to-guide links only; links to collection pages are lib/related-content's job.
    ...(post.relatedPosts || [])
      .filter((s) => isBlogPostInRegion(s, region))
      .map((s) => {
        const rp = getBlogPost(s)!;
        return { href: `/${region}/blog/${s}`, label: localCurrency(rp.title[lang] || rp.title.en, region) };
      }),
  ];

  return {
    // regionOnly suppresses hreflang: the alternates would point at the eight
    // locales where this post 404s.
    // A region whose language the post isn't written in shows the English text,
    // so it points search engines at the version it duplicates.
    props: { region, config, post, rtl, regionOnly: !!post.regions, nativeRegions: blogPostNativeRegions(post), pickProducts, cheapest, relatedLinks, moodLinks: moodBoardLinks(lang, 4), pageCoupons: couponsForPage(region, post.slug) },
  };
};
