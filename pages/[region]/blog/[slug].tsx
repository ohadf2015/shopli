import { kitUi } from '../../../lib/mood-i18n/ui';
import type { GetStaticPaths, GetStaticProps } from 'next';
import type { ReactNode } from 'react';
import { blogHeroSrcSet } from '../../../lib/img';
import Link from 'next/link';
import Header from '../../../components/Header';
import PageCouponsRow from '../../../components/PageCouponsRow';
import { couponsForPage } from '../../../lib/coupon-topics';
import { withCouponNote } from '../../../lib/coupon-view';
import SeoHead from '../../../components/SeoHead';
import ShareBar from '../../../components/ShareBar';
import { getRegion, isValidRegion, localCurrency, RegionCode, type RegionConfig } from '../../../lib/regions';
import type { BlogSource } from '../../../lib/blog';
import { blogPostNativeRegions, getBlogPost, getBlogPostLive, isBlogPostInRegion } from '../../../lib/blog';
import type { BlogPick } from '../../../lib/blog-picks';
import { guideListings, guidesWithSnapshot, inLanguage } from '../../../lib/blog-page';
import RelatedReads from '../../../components/RelatedReads';
import BlogComparison from '../../../components/BlogComparison';
import { collectionLinks } from '../../../lib/related-links';
import { collectionsForBlog } from '../../../lib/related-content';
import { blogPostingJsonLd, breadcrumbJsonLd, faqJsonLd, isEnglishCopy, itemListJsonLd, SITE_URL } from '../../../lib/seo';
import ProductCard, { ProductCardProduct } from '../../../components/ProductCard';
import PriceDropAlert from '../../../components/PriceDropAlert';
import MoodBoardsRow from '../../../components/MoodBoardsRow';
import { moodBoardLinks } from '../../../lib/moodboards';
import { tagged } from '../../../lib/call-source';

interface PickProduct extends ProductCardProduct {
  /** What the card is captioned with, in the page's language. */
  pickName: string;
  /** The pick's `name`, to tell which picks resolved. */
  pickKey: string;
}

const PICKS: Record<RegionConfig['lang'], { title: string; note: string; related: string }> = {
  en: { title: 'The picks from this guide', note: 'Live AliExpress prices, quality-filtered.', related: 'Related buying guides' },
  he: { title: 'הפריטים מהמדריך', note: 'מחירים חיים מאליאקספרס, אחרי סינון איכות.', related: 'מדריכים קשורים' },
  fr: { title: 'Les produits de ce guide', note: 'Prix AliExpress en direct, produits triés selon leur qualité.', related: 'Guides d’achat à lire aussi' },
  de: { title: 'Die Produkte aus diesem Ratgeber', note: 'Aktuelle AliExpress-Preise, nach Qualität gefiltert.', related: 'Weitere Kaufratgeber' },
  es: { title: 'Los productos de esta guía', note: 'Precios de AliExpress en directo, con filtro de calidad.', related: 'Otras guías de compra' },
  it: { title: 'I prodotti di questa guida', note: 'Prezzi AliExpress in tempo reale, filtrati per qualità.', related: 'Altre guide all’acquisto' },
  ru: { title: 'Товары из этого гида', note: 'Актуальные цены AliExpress, товары отобраны по качеству.', related: 'Другие гиды по покупкам' },
};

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
  lang: RegionConfig['lang'];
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
        {PICKS[lang].title}
      </h3>
      <p className="text-xs mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>
        {PICKS[lang].note}
      </p>

      {resolved.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {resolved.map((product) => (
            <div key={product.id} className="flex flex-col">
              <div className="text-xs font-semibold mb-1.5 truncate" style={{ color: 'var(--shopli-orange-text)' }}>
                {product.pickName}
              </div>
              <ProductCard
                product={product}
                className="flex-1 !h-auto"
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

const SOURCES: Record<string, string> = { en: 'Sources', he: 'מקורות', fr: 'Sources', de: 'Quellen', es: 'Fuentes', it: 'Fonti', ru: 'Источники' };

function cited(text: string, sources?: BlogSource[]): ReactNode {
  if (!sources?.length) return text;
  return text.split(/\s*(\[\d+\])/).map((part, i) => {
    const n = i % 2 ? Number(part.slice(1, -1)) : 0;
    if (!sources[n - 1]) return part;
    return (
      <sup key={i}>
        <a href={`#source-${n}`} aria-label={sources[n - 1].publisher} className="text-orange-700 hover:underline px-0.5">{n}</a>
      </sup>
    );
  });
}

/**
 * A section's paragraphs; past the first one, long sections fold behind
 * "Read more" so the page scans. Folded text stays in the HTML for search.
 */
function SectionBody({ text, more, sources }: { text: string; more: string; sources?: BlogSource[] }) {
  const paras = text.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const cls = 'text-base leading-relaxed mb-3';
  const color = { color: 'var(--shopli-warm-gray)' };
  const cut = text.indexOf('. ', 280);
  if (paras.length < 2 && (text.length < 600 || cut < 0)) return <p className={cls} style={color}>{cited(text, sources)}</p>;
  const [first, ...rest] = paras.length > 1 ? paras : [text.slice(0, cut + 1), text.slice(cut + 2)];
  return (
    <>
      <p className={cls} style={color}>{cited(first, sources)}</p>
      {rest.filter(Boolean).length > 0 && (
        <details className="blog-fold group">
          <summary className="cursor-pointer inline-flex items-center gap-1 text-sm font-semibold text-orange-700 mb-3">
            {more}
            <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
          </summary>
          {rest.filter(Boolean).map((x, k) => <p key={k} className={cls} style={color}>{cited(x, sources)}</p>)}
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
      citations: p.sources?.map((s: BlogSource) => ({ name: s.title, url: s.url })),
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
        hideFromGoogle={isEnglishCopy(`/${region}/blog/`) && !!nativeRegions?.includes('eu')}
        title={title}
        description={withCouponNote(description, pageCoupons?.coupons.length || 0)}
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
                  <SectionBody text={t(section.body)} more={MORE[lang] || MORE.en} sources={p.sources} />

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
                    {kitUi(lang).faq}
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

            {p.sources?.length > 0 && (
              <section className="py-8">
                <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>{SOURCES[lang] || SOURCES.en}</h2>
                <ol className="list-decimal ps-5 space-y-2 text-sm">
                  {p.sources.map((s: BlogSource, i: number) => (
                    <li key={s.url} id={`source-${i + 1}`} className="scroll-mt-24">
                      <a href={s.url} target="_blank" rel="noopener" className="text-orange-700 hover:underline"><bdi>{s.title}</bdi></a>,{' '}
                      <span style={{ color: 'var(--shopli-warm-gray)' }}><bdi>{s.publisher}</bdi></span>
                    </li>
                  ))}
                </ol>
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
              <nav aria-label={PICKS[lang].related} className="pt-8">
                <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
                  {PICKS[lang].related}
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

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: (await guidesWithSnapshot()).map((params) => ({ params })),
  fallback: 'blocking',
});

/** Static, rebuilt in the background: a reader never waits for AliExpress (lib/blog-page.ts). */
export const getStaticProps: GetStaticProps = tagged('blog', async ({ params }) => {
  const slug = params?.slug as string;
  const region = params?.region as string;
  if (!isValidRegion(region)) return { notFound: true, revalidate: 3600 };
  const config = getRegion(region);
  const lang = config.lang || 'en';

  // 404 rather than render: a country-specific post (import tax rules, say) is
  // wrong in the other locales, not merely untranslated.
  const post = await getBlogPostLive(slug, region);
  if (!post) return { notFound: true, revalidate: 60 };

  const { pickProducts, cheapest, revalidate } = await guideListings(post, region, lang);

  // Guide-to-guide links only; links to collection pages are lib/related-content's job.
  const relatedLinks = (post.relatedPosts || [])
    .filter((s) => isBlogPostInRegion(s, region))
    .map((s) => {
      const rp = getBlogPost(s)!;
      return { href: `/${region}/blog/${s}`, label: localCurrency(rp.title[lang] || rp.title.en, region) };
    });

  return {
    // regionOnly suppresses hreflang: the alternates would point at the eight
    // locales where this post 404s.
    // A region whose language the post isn't written in shows the English text,
    // so it points search engines at the version it duplicates.
    props: {
      region, config, post: inLanguage(post, lang), rtl: config.direction === 'rtl', regionOnly: !!post.regions,
      nativeRegions: blogPostNativeRegions(post), pickProducts, cheapest, relatedLinks, moodLinks: moodBoardLinks(lang, 4),
      pageCoupons: couponsForPage(region, post.slug),
    },
    revalidate,
  };
});
