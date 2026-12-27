import { kitUi } from '../../lib/mood-i18n/ui';
import { earlyCopy } from '../../lib/early-copy';
import { GetServerSideProps } from 'next';
import MallGlance from '../../components/MallGlance';
import Header from '../../components/Header';
import Icon from '../../components/icons';
import ProductCard from '../../components/ProductCard';
import SeoHead from '../../components/SeoHead';
import { getRegion, isValidRegion, RegionCode } from '../../lib/regions';
import { rankedCollectionCandidates, SearchProduct, withProductPageOffers } from '../../lib/aliexpress';
import {
  breadcrumbJsonLd,
  itemListJsonLd,
  productJsonLd,
  getCollectionOgImage,
  SITE_URL,
} from '../../lib/seo';
import { getTrendCategories } from '../../lib/trend-calendar';
import { dedupeByTitle } from '../../lib/trending';
import type { RegionConfig } from '../../lib/regions';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE, offersChecked } from '../../lib/cache';
import { RECENT_CHANGES } from '../../lib/daily-rate';
import { ratesFor, readRisers, ShownRiser } from '../../lib/trending-pages';
import { productImage } from '../../lib/img';
import { oneDecimal, shortCount } from '../../lib/page-format';
import { isTrendRegion } from '../../lib/trend-page';
import { trendCopy } from '../../lib/trend-page-copy';
import { themeCopy } from '../../lib/trend-theme-copy';
import { themeTiles, type ThemeTile } from '../../lib/trend-themes';
import ThemeTiles from '../../components/ThemeTiles';
import { tagged } from '../../lib/call-source';

interface TrendingProduct extends SearchProduct {
  trendReason: string;
  trendScore: number;
  categoryLabel: string;
  /** Measured units/day, when we have two snapshots to compare. */
  soldPerDay?: number;
}

interface TrendingPageProps {
  region: RegionCode;
  config: RegionConfig;
  products: TrendingProduct[];
  risers: ShownRiser[];
  /** Live trend pages in this region; the hub link shows only when there is one. */
  trendPages: number;
  earlyPage: boolean;
  themes: ThemeTile[];
  rtl: boolean;
  generatedAt: string;
}

// Categories come from lib/trend-calendar.ts, derived from today's date and
// the region — this used to be a frozen array, which is how an Israeli page
// ended up leading with Halloween in August.

const REASONS: Record<RegionConfig['lang'], { sold: (n: string) => string; loved: (stars: string, n: string) => string; rated: (stars: string) => string; now: string }> = {
  en: { sold: (n) => `${n} sold`, loved: (s, n) => `Rated ${s} · ${n} sold`, rated: (s) => `Top rated ${s}`, now: 'Trending now' },
  he: { sold: (n) => `נמכר ${n} פעמים`, loved: (s, n) => `דירוג מעולה ${s} · ${n} נמכרו`, rated: (s) => `דירוג גבוה ${s}`, now: 'טרנד חם עכשיו' },
  fr: { sold: (n) => `${n} vendus`, loved: (s, n) => `Noté ${s} · ${n} vendus`, rated: (s) => `Très bien noté : ${s}`, now: 'Tendance en ce moment' },
  de: { sold: (n) => `${n} verkauft`, loved: (s, n) => `Bewertung ${s} · ${n} verkauft`, rated: (s) => `Top bewertet: ${s}`, now: 'Gerade im Trend' },
  es: { sold: (n) => `${n} vendidos`, loved: (s, n) => `Nota ${s} · ${n} vendidos`, rated: (s) => `Muy bien valorado: ${s}`, now: 'Tendencia ahora' },
  it: { sold: (n) => `${n} venduti`, loved: (s, n) => `Voto ${s} · ${n} venduti`, rated: (s) => `Ottimo voto: ${s}`, now: 'Di tendenza ora' },
  ru: { sold: (n) => `Продано: ${n}`, loved: (s, n) => `Оценка ${s} · продано ${n}`, rated: (s) => `Высокая оценка ${s}`, now: 'Сейчас в тренде' },
};

export function getTrendReason(p: SearchProduct, lang: RegionConfig['lang']): string {
  const volume = p.volume || 0;
  const rating = (p.rating || 0) / 20;
  const r = REASONS[lang];
  const sold = shortCount(volume, lang);
  const stars = oneDecimal(rating, lang, 1);
  if (volume >= 10000) return r.sold(sold);
  if (rating >= 4.7 && volume >= 1000) return r.loved(stars, sold);
  if (rating >= 4.5) return r.rated(stars);
  return r.now;
}

/**
 * Reason text for an item we have actually measured selling. Distinct from
 * getTrendReason, which infers from lifetime figures — this one is a claim we
 * can stand behind because we counted it.
 */
export function risingReason(perDay: number, lang: RegionConfig['lang'], numbers = lang): string {
  const n = oneDecimal(perDay >= 10 ? Math.round(perDay) : Math.round(perDay * 10) / 10, numbers);
  if (lang === 'he') return `~${n} נמכרו ביום השבוע`;
  if (lang === 'ru') return `~${n} шт. в день на этой неделе`;
  if (lang === 'fr') return `~${n} vendus par jour cette semaine`;
  if (lang === 'de') return `~${n} Verkäufe pro Tag diese Woche`;
  if (lang === 'es') return `~${n} vendidos al día esta semana`;
  if (lang === 'it') return `~${n} venduti al giorno questa settimana`;
  return `~${n} sold a day this week`;
}

function scoreTrending(p: SearchProduct, soldPerDay?: number): number {
  const volume = p.volume || 0;
  const rating = p.rating || 0;
  const discount = p.discount ? parseInt(p.discount.replace(/[^0-9]/g, ''), 10) || 0 : 0;
  // `recent * 25` used to sit here, reading SearchProduct.reviewCount — a field
  // the affiliate API does not return, so the heaviest-looking term in this
  // formula contributed exactly nothing on every product.
  const base = volume * 15 + rating * 5 + discount * 50;
  // Measured momentum, where we have it. Lifetime volume tells you what sold
  // well once; units-sold-per-day tells you what is selling now, which is the
  // question this page asks — so it dominates when a reading exists.
  return base + (soldPerDay ?? 0) * 5000;
}

async function fetchTrendingProducts(region: string, limit = 30): Promise<TrendingProduct[]> {
  const all: TrendingProduct[] = [];
  const seen = new Set<string>();
  const cfg = getRegion(region);
  const lang = cfg.lang || 'en';

  const categories = getTrendCategories(region);
  const perCategory = Math.ceil((limit * 2) / categories.length);

  await Promise.allSettled(
    categories.map(async (cat) => {
      try {
        const products = await rankedCollectionCandidates(region, cat.keywords.slice(0, 1), perCategory);
        for (const p of products) {
          if (!p.id || seen.has(p.id)) continue;
          seen.add(p.id);
          all.push({
            ...p,
            // The structured data's wording; the badge is written in the page's language when it is drawn.
            trendReason: getTrendReason(p, lang === 'he' ? 'he' : 'en'),
            trendScore: 0, // set below, once measured velocity is available
            categoryLabel: cat.label[lang] || cat.label.en,
          });
        }
      } catch {
        /* ignore per-category failures */
      }
    })
  );

  const velocity = await ratesFor(region, all.map((p) => p.id!).filter(Boolean));

  for (const p of all) {
    const perDay = p.id ? velocity.get(p.id) : undefined;
    p.trendScore = scoreTrending(p, perDay);
    p.soldPerDay = perDay;
    if (perDay && perDay >= 1) p.trendReason = risingReason(perDay, lang, 'en');
  }

  // No write here. A fire-and-forget promise in a serverless function is not
  // guaranteed to run — the instance can freeze once the response is sent — so
  // it would be a write that works sometimes. The daily cron is the writer.

  // Score desc, id asc for determinism, then drop near-identical titles
  // (same item relisted under a new supplier ID) keeping the best-scored.
  all.sort((a, b) => b.trendScore - a.trendScore || (a.id < b.id ? -1 : 1));
  // Price-check only what can be shown (plus spares for ids the by-id lookup drops), not every candidate.
  const shortlist = dedupeByTitle(all, (p) => p.title || '').slice(0, Math.ceil(limit * 1.2));
  return (await withProductPageOffers(shortlist, region)).slice(0, limit);
}

export default function TrendingPage({ region, config, products, risers, trendPages = 0, earlyPage = false, themes = [], rtl, generatedAt }: TrendingPageProps) {
  const lang = config.lang || 'en';
  const pageUrl = `${SITE_URL}/${region}/trending`;
  const ogImage = getCollectionOgImage('trending', rtl ? 'מוצרים טרנדיים 2026' : 'Trending Products 2026', lang);

  const copy = {
    title: {
      en: 'Trending Products 2026 — Top AliExpress Deals Right Now',
      he: 'מוצרים טרנדיים 2026 — הדילים הכי שווים באליאקספרס',
      fr: 'Produits Tendance 2026 — Meilleures Offres AliExpress',
      de: 'Trendprodukte 2026 — Top AliExpress Angebote',
      es: 'Productos Tendencia 2026 — Mejores Ofertas AliExpress',
      it: 'Prodotti Trend 2026 — Migliori Offerte AliExpress',
      ru: 'Трендовые товары 2026 — Лучшие предложения AliExpress',
    },
    h1: {
      en: 'Trending Products 2026',
      he: 'מוצרים טרנדיים 2026',
      fr: 'Produits Tendance 2026',
      de: 'Trendprodukte 2026',
      es: 'Productos Tendencia 2026',
      it: 'Prodotti Trend 2026',
      ru: 'Трендовые товары 2026',
    },
    intro: {
      en: 'Hand-picked AliExpress bestsellers updated daily. We rank by real sales volume, recent orders, rating and discount so you see what is actually trending right now.',
      he: 'רשימה יומית של המוצרים הנמכרים ביותר באליאקספרס. אנחנו מדרגים לפי מכירות אמיתיות, הזמנות אחרונות, דירוג והנחות.',
      fr: 'Sélection quotidienne des best-sellers AliExpress. Classement par ventes réelles, commandes récentes, notes et remises.',
      de: 'Täglich aktualisierte AliExpress-Bestseller. Sortiert nach echten Verkäufen, aktuellen Bestellungen, Bewertungen und Rabatten.',
      es: 'Bestsellers de AliExpress actualizados a diario. Ordenados por ventas reales, pedidos recientes, valoraciones y descuentos.',
      it: 'Bestseller AliExpress aggiornati giornalmente. Classificati per vendite reali, ordini recenti, recensioni e sconti.',
      ru: 'Ежедневно обновляемые бестселлеры AliExpress. Сортировка по реальным продажам, недавним заказам, рейтингу и скидкам.',
    },
    metaDesc: {
      en: 'Discover trending AliExpress products 2026: top-selling gadgets, home gear, smart home, phone accessories and more with direct affiliate links and daily updates.',
      he: 'גלו מוצרים טרנדיים באליאקספרס לשנת 2026: גאדג\'טים, ציוד ביתי, בית חכם, אביזרי טלפון ועוד עם קישורי שותפים ישירים ועדכונים יומיים.',
      fr: 'Découvrez les produits tendance AliExpress 2026 : gadgets, maison, objets connectés, accessoires téléphone avec liens affiliés et mises à jour quotidiennes.',
      de: 'Entdecken Sie Trendprodukte AliExpress 2026: Gadgets, Haushalt, Smart Home, Handy-Zubehör mit Affiliate-Links und täglichen Updates.',
      es: 'Descubre productos tendencia AliExpress 2026: gadgets, hogar, hogar inteligente, accesorios móvil con enlaces de afiliados y actualizaciones diarias.',
      it: 'Scopri i prodotti trend AliExpress 2026: gadget, casa, smart home, accessori telefono con link affiliati e aggiornamenti giornalieri.',
      ru: 'Откройте трендовые товары AliExpress 2026: гаджеты, товары для дома, умный дом, аксессуары для телефона с партнёрскими ссылками и ежедневными обновлениями.',
    },
    risersTitle: {
      en: 'Selling fastest this week',
      he: 'הנמכרים הכי מהר השבוע',
      fr: 'Les ventes qui montent le plus vite cette semaine',
      de: 'Diese Woche am schnellsten verkauft',
      es: 'Lo que más rápido se vende esta semana',
      it: 'Le vendite più rapide di questa settimana',
      ru: 'Быстрее всего продаются на этой неделе',
    },
    risersNote: {
      en: `The typical day over the past week, from our own daily count of each listing's AliExpress orders. The home page shows the last ${RECENT_CHANGES} counts only, so its number for the same product can differ.`,
      he: `יום רגיל בשבוע האחרון, לפי הספירה היומית שלנו של ההזמנות של כל מוצר באליאקספרס. בעמוד הבית מופיעות רק ${RECENT_CHANGES} הספירות האחרונות, ולכן המספר שם לאותו מוצר יכול להיות שונה.`,
      fr: `Une journée typique de la semaine écoulée, d'après notre relevé quotidien des commandes AliExpress de chaque annonce. La page d'accueil ne tient compte que des ${RECENT_CHANGES} derniers relevés : le chiffre d'un même produit peut y être différent.`,
      de: `Ein typischer Tag der letzten Woche, aus unserer täglichen Zählung der AliExpress-Bestellungen je Angebot. Die Startseite zeigt nur die letzten ${RECENT_CHANGES} Zählungen, deshalb kann die Zahl für dasselbe Produkt dort abweichen.`,
      es: `Un día típico de la última semana, según nuestro recuento diario de pedidos de AliExpress de cada anuncio. La página de inicio usa solo los últimos ${RECENT_CHANGES} recuentos, así que la cifra del mismo producto puede ser distinta.`,
      it: `Un giorno tipico dell'ultima settimana, dal nostro conteggio quotidiano degli ordini AliExpress di ogni inserzione. La home usa solo gli ultimi ${RECENT_CHANGES} conteggi, quindi il numero dello stesso prodotto può essere diverso.`,
      ru: `Обычный день за последнюю неделю, по нашему ежедневному подсчёту заказов каждого товара на AliExpress. На главной учитываются только последние ${RECENT_CHANGES} подсчёта, поэтому число для того же товара может отличаться.`,
    },
    updated: {
      en: 'Updated daily ·',
      he: 'מתעדכן יומיומית ·',
      fr: 'Mis à jour quotidiennement ·',
      de: 'Täglich aktualisiert ·',
      es: 'Actualizado diariamente ·',
      it: 'Aggiornato giornalmente ·',
      ru: 'Обновляется ежедневно ·',
    },
    crumb: { en: 'Trending', he: 'מוצרים טרנדיים', fr: 'Tendances', de: 'Trends', es: 'Tendencias', it: 'Tendenze', ru: 'Тренды' },
    listLabel: {
      en: 'Trending products',
      he: 'מוצרים טרנדיים',
      fr: 'Produits tendance',
      de: 'Trendprodukte',
      es: 'Productos en tendencia',
      it: 'Prodotti di tendenza',
      ru: 'Трендовые товары',
    },
    none: {
      en: 'No trending products found right now — please check back in a few minutes.',
      he: 'לא נמצאו מוצרים טרנדיים כרגע — נסו שוב בעוד כמה דקות.',
      fr: 'Aucun produit tendance pour le moment. Revenez dans quelques minutes.',
      de: 'Gerade gibt es keine Trendprodukte. Schau in ein paar Minuten noch einmal vorbei.',
      es: 'Ahora mismo no hay productos en tendencia. Vuelve en unos minutos.',
      it: 'Al momento non ci sono prodotti di tendenza. Torna tra qualche minuto.',
      ru: 'Сейчас трендовых товаров нет. Загляните через несколько минут.',
    },
    whyTitle: {
      en: 'What makes these products trending?',
      he: 'מה זה מוצרים טרנדיים?',
      fr: 'Pourquoi ces produits sont-ils en tendance ?',
      de: 'Warum liegen diese Produkte im Trend?',
      es: '¿Por qué son tendencia estos productos?',
      it: 'Perché questi prodotti sono di tendenza?',
      ru: 'Почему эти товары в тренде?',
    },
    why: {
      en: 'This list is refreshed daily and ranked using real AliExpress signals: total sales, recent orders, buyer ratings and current discounts. The list and the product page both use our latest daily price records. AliExpress may have changed the price since then, so check the seller page before you pay.',
      he: 'הרשימה מתעדכנת כל יום ומבוססת על נתוני מכירות אמיתיים מאליאקספרס: כמות מכירות, הזמנות בשבוע האחרון, דירוג קונים והנחות נוכחיות. גם הרשימה וגם עמוד המוצר מציגים את המחירים האחרונים שתיעדנו מדי יום. ייתכן שאליאקספרס שינתה את המחיר מאז, ולכן כדאי לבדוק את עמוד המוכר לפני התשלום.',
      fr: 'La liste est refaite chaque jour à partir des données d’AliExpress : ventes totales, commandes récentes, notes des acheteurs et remises en cours. La liste et la page du produit utilisent toutes deux nos derniers relevés de prix quotidiens. AliExpress a pu changer le prix depuis, alors vérifiez la page du vendeur avant de payer.',
      de: 'Die Liste entsteht jeden Tag neu aus AliExpress-Daten: Verkäufe insgesamt, aktuelle Bestellungen, Käuferbewertungen und laufende Rabatte. Die Liste und die Produktseite nutzen beide unsere letzten täglichen Preisaufzeichnungen. AliExpress kann den Preis seitdem geändert haben, prüfe also vor dem Bezahlen die Seite des Verkäufers.',
      es: 'La lista se renueva cada día con datos de AliExpress: ventas totales, pedidos recientes, valoraciones de compradores y descuentos vigentes. Tanto la lista como la página del producto usan nuestros últimos registros diarios de precios. AliExpress puede haber cambiado el precio desde entonces, así que revisa la página del vendedor antes de pagar.',
      it: 'La lista si aggiorna ogni giorno con i dati di AliExpress: vendite totali, ordini recenti, valutazioni degli acquirenti e sconti in corso. Sia la lista sia la pagina del prodotto usano le nostre ultime rilevazioni giornaliere dei prezzi. AliExpress potrebbe aver cambiato il prezzo da allora, quindi controlla la pagina del venditore prima di pagare.',
      ru: 'Список обновляется каждый день по данным AliExpress: общие продажи, недавние заказы, оценки покупателей и текущие скидки. И список, и страница товара показывают последние цены из наших ежедневных записей. С тех пор AliExpress мог изменить цену, поэтому перед оплатой проверьте страницу продавца.',
    },
  };

  const t = (obj: Record<string, string>) => obj[lang] || obj.en;

  const structuredData: Record<string, unknown>[] = [];
  structuredData.push(
    breadcrumbJsonLd([
      { name: rtl ? 'דף הבית' : 'Home', url: `${SITE_URL}/${region}` },
      { name: rtl ? 'מוצרים טרנדיים' : 'Trending', url: pageUrl },
    ])
  );

  if (risers.length > 0) {
    structuredData.push(
      itemListJsonLd(
        t(copy.risersTitle),
        pageUrl,
        risers.map((r, i) => ({ name: r.title, url: `${SITE_URL}/${region}/product/${encodeURIComponent(r.id)}`, image: r.imageUrl, position: i + 1 }))
      )
    );
  }

  if (products.length > 0) {
    structuredData.push(
      itemListJsonLd(
        t(copy.title),
        pageUrl,
        products.slice(0, 30).map((p, i) => ({
          name: p.title,
          url: p.id ? `${SITE_URL}/${region}/product/${encodeURIComponent(p.id)}` : pageUrl,
          image: p.imageUrl,
          position: i + 1,
        }))
      )
    );

    for (const p of products.slice(0, 12)) {
      structuredData.push(
        productJsonLd({
          title: p.title,
          description: `${p.trendReason} — ${p.categoryLabel}`,
          image: p.imageUrl,
          url: p.id ? `${SITE_URL}/${region}/product/${encodeURIComponent(p.id)}` : pageUrl,
          seller: p.shopName,
          price: p.price,
          currency: config.currency,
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
        path="/trending"
        title={t(copy.title)}
        description={t(copy.metaDesc)}
        image={ogImage}
        ogType="website"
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
            {kitUi(lang).home}
          </a>
          <span>/</span>
          <span style={{ color: 'var(--shopli-navy)' }}>{t(copy.crumb)}</span>
        </nav>

        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'oklch(90% 0.06 45)', color: 'var(--shopli-orange-text)' }}
            >
              <Icon name="trending-up" size={20} />
            </div>
            <h1
              className="text-2xl md:text-4xl font-extrabold"
              style={{ color: 'var(--shopli-navy)' }}
            >
              {t(copy.h1)}
            </h1>
          </div>
          <p className="max-w-2xl text-base leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
            {t(copy.intro)}
          </p>
          <p className="text-xs mt-2" style={{ color: 'var(--shopli-warm-gray)' }}>
            {t(copy.updated)} {generatedAt}
          </p>
          <ThemeTiles region={region} tiles={themes} heading={themeCopy(config.lang).hubTitle} className="mt-5" />
          {trendPages > 0 && (
            <p className="text-sm font-semibold mt-3">
              <a href={`/${region}/trend`} className="underline underline-offset-2" style={{ color: 'var(--shopli-orange-text)' }}>
                {trendCopy(config.lang).hubLink}
              </a>
            </p>
          )}
          {earlyPage && (
            <p className="text-sm font-semibold mt-2">
              <a href={`/${region}/early`} className="underline underline-offset-2" style={{ color: 'var(--shopli-orange-text)' }}>
                {earlyCopy(config.lang).link}
              </a>
            </p>
          )}
        </div>

        {risers.length > 0 && (
          <section className="mb-10" aria-labelledby="risers-title">
            <h2 id="risers-title" className="text-lg md:text-xl font-bold" style={{ color: 'var(--shopli-navy)' }}>
              {t(copy.risersTitle)}
            </h2>
            <p className="text-xs mt-1 mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>
              {t(copy.risersNote)}
            </p>
            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {risers.map((r, i) => (
                <li key={r.id}>
                  <a
                    href={`/${region}/product/${encodeURIComponent(r.id)}`}
                    className="flex items-center gap-3 p-2 rounded-xl border border-[#141414]/10 hover:border-[#141414]/40 transition-colors"
                  >
                    <span className="w-5 text-sm font-bold tabular-nums text-center" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {i + 1}
                    </span>
                    {r.imageUrl && (
                      <img {...productImage(r.imageUrl, 64)} alt="" className="w-14 h-14 rounded-lg object-cover bg-[#FFF4E4] shrink-0" />
                    )}
                    <span className="min-w-0">
                      <span className="block text-sm leading-snug line-clamp-2" style={{ color: 'var(--shopli-navy)' }}>
                        {r.title}
                      </span>
                      <span className="block text-xs font-semibold mt-0.5" style={{ color: 'var(--shopli-orange-text)' }}>
                        {risingReason(r.perDay, lang)}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </section>
        )}

        <MallGlance region={region} placement="trending" className="mb-10" />

        {products.length === 0 ? (
          <div className="py-20 text-center" style={{ color: 'var(--shopli-warm-gray)' }}>
            {t(copy.none)}
          </div>
        ) : (
          <section
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4"
            data-trending-hub="true"
            aria-label={t(copy.listLabel)}
          >
            {products.map((p) => (
              <div key={p.id} className="relative">
                <div
                  className="absolute -top-2 start-2 z-10 text-[0.65rem] font-bold px-2.5 py-1 rounded-full "
                  style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
                >
                  {p.soldPerDay && p.soldPerDay >= 1 ? risingReason(p.soldPerDay, lang) : getTrendReason(p, lang)}
                </div>
                <ProductCard
                  product={p}
                  currencySymbol={config.currencySymbol}
                  rtl={rtl}
                  locale={lang}
                  region={region}
                  category={p.categoryLabel}
                  showCompareLink
                  showShare
                  className="h-full"
                  trendingHub={true}
                />
              </div>
            ))}
          </section>
        )}

        <section className="mt-12 py-8 border-t border-[#141414]">
          <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--shopli-navy)' }}>
            {t(copy.whyTitle)}
          </h2>
          <p className="text-sm leading-relaxed max-w-3xl" style={{ color: 'var(--shopli-warm-gray)' }}>
            {t(copy.why)}
          </p>
        </section>
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = tagged('trending', async ({ params, query, res }) => {
  const region = (query?.region as string) || (params?.region as string) || 'eu';
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';

  const [earlyIn, products, risers, trendPages] = await Promise.all([
    import('../../lib/early-store').then((m) => m.earlyListedRegions()).catch(() => new Set<string>()),
    fetchTrendingProducts(region, 30),
    readRisers(region),
    isTrendRegion(region) ? import('../../lib/trend-page-store').then((m) => m.liveTrendPages(region)).then((p) => p.length).catch(() => 0) : Promise.resolve(0),
  ]);
  const generatedAt = new Date().toISOString().split('T')[0];

  // SEO landing page updated daily — let the edge cache absorb renders.
  // 6h stale window, not a day: this page emits Product offers.price, and a
  // day-old copy would serve stale prices in structured data; 1h left most
  // crawler visits rendering cold.
  cacheIfNotEmpty(res, products.length > 0 && offersChecked(products), PRICE_PAGE_CACHE);

  return {
    props: {
      region,
      config,
      products: JSON.parse(JSON.stringify(products)),
      risers,
      trendPages,
      earlyPage: earlyIn.has(region),
      themes: themeTiles(region, config.lang),
      rtl,
      generatedAt,
    },
  };
});
