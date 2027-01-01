import { GetServerSideProps } from 'next';
import { aliexpressIdFromInput, searchText } from '../../lib/ae-link';
import { parseProductRef, resolveShortLink } from '../../lib/agent';
import { watchProduct } from '../../lib/trend-velocity';
import { useEffect } from 'react';
import Header from '../../components/Header';
import Icon from '../../components/icons';
import PopularNow from '../../components/PopularNow';
import SearchBox from '../../components/SearchBox';
import SearchResults from '../../components/SearchResults';
import SeoHead from '../../components/SeoHead';
import { getRegion, isValidRegion, RegionCode, RegionConfig } from '../../lib/regions';
import { breadcrumbJsonLd, itemListJsonLd, productJsonLd, SITE_URL } from '../../lib/seo';
import type { SearchCard } from '../../lib/search-live';
import { fill } from '../../lib/search-copy';
import type { StoreHit } from '../../lib/search-results';
import { isBotUserAgent } from '../../lib/out-link';
import { cacheIfNotEmpty } from '../../lib/cache';
import { endedProduct } from '../../lib/ended-products';
import { clientAddress, rateLimiter } from '../../lib/rate-limit';
import { tagged } from '../../lib/call-source';

interface SearchPageProps {
  region: RegionCode;
  config: RegionConfig;
  query: string;
  products: SearchCard[];
  offers?: StoreHit[];
  /** False while the page still has to ask AliExpress itself. */
  settled?: boolean;
  /** True when `products` hold most of the words searched for, not all. */
  near?: boolean;
  rtl: boolean;
  error: string | null;
  /** Set when an ended listing redirected here: its id and name in the page's language. */
  ended?: { id: string; name: string } | null;
}

const SEARCH_COPY: Record<string, Record<string, string>> = {
  en: {
    home: "Home",
    search: "Search",
    heading: "Search products",
    placeholder: "Search or paste an AliExpress link",
    button: "Search",
    none: "No products found",
    tryAnother: "Try another query or browse categories",
    browse: "Browse categories →",
    results: "{n} results for \"{q}\"",
    title: "Search: {q} | Shopli",
    titleEmpty: "Search products | Shopli",
    desc: "Search results for \"{q}\" on AliExpress — prices, ratings and deals.",
    descEmpty: "Search AliExpress products. Compare prices and find deals.",
  },
  he: {
    home: "דף הבית",
    search: "חיפוש",
    heading: "חיפוש מוצרים",
    placeholder: "חפשו או הדביקו קישור מאליאקספרס",
    button: "חפש",
    none: "לא נמצאו מוצרים",
    tryAnother: "נסו מילת חיפוש אחרת או עברו לקטגוריות",
    browse: "לקטגוריות ←",
    results: "{n} תוצאות עבור \"{q}\"",
    title: "חיפוש: {q} | שופלי",
    titleEmpty: "חיפוש מוצרים | שופלי",
    desc: "תוצאות חיפוש עבור \"{q}\" מאליאקספרס — מחירים, דירוגים ודילים.",
    descEmpty: "חפשו מוצרים מאליאקספרס. השוו מחירים ומצאו דילים.",
  },
  fr: {
    home: "Accueil",
    search: "Recherche",
    heading: "Rechercher des produits",
    placeholder: "Rechercher ou coller un lien AliExpress",
    button: "Rechercher",
    none: "Aucun produit trouvé",
    tryAnother: "Essayez une autre recherche ou parcourez les catégories",
    browse: "Voir les catégories →",
    results: "{n} résultats pour « {q} »",
    title: "Recherche : {q} | Shopli",
    titleEmpty: "Rechercher des produits | Shopli",
    desc: "Résultats pour « {q} » sur AliExpress : prix, notes et offres.",
    descEmpty: "Cherchez des produits AliExpress. Comparez les prix et trouvez les bonnes offres.",
  },
  de: {
    home: "Start",
    search: "Suche",
    heading: "Produkte suchen",
    placeholder: "Suchen oder AliExpress-Link einfügen",
    button: "Suchen",
    none: "Keine Produkte gefunden",
    tryAnother: "Versuchen Sie einen anderen Suchbegriff oder stöbern Sie in den Kategorien",
    browse: "Zu den Kategorien →",
    results: "{n} Ergebnisse für „{q}“",
    title: "Suche: {q} | Shopli",
    titleEmpty: "Produkte suchen | Shopli",
    desc: "Suchergebnisse für „{q}“ auf AliExpress: Preise, Bewertungen und Angebote.",
    descEmpty: "AliExpress-Produkte suchen. Preise vergleichen und Angebote finden.",
  },
  es: {
    home: "Inicio",
    search: "Búsqueda",
    heading: "Buscar productos",
    placeholder: "Busca o pega un enlace de AliExpress",
    button: "Buscar",
    none: "No se encontraron productos",
    tryAnother: "Prueba otra búsqueda o explora las categorías",
    browse: "Ver categorías →",
    results: "{n} resultados para «{q}»",
    title: "Búsqueda: {q} | Shopli",
    titleEmpty: "Buscar productos | Shopli",
    desc: "Resultados para «{q}» en AliExpress: precios, valoraciones y ofertas.",
    descEmpty: "Busca productos de AliExpress. Compara precios y encuentra ofertas.",
  },
  it: {
    home: "Home",
    search: "Ricerca",
    heading: "Cerca prodotti",
    placeholder: "Cerca o incolla un link AliExpress",
    button: "Cerca",
    none: "Nessun prodotto trovato",
    tryAnother: "Prova un’altra ricerca o sfoglia le categorie",
    browse: "Vai alle categorie →",
    results: "{n} risultati per «{q}»",
    title: "Ricerca: {q} | Shopli",
    titleEmpty: "Cerca prodotti | Shopli",
    desc: "Risultati per «{q}» su AliExpress: prezzi, valutazioni e offerte.",
    descEmpty: "Cerca prodotti AliExpress. Confronta i prezzi e trova le offerte.",
  },
  ru: {
    home: "Главная",
    search: "Поиск",
    heading: "Поиск товаров",
    placeholder: "Найдите товар или вставьте ссылку AliExpress",
    button: "Найти",
    none: "Товары не найдены",
    tryAnother: "Попробуйте другой запрос или выберите категорию",
    browse: "К категориям →",
    results: "Найдено {n} по запросу «{q}»",
    title: "Поиск: {q} | Shopli",
    titleEmpty: "Поиск товаров | Shopli",
    desc: "Результаты по запросу «{q}» на AliExpress: цены, оценки и скидки.",
    descEmpty: "Ищите товары на AliExpress. Сравнивайте цены и находите скидки.",
  },
};

export default function SearchPage({
  region,
  config,
  query: initialQuery,
  products,
  offers = [],
  settled = true,
  near = false,
  rtl,
  error,
  ended = null,
}: SearchPageProps) {
  const lang = config.lang || 'en';
  const sc = SEARCH_COPY[lang] || SEARCH_COPY.en;

  useEffect(() => {
    if (!ended) return;
    try {
      window.posthog?.capture('ended_product_search_view', { product_id: ended.id, region, results: products.length });
    } catch {
      /* analytics must never break the page */
    }
  }, [ended, region, products.length]);

  const pageUrl = `${SITE_URL}/${region}/search${initialQuery ? `?q=${encodeURIComponent(initialQuery)}` : ''}`;
  const title = initialQuery ? fill(sc.title, { q: initialQuery }) : sc.titleEmpty;
  const description = initialQuery ? fill(sc.desc, { q: initialQuery }) : sc.descEmpty;

  const structuredData: Record<string, unknown>[] = [
    breadcrumbJsonLd([
      { name: sc.home, url: `${SITE_URL}/${region}` },
      { name: sc.search, url: `${SITE_URL}/${region}/search` },
      ...(initialQuery
        ? [{ name: initialQuery, url: pageUrl }]
        : []),
    ]),
  ];

  // The buy link is our own redirect, which structured data must not point at.
  const offerUrl = (p: SearchCard) => `${SITE_URL}/${region}/product/${p.id}`;
  if (products.length > 0) {
    structuredData.push(
      itemListJsonLd(
        title.replace(' | Shopli', '').replace(' | שופלי', ''),
        pageUrl,
        products.map((p, i) => ({
          name: p.title,
          url: offerUrl(p),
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
          url: offerUrl(p),
          seller: p.shopName,
          price: p.price,
          currency: p.currency || config.currency,
          sku: p.id,
          region,
        })
      );
    }
  }

  return (
    <>
      <SeoHead
        region={region}
        path="/search"
        title={title}
        description={description}
        canonical={pageUrl}
        noindex={!initialQuery}
        hideFromGoogle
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
            {sc.home}
          </a>
          <span>/</span>
          <span style={{ color: 'var(--shopli-navy)' }}>
            {sc.search}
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
          {sc.heading}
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

        <SearchBox
          region={region}
          lang={lang}
          surface="page"
          initial={initialQuery}
          className="flex gap-2 mb-8 max-w-xl"
          placeholder={sc.placeholder}
          label={sc.heading}
          inputClassName="w-full px-4 py-3 text-base sm:text-sm rounded-xl border border-[#141414] focus:outline-none focus:ring-2 focus:ring-orange-200"
          inputStyle={{ color: 'var(--shopli-navy)' }}
          autoFocus={!initialQuery}
          button={
            <button type="submit" className="btn-primary shrink-0">
              <Icon name="search" size={16} />
              {sc.button}
            </button>
          }
        />

        {error && (
          <p className="text-sm text-red-600 mb-4" role="alert">
            {error}
          </p>
        )}

        {initialQuery && !error && (
          <SearchResults
            key={`${region}|${initialQuery}`}
            region={region}
            query={initialQuery}
            recorded={products}
            offers={offers}
            settled={settled}
            near={near}
            symbol={config.currencySymbol}
            rtl={rtl}
            lang={lang}
            copy={sc as { results: string; none: string; tryAnother: string; browse: string }}
          />
        )}

        {!initialQuery && !error && <PopularNow region={region} lang={lang} symbol={config.currencySymbol} rtl={rtl} />}
      </main>
    </>
  );
}

// The same as /api/search/live, which everyone else's search goes through.
const allow = rateLimiter(12, 0.5);

export const getServerSideProps: GetServerSideProps = tagged('search', async ({ params, query, req, res }) => {
  const region = ((params?.region as string) || 'eu') as RegionCode;
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';
  const asked = typeof query?.q === 'string' ? query.q.trim() : '';
  const title = searchText(asked);
  const q = title || asked;
  const endedListing = endedProduct(query?.ended);
  const ended = endedListing
    ? { id: String(query.ended), name: rtl ? endedListing.name.he : endedListing.name.en }
    : null;

  // A pasted AliExpress link goes to our page for it, where the verdict answers
  // "is this a good deal?", and joins the daily price record so that verdict fills in.
  const pasted = aliexpressIdFromInput(asked);
  const ref = pasted ? { id: pasted } : parseProductRef(asked);
  if (ref) {
    const pastedId = 'id' in ref ? ref.id : await resolveShortLink(ref.shortUrl);
    if (pastedId) {
      await Promise.race([watchProduct(region, { id: pastedId }), new Promise((r) => setTimeout(r, 800))]);
      return { redirect: { destination: `/${region}/product/${pastedId}`, permanent: false } };
    }
    // A dead link beside a title still says what to look for.
    if (!title) return {
      props: {
        region,
        config,
        query: asked,
        products: [],
        rtl,
        error: rtl
          ? 'הקישור הזה לא הוביל למוצר באליאקספרס. פתחו אותו והעתיקו את הכתובת של דף המוצר.'
          : "That link didn't lead to an AliExpress product. Open it, then copy the address of the product page.",
      },
    };
  }

  let products: SearchCard[] = [];
  let offers: StoreHit[] = [];
  // A crawler or an assistant reads this HTML and nothing after it, so it gets AliExpress's answer too.
  let settled = !q || (isBotUserAgent(req.headers['user-agent']) && allow(clientAddress(req)));
  let shareable = false;
  let near = false;
  if (q) {
    const { liveResults, openingCards } = await import('../../lib/search-live');
    const { searchStoreOffers } = await import('../../lib/store-search');
    const [found, stores] = await Promise.all([
      settled ? liveResults(region, q) : openingCards(region, q).then((opening) => ({ ...opening, ok: false, checked: false })),
      searchStoreOffers(q, region, config.currency, config.lang, { limit: 4 }),
    ]);
    products = found.products;
    near = !!found.near;
    settled = found.ok;
    shareable = found.ok && found.checked && !!stores;
    offers = stores || [];
  }

  // The CDN keeps one copy per address, and a crawler must not be handed the one that still has to ask AliExpress.
  if (settled) cacheIfNotEmpty(res, shareable && products.length > 0, 'public, s-maxage=120, stale-while-revalidate=600');
  else {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vercel-CDN-Cache-Control', 'private, no-store');
  }

  return {
    props: {
      region,
      config,
      query: q,
      products: JSON.parse(JSON.stringify(products)),
      offers,
      settled,
      near,
      rtl,
      error: null,
      ended,
    },
  };
});
