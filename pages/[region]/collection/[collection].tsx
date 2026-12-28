import { kitUi } from '../../../lib/mood-i18n/ui';
import { hideCollectionFromGoogle } from '../../../lib/index-policy';
import { GetServerSideProps } from 'next';
import { useState } from 'react';
import Header from '../../../components/Header';
import ProductCard from '../../../components/ProductCard';
import SortBar from '../../../components/SortBar';
import { sortProducts, type SortKey } from '../../../lib/sort-products';
import ShareBar from '../../../components/ShareBar';
import DealAlertsForm from '../../../components/DealAlertsForm';
import PageHero from '../../../components/PageHero';
import Fold, { FaqFolds } from '../../../components/Fold';
import { landingCopy } from '../../../lib/landing-copy';
import { leadAndRest } from '../../../lib/lead';
import { priceNote } from '../../../lib/price-note';
import MallGlance from '../../../components/MallGlance';
import RelatedReads, { type RelatedLink } from '../../../components/RelatedReads';
import { collectionFacts, formatOrders } from '../../../lib/collection-facts';
import { focusDescription, focusIntro, focusTitle } from '../../../lib/collection-focus';
import { moodsForCollection, relatedForCollection } from '../../../lib/related-content';
import { getMoodBoard } from '../../../lib/moodboards';
import { themeForCollection, themeName as themeLabel } from '../../../lib/collection-themes';
import { getBlogPost, isBlogPostInRegion } from '../../../lib/blog';
import { comparisonServes, getComparison } from '../../../lib/comparisons';
import SeoHead from '../../../components/SeoHead';
import { getRegion, isValidRegion, RegionCode, type RegionConfig } from '../../../lib/regions';
import { shopForCollection } from '../../../lib/mall-page';
import { getCollection, inSeason } from '../../../lib/collections';
import { dedupePageSections } from '../../../lib/trending';
import { winterCopy } from '../../../lib/winter';
import { COLLECTION_CONTENT, collectionByline, guideCopy, promisedBudget } from '../../../lib/collection-content';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE, offersChecked } from '../../../lib/cache';
import {
  articleJsonLd,
  breadcrumbJsonLd,
  getCollectionOgImage,
  itemListJsonLd,
  productJsonLd,
  SITE_URL,
  isEnglishCopy,
} from '../../../lib/seo';
import { tagged } from '../../../lib/call-source';

const SOURCES_HEADING: Record<string, string> = {
  en: 'Sources',
  he: 'מקורות',
  fr: 'Sources',
  de: 'Quellen',
  es: 'Fuentes',
  it: 'Fonti',
  ru: 'Источники',
};

const PICKS_HEADING: Record<string, string> = {
  en: 'Our picks', he: 'הבחירות שלנו', fr: 'Notre sélection', de: 'Unsere Auswahl', es: 'Nuestra selección', it: 'La nostra selezione', ru: 'Наш выбор',
};

/** Title for a collection with no hand-written meta title, built from its live picks. */
const PICKS_TITLE: Record<string, (name: string, n: number, from: string) => string> = {
  en: (name, n, from) => `${name}: ${n} Top-Rated AliExpress Picks From ${from}`,
  he: (name, n, from) => `${name}: ${n} המוצרים המדורגים ביותר באליאקספרס, החל מ-${from}`,
  fr: (name, n, from) => `${name} : ${n} meilleurs choix AliExpress dès ${from}`,
  de: (name, n, from) => `${name}: ${n} top bewertete AliExpress-Funde ab ${from}`,
  es: (name, n, from) => `${name}: ${n} productos de AliExpress mejor valorados desde ${from}`,
  it: (name, n, from) => `${name}: ${n} migliori scelte AliExpress da ${from}`,
  ru: (name, n, from) => `${name}: ${n} лучших товаров с AliExpress от ${from}`,
};

const CATEGORIES: Record<RegionConfig['lang'], string> = { en: 'Categories', he: 'קטגוריות', fr: 'Catégories', de: 'Kategorien', es: 'Categorías', it: 'Categorie', ru: 'Категории' };

/** The title that goes into the shared message. */
const SHARE_TITLE: Record<RegionConfig['lang'], (name: string) => string> = {
  en: (n) => `${n} collection — Shopli`,
  he: (n) => `אוסף ${n} — שופלי`,
  fr: (n) => `${n}, la sélection Shopli`,
  de: (n) => `${n}, ausgewählt von Shopli`,
  es: (n) => `${n}, la selección de Shopli`,
  it: (n) => `${n}, la selezione di Shopli`,
  ru: (n) => `${n}: подборка Shopli`,
};

export default function CollectionPage({ region, config, collection, content, sections, rtl, noindex, byline, error, related }: any) {
  const [sort, setSort] = useState<SortKey>('default');
  if (error) {
    return (
      <div className="p-20 text-center" style={{ color: 'var(--shopli-warm-gray)' }}>
        Error: {error}
      </div>
    );
  }
  const lang = config?.lang || 'en';
  const get = (obj: any) => guideCopy(obj, lang, region);

  const pageUrl = `${SITE_URL}/${region}/collection/${collection.slug}`;
  // Prefer editorial Hebrew/locale titles; fall back to collection name
  const metaTitleBase = content
    ? get(content.metaTitle)
    : collection.metaTitle
      ? get(collection.metaTitle)
      : collection.name;
  const allProducts = (sections || []).flatMap((s: any) => s.products || []);
  // A guide is read section by section, so only the plain collections rank their whole list.
  const listed = collectionFacts(allProducts);
  const facts = content ? null : listed;
  const sym = config?.currencySymbol || '€';
  const factsTitle =
    facts && !collection.metaTitle
      ? (PICKS_TITLE[lang] || PICKS_TITLE.en)(collection.name, facts.count, `${sym}${facts.minPrice.toFixed(2)}`)
      : null;
  // Collections that already get impressions carry titles and intros built from what their listings show.
  const focusIntroText = content ? null : focusIntro(collection.slug, lang, allProducts, sym);
  const title = `${(!content && focusTitle(collection.slug, lang)) || factsTitle || metaTitleBase} | ${rtl ? 'שופלי' : 'Shopli'}`;
  const description = (!content && focusDescription(collection.slug, lang, allProducts, sym)) || (content
    ? get(content.metaDesc)
    : collection.metaDesc
      ? get(collection.metaDesc)
      : facts
        ? `${collection.desc}. ${sym}${facts.minPrice.toFixed(2)}–${sym}${facts.maxPrice.toFixed(2)}, ${facts.count} picks.`.replace('..', '.')
        : collection.desc);
  const mallShop = shopForCollection(collection.slug);
  const headline = content ? get(content.h1) : collection.name;
  const words = landingCopy(lang);
  const money = (n: number) => `${sym}${n.toFixed(2)}`;
  const [introLead, introRest] = leadAndRest(content ? get(content.intro) : focusIntroText || collection.desc || '');
  const stickers = new Map<string, string>(
    ([[facts?.topRated, 'top-rated'], [facts?.mostOrdered, 'most-ordered'], [facts?.cheapest, 'cheapest']] as const)
      .flatMap(([p, kind]): [string, string][] => (p ? [[p.id, words.stickers[kind]]] : []))
  );
  const marked = allProducts.filter((p: any) => stickers.has(p.id));
  const heroPhotos = [...marked, ...allProducts.filter((p: any) => !stickers.has(p.id))];
  const ogImage = getCollectionOgImage(collection.slug, metaTitleBase, lang);

  const structuredData: Record<string, unknown>[] = [];

  // BreadcrumbList: Home > Categories > Collection (Hebrew when rtl)
  structuredData.push(
    breadcrumbJsonLd([
      { name: rtl ? 'דף הבית' : 'Home', url: `${SITE_URL}/${region}` },
      {
        name: rtl ? 'קטגוריות' : 'Categories',
        url: `${SITE_URL}/${region}#categories`,
      },
      { name: collection.name, url: pageUrl },
    ])
  );

  if (content) {
    structuredData.push(
      articleJsonLd({
        headline,
        description,
        url: pageUrl,
        image: ogImage,
        datePublished: content.published,
      })
    );
  }

  if (allProducts.length > 0) {
    structuredData.push(
      itemListJsonLd(
        headline,
        pageUrl,
        allProducts.slice(0, 16).map((p: any, i: number) => ({
          name: p.title,
          // Rich-result URLs must be on-site: link the PDP when we have an id
          url: p.id ? `${SITE_URL}/${region}/product/${encodeURIComponent(p.id)}` : pageUrl,
          image: p.imageUrl,
          position: i + 1,
        }))
      )
    );
  }

  // Product schema with Offers for visible products
  for (const p of allProducts.slice(0, 12)) {
    if (p.title) {
      structuredData.push(
        productJsonLd({
          title: p.title,
          description: p.title,
          image: p.imageUrl,
          url: p.id ? `${SITE_URL}/${region}/product/${encodeURIComponent(p.id)}` : pageUrl,
          seller: p.shopName,
          price: p.price,
          currency: config?.currency,
          sku: p.id,
          region,
        })
      );
    }
  }

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/collection/${collection.slug}`}
        title={title}
        description={description}
        image={ogImage}
        ogType="product"
        noindex={noindex}
        hideFromGoogle={hideCollectionFromGoogle(content, lang) || isEnglishCopy(`/${region}/collection/`)}
        jsonLd={structuredData}
      />
      <Header currentRegion={region} dir={config?.direction} />
      <main
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16"
        style={{ fontFamily: rtl ? "var(--font-assistant), system-ui, sans-serif" : undefined }}
      >
        <PageHero
          region={region}
          tone={collection.slug}
          crumbs={
            <nav className="flex items-center gap-2 text-xs mb-3 flex-wrap" aria-label="Breadcrumb">
              <a href={`/${region}`} className="hover:underline">{kitUi(lang).home}</a>
              <span>/</span>
              <a href={`/${region}#categories`} className="hover:underline">{CATEGORIES[lang]}</a>
              <span>/</span>
              <span>{collection.name}</span>
            </nav>
          }
          title={headline}
          line={introLead}
          chips={listed ? [
            words.picks(listed.count),
            words.range(money(listed.minPrice), money(listed.maxPrice)),
            listed.totalOrders > 0 && words.orders(formatOrders(listed.totalOrders)),
          ] : []}
          note={words.commission}
          photos={heroPhotos}
          money={money}
        >
          {byline && <p className="mt-3 text-xs font-semibold"><time dateTime={byline.iso}>{byline.text}</time></p>}
        </PageHero>

        {(collection.slug === 'heated-gear' || collection.slug === 'cozy-winter-wear') && (
          <a href={`/${region}/winter`} className="winter-tile flex items-center gap-3 p-2 pe-4 mt-6 font-bold w-fit">
            <img src="/winter/hands.webp" alt="" width={56} height={56} style={{ width: 56 }} className="rounded-xl" />
            {winterCopy(lang).nav}
          </a>
        )}

        {sections.map((section: any, i: number) => {
          const [lead, rest] = leadAndRest(section.body || '');
          return (
          <section
            key={i}
            className={`py-8 ${i % 2 === 1 ? 'bg-white' : 'bg-[#FFF4E4]/50'} -mx-4 sm:-mx-6 px-4 sm:px-6`}
          >
            <div className="max-w-7xl mx-auto">
              <div>
                <div className="mb-4">
                  <h2
                    className="text-xl font-bold mb-2"
                    style={{ color: 'var(--shopli-navy)' }}
                  >
                    {section.heading}
                  </h2>
                  {lead && (
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {lead}
                    </p>
                  )}
                  {rest && <Fold label={words.readMore} hint={section.heading} className="fold--bare"><p>{rest}</p></Fold>}
                </div>
                {!content && section.products.length > 3 && <SortBar value={sort} onChange={setSort} lang={lang} />}
                <div className={`grid grid-cols-2 gap-3 ${content ? 'md:grid-cols-4' : 'sm:grid-cols-3 lg:grid-cols-4'}`}>
                  {sortProducts(section.products.slice(0, content ? 4 : 12), content ? 'default' : sort).map((p: any) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      currencySymbol={config?.currencySymbol || '€'}
                      rtl={rtl}
                      locale={lang}
                      fallbackUrl={pageUrl}
                      region={region}
                      category={section.heading}
                      compact
                      dealButton
                      dutyOnPage
                      stamp={stickers.has(p.id) ? { label: stickers.get(p.id)!, tone: 'pick' } : null}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
          );
        })}

        {allProducts.length > 0 && (
          <Fold label={words.about} className="mt-6">
            {introRest && <p>{introRest}</p>}
            <p>{words.method}</p>
            <p>{priceNote(lang)}</p>
          </Fold>
        )}

        {mallShop && <MallGlance region={region} placement="collection" shop={mallShop} className="my-6" />}

        {content?.faq && (
          <section className="py-8">
            <h2 className="text-xl font-bold mb-4" style={{ color: 'var(--shopli-navy)' }}>
              {kitUi(lang).faq}
            </h2>
            <FaqFolds items={content.faq.map((item: any) => ({ question: get(item.q), answer: get(item.a) }))} />
          </section>
        )}

        {content?.sources?.length > 0 && (
          <section className="py-6">
            <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--shopli-navy)' }}>
              {SOURCES_HEADING[lang] || SOURCES_HEADING.en}
            </h2>
            <ul className="list-disc ps-5 text-sm space-y-1" style={{ color: 'var(--shopli-warm-gray)' }}>
              {content.sources.map((s: any) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener" className="underline">
                    {get(s.label)}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {related && (
          <RelatedReads
            links={related.links}
            siblings={related.siblings}
            themeName={related.themeName}
            region={region}
            lang={lang}
          />
        )}

        <section className="py-6">
          <div className="flex justify-center">
            <ShareBar
              title={SHARE_TITLE[lang](collection.name)}
              url={pageUrl}
              description={description}
              pageType="collection"
              region={region}
              locale={lang}
              rtl={rtl}
              size="md"
              googleFavorites
            />
          </div>
        </section>

        <DealAlertsForm source="collection" rtl={rtl} />
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = tagged('collection', async ({ params, query, res }) => {
  try {
    const region = (query?.region as string) || (params?.region as string) || 'eu';
    if (!isValidRegion(region)) return { notFound: true };
    const slug = params?.collection as string;
    const config = getRegion(region);
    const lang = config?.lang || 'en';
    const get = (obj: any) => guideCopy(obj, lang, region);
    const found = getCollection(slug);
    if (!found) return { notFound: true };
    const coll = inSeason(found);

    const content = COLLECTION_CONTENT[slug] || null;
    const resolvedCollection = {
      slug: coll.slug,
      name: get(coll.name) || get(coll.tag) || coll.slug,
      desc: get(coll.desc),
      icon: coll.icon,
      keywords: coll.keywords,
      metaTitle: coll.metaTitle || null,
      metaDesc: coll.metaDesc || null,
    };
    const sections: any[] = [];
    const budget = content
      ? promisedBudget(get(content.h1), get(content.metaTitle))
      : promisedBudget(resolvedCollection.name, resolvedCollection.desc);
    const affordable = (products: any[]) => (budget == null ? products : products.filter((p) => p.price > 0 && p.price <= budget));

    if (content) {
      // Sections are independent searches: run them together (lib/aliexpress
      // caps real concurrency at 4). Awaiting them one by one made an editorial
      // collection's render time the SUM of 4-6 API calls, the slowest pages
      // on the site at ~8s to first paint for real visitors.
      const { searchCollection: sc } = await import('../../../lib/aliexpress');
      const results = await Promise.all(
        // Two spare per section, so dropping a repeat still leaves four to show.
        content.sections.map((section) => sc(region, section.keywords, 6, budget).catch(() => []))
      );
      // The same listing (or a relisting under another id) used to show in two sections.
      const distinct = dedupePageSections(results.map(affordable), (p) => p.id, (p) => p.title || '');
      content.sections.forEach((section, i) => {
        sections.push({
          heading: get(section.heading),
          body: get(section.body),
          products: distinct[i].slice(0, 4),
        });
      });
    } else if (coll.keywords?.length) {
      // Collections without editorial content still show products
      const { searchCollection: sc } = await import('../../../lib/aliexpress');
      const [products] = dedupePageSections([affordable(await sc(region, coll.keywords, 14, budget))], (p) => p.id, (p) => p.title || '').map((l) => l.slice(0, 12));
      if (products.length > 0) {
        // The H1 and intro above already carry the name and description;
        // repeating both as this section's H2 was the whole page twice.
        sections.push({
          heading: PICKS_HEADING[lang] || PICKS_HEADING.en,
          body: '',
          products,
        });
      }
    }

    // noindex keyword-only collections that returned zero products (soft-404 prevention)
    const noindex = !content && sections.length === 0;

    // Each section is a live AliExpress search; uncached this is a 5s+ SSR per hit.
    cacheIfNotEmpty(res, sections.length > 0 && offersChecked(sections.flatMap((s) => s.products)), PRICE_PAGE_CACHE); // stale window keeps crawler visits off the cold 2-9 s path

    return {
      props: {
        region,
        config,
        collection: resolvedCollection,
        content: content ? JSON.parse(JSON.stringify(content)) : null,
        sections: JSON.parse(JSON.stringify(sections)),
        rtl: config?.direction === 'rtl',
        noindex,
        byline: content ? collectionByline(content.published, lang) : null,
        related: buildRelated(slug, region, lang),
        error: null,
      },
    };
  } catch (e: any) {
    return {
      props: {
        region: 'eu',
        config: null,
        collection: { slug: 'error', name: 'Error' },
        content: null,
        sections: [],
        rtl: false,
        error: e?.message || String(e),
      },
    };
  }
});
/** Guides, comparisons and same-theme collections to link from a collection page. */
function buildRelated(slug: string, region: string, lang: string) {
  const pick = (obj: any) => guideCopy(obj, lang, region);
  const { blog, compare } = relatedForCollection(slug);
  const links: RelatedLink[] = [];
  for (const b of blog) {
    const post = getBlogPost(b);
    if (post && isBlogPostInRegion(b, region)) {
      links.push({ href: `/${region}/blog/${b}`, title: pick(post.title), kind: 'guide' });
    }
  }
  for (const c of compare) {
    const cmp = getComparison(c);
    if (cmp && comparisonServes(cmp, region)) links.push({ href: `/${region}/compare/${c}`, title: pick(cmp.title), kind: 'compare' });
  }
  // Ready-made kits that use this kind of product fill the slots guides leave.
  for (const m of moodsForCollection(slug)) {
    const board = getMoodBoard(m);
    if (board) links.push({ href: `/${region}/mood/${m}`, title: pick(board.h1), kind: 'mood' });
  }
  const theme = themeForCollection(slug);
  const siblings = (theme?.slugs || [])
    .filter((s) => s !== slug)
    .map((s) => getCollection(s))
    .filter(Boolean)
    .slice(0, 8)
    .map((c: any) => ({ slug: c.slug, name: pick(c.name) || pick(c.tag) || c.slug }));
  return {
    links: links.slice(0, 6),
    siblings,
    themeName: theme ? themeLabel(theme.key, lang) : '',
  };
}
