import { GetServerSideProps } from 'next';
import Header from '../../components/Header';
import SearchBox from '../../components/SearchBox';
import SeoHead from '../../components/SeoHead';
import DealAlertsForm from '../../components/DealAlertsForm';
import MoodBoardsRow from '../../components/MoodBoardsRow';
import SeasonalGuides from '../../components/SeasonalGuides';
import VideoHero from '../../components/VideoHero';
import SaleReportPromo from '../../components/SaleReportPromo';
import Fold from '../../components/Fold';
import FeaturedOn from '../../components/FeaturedOn';
import { isValidRegion, RegionCode } from '../../lib/regions';
import type { RegionConfig } from '../../lib/regions';
import { useEffect, useRef } from 'react';
import RailCard from '../../components/RailCard';
import PersonalRails from '../../components/PersonalRails';
import { trackRails } from '../../lib/rail-beacon';
import { breadcrumbJsonLd, listingProductsJsonLd, websiteJsonLd, SITE_URL } from '../../lib/seo';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from '../../lib/cache';
import type { HomeCard, HomePageProps } from '../../lib/home-markdown';
import { loadHomeProps } from '../../lib/home-props';
import { PICK_WINDOW_DAYS } from '../../lib/ranking';
import { PRICE_WINDOW_DAYS } from '../../lib/weekly';
import { RECENT_CHANGES } from '../../lib/daily-rate';
import { searchBoxCopy } from '../../lib/search-copy';
import { tileBg } from '../../lib/tile';
import GiftEditsRow from '../../components/GiftEditsRow';
import { liveGiftThemes } from '../../lib/gifts';
import HomeExploreTiles from '../../components/HomeExploreTiles';
import HomeFeed, { type HomeFeedProps } from '../../components/HomeFeed';
import DealStrip from '../../components/DealStrip';
import { headlineTitle } from '../../lib/titles';
import { telegramInvite } from '../../lib/telegram-invite';
import { FEED_BATCH_MAX, FEED_BATCH_MIN, FEED_FIRST, FEED_NUMBERS, isFeedChip } from '../../lib/feed';
import { loadFeedMeta, loadFeedPage } from '../../lib/feed-load';
import { saleReportPromoVisible } from '../../lib/sale-report';
import { todayUtc } from '../../lib/weekly';
import { deckNavLabel, deckPath } from '../../lib/deck-nav';
import { tagged } from '../../lib/call-source';

/**
 * Home: "Is that AliExpress deal actually good?"
 *
 * Built only from our own tables — the daily price/order snapshots behind
 * lib/picks.ts (already quality-gated by lib/quality.ts) and the review store.
 * No live AliExpress call on the render path, which is what made this page take
 * seconds: a cold visitor used to wait on three API searches with retries.
 *
 * Picks come from every product the daily sweep tracks, not from three
 * featured collections, so the best sellers show whatever category they sit in.
 */

export const COPY = {
  en: {
    h1: 'Is that AliExpress deal actually good?',
    sub: 'We record prices and orders on thousands of products every day, so you can tell a real price drop from a made-up one.',
    label: 'Paste an AliExpress link or search',
    placeholder: 'Paste a link or search',
    check: 'Check it',
    drops: 'Real price drops today',
    dropsSub: `Cheaper than the product's own usual price over the last ${PICK_WINDOW_DAYS} days, not the seller's list price.`,
    sellers: 'Selling fast, rated well',
    sellersSub: 'What buyers are actually ordering right now, from well-rated sellers.',
    finds: "Today's best finds",
    findsSub: "Real price drops first, then what's selling fastest from well-rated sellers. All from our own daily records.",
    browse: 'Browse',
    seeAll: 'See all',
    howTitle: 'How we judge a deal',
    how: `Shopli tracks prices on AliExpress. Every day we record each product’s price and order count, which is how we can tell whether a deal is real: on the homepage, the price sits under the product’s own ${PICK_WINDOW_DAYS}-day median price (product pages and Weekly check up to ${PRICE_WINDOW_DAYS} days of recorded prices), and buyers rate it well. A discount worked out from a list price the seller made up doesn’t count. “Sold a day lately” is the middle value of our last ${RECENT_CHANGES} daily order counts; the Trending page uses the whole week. We earn a small commission if you buy, and it never changes the verdict.`,
    whyIlCta: 'Cost calculator',
    whyAlt: 'Find an alternative',
    asOf: 'Data as of',
    trust: (date: string) => `Prices recorded daily, last on ${date}. We may earn a commission.`,
    line: `Price over the last ${PICK_WINDOW_DAYS} days`,
    empty: "Today's numbers are still being collected. Search above, or browse a category.",
  },
  he: {
    h1: 'הדיל הזה מאליאקספרס באמת שווה?',
    sub: 'אנחנו מתעדים מחירים והזמנות של אלפי מוצרים כל יום, כדי שתדעו להבדיל בין ירידת מחיר אמיתית למזויפת.',
    label: 'הדביקו קישור מאליאקספרס או חפשו',
    placeholder: 'הדביקו קישור או חפשו',
    check: 'בדיקה',
    drops: 'ירידות מחיר אמיתיות היום',
    dropsSub: `זול יותר מהמחיר הרגיל של אותו מוצר ב-${PICK_WINDOW_DAYS} הימים האחרונים, לא ממחיר המחירון של המוכר.`,
    sellers: 'נמכרים מהר, עם דירוג טוב',
    sellersSub: 'מה שקונים מזמינים עכשיו, ממוכרים עם דירוג גבוה.',
    finds: 'המציאות של היום',
    findsSub: 'קודם ירידות מחיר אמיתיות, אחר כך מה שנמכר הכי מהר ממוכרים עם דירוג גבוה. הכול מהתיעוד היומי שלנו.',
    browse: 'קטגוריות',
    seeAll: 'לכל המוצרים',
    howTitle: 'איך אנחנו שופטים דיל',
    how: `ב-Shopli אנחנו עוקבים אחרי מחירים באלי אקספרס. כל יום אנחנו מתעדים את המחיר ומספר ההזמנות של כל מוצר, וכך אפשר לדעת אם דיל הוא אמיתי: בעמוד הבית המחיר נמוך מהחציון של המוצר עצמו ב-${PICK_WINDOW_DAYS} הימים האחרונים (בעמודי המוצר ובסיכום השבועי נבדקים עד ${PRICE_WINDOW_DAYS} ימי מחירים מתועדים), והקונים מדרגים אותו גבוה. הנחה שמחושבת מול מחיר מחירון שהמוכר המציא לא נחשבת. ״נמכרים ביום בזמן האחרון״ הוא הערך האמצעי של ${RECENT_CHANGES} ספירות ההזמנות היומיות האחרונות שלנו, ובעמוד הטרנדים הוא מחושב על כל השבוע. אנחנו מרוויחים עמלה קטנה אם קונים, והיא אף פעם לא משנה את ההמלצה.`,
    whyIlCta: 'כמה יעלה עם מע״מ ומכס',
    whyAlt: 'מצאו חלופה',
    asOf: 'נתונים נכון ל־',
    trust: (date: string) => `המחירים מתועדים כל יום, לאחרונה ב-${date}. ייתכן שנקבל עמלה.`,
    line: `המחיר ב-${PICK_WINDOW_DAYS} הימים האחרונים`,
    empty: 'המספרים של היום עוד נאספים. חפשו למעלה או בחרו קטגוריה.',
  },
  fr: {
    h1: 'Ce bon plan AliExpress en vaut-il vraiment la peine ?',
    sub: 'Nous relevons chaque jour les prix et les commandes de milliers de produits, pour que vous sachiez distinguer une vraie baisse de prix d’une fausse.',
    label: 'Collez un lien AliExpress ou faites une recherche',
    placeholder: 'Collez un lien ou cherchez',
    check: 'Vérifier',
    drops: 'Vraies baisses de prix du jour',
    dropsSub: `Moins cher que le prix habituel du produit sur les ${PICK_WINDOW_DAYS} derniers jours, et pas seulement que le prix barré du vendeur.`,
    sellers: 'Ça part vite, et c’est bien noté',
    sellersSub: 'Ce que les acheteurs commandent en ce moment, chez des vendeurs bien notés.',
    finds: 'Les meilleures trouvailles du jour',
    findsSub: 'D’abord les vraies baisses de prix, puis ce qui se vend le plus vite chez des vendeurs bien notés. Tout vient de nos relevés quotidiens.',
    browse: 'Parcourir',
    seeAll: 'Tout voir',
    howTitle: 'Comment nous jugeons une offre',
    how: `Shopli suit les prix sur AliExpress. Chaque jour, nous relevons le prix et le nombre de commandes de chaque produit. C’est ce qui permet de savoir si une offre est réelle : sur la page d’accueil, le prix est sous la médiane du produit sur les ${PICK_WINDOW_DAYS} derniers jours (les pages produit et le bilan hebdomadaire remontent jusqu’à ${PRICE_WINDOW_DAYS} jours), et les acheteurs le notent bien. Une remise calculée sur un prix barré inventé par le vendeur ne compte pas. « Vendus par jour récemment » est la valeur médiane de nos ${RECENT_CHANGES} derniers relevés quotidiens de commandes ; la page Tendances porte sur toute la semaine. Nous touchons une petite commission si vous achetez, et elle ne change jamais le verdict.`,
    whyIlCta: 'Calculateur de coût',
    whyAlt: 'Trouver une alternative',
    asOf: 'Données au',
    trust: (date: string) => `Prix relevés chaque jour, dernier relevé le ${date}. Nous pouvons toucher une commission.`,
    line: `Prix sur les ${PICK_WINDOW_DAYS} derniers jours`,
    empty: 'Les chiffres du jour sont en cours de collecte. Cherchez plus haut, ou parcourez une catégorie.',
  },
  de: {
    h1: 'Ist das AliExpress-Angebot wirklich gut?',
    sub: 'Wir erfassen jeden Tag Preise und Bestellungen von tausenden Produkten. So sehen Sie, ob ein Preis wirklich gefallen ist oder ob der Rabatt nur erfunden ist.',
    label: 'AliExpress-Link einfügen oder suchen',
    placeholder: 'Link einfügen oder suchen',
    check: 'Prüfen',
    drops: 'Echte Preissenkungen heute',
    dropsSub: `Günstiger als der übliche Preis des Produkts in den letzten ${PICK_WINDOW_DAYS} Tagen, nicht nur günstiger als der Listenpreis des Verkäufers.`,
    sellers: 'Gefragt und gut bewertet',
    sellersSub: 'Was Käufer gerade bestellen, bei gut bewerteten Verkäufern.',
    finds: 'Die besten Funde des Tages',
    findsSub: 'Zuerst echte Preissenkungen, dann was sich bei gut bewerteten Verkäufern am schnellsten verkauft. Alles aus unseren täglichen Aufzeichnungen.',
    browse: 'Stöbern',
    seeAll: 'Alle ansehen',
    howTitle: 'So bewerten wir ein Angebot',
    how: `Shopli verfolgt Preise auf AliExpress. Jeden Tag erfassen wir Preis und Bestellzahl jedes Produkts. Daran erkennen wir, ob ein Angebot echt ist: Auf der Startseite liegt der Preis unter dem ${PICK_WINDOW_DAYS}-Tage-Median des Produkts (Produktseiten und der Wochenbericht prüfen bis zu ${PRICE_WINDOW_DAYS} Tage), und Käufer bewerten es gut. Ein Rabatt auf einen erfundenen Listenpreis zählt nicht. „Zuletzt Verkäufe pro Tag“ ist der mittlere Wert unserer letzten ${RECENT_CHANGES} täglichen Bestellzählungen; die Trendseite nimmt die ganze Woche. Wenn Sie kaufen, erhalten wir eine kleine Provision. Sie ändert nie das Urteil.`,
    whyIlCta: 'Kostenrechner',
    whyAlt: 'Alternative finden',
    asOf: 'Daten vom',
    trust: (date: string) => `Preise täglich erfasst, zuletzt am ${date}. Wir erhalten eventuell eine Provision.`,
    line: `Preis in den letzten ${PICK_WINDOW_DAYS} Tagen`,
    empty: 'Die heutigen Zahlen werden noch erfasst. Suchen Sie oben oder stöbern Sie in einer Kategorie.',
  },
  es: {
    h1: '¿Esa oferta de AliExpress merece la pena de verdad?',
    sub: 'Cada día registramos precios y pedidos de miles de productos, para que sepas distinguir una bajada de precio real de una inventada.',
    label: 'Pega un enlace de AliExpress o busca',
    placeholder: 'Pega un enlace o busca',
    check: 'Comprobar',
    drops: 'Bajadas de precio reales de hoy',
    dropsSub: `Más barato que el precio habitual del producto en los últimos ${PICK_WINDOW_DAYS} días, no frente al precio de lista del vendedor.`,
    sellers: 'Se venden rápido y tienen buena nota',
    sellersSub: 'Lo que los compradores están pidiendo ahora, de vendedores bien valorados.',
    finds: 'Los mejores hallazgos de hoy',
    findsSub: 'Primero las bajadas de precio reales, después lo que más rápido se vende entre vendedores bien valorados. Todo sale de nuestros registros diarios.',
    browse: 'Explorar',
    seeAll: 'Ver todo',
    howTitle: 'Cómo juzgamos una oferta',
    how: `Shopli sigue los precios de AliExpress. Cada día registramos el precio y el número de pedidos de cada producto, y así sabemos si una oferta es real: en la portada, el precio está por debajo de la mediana del producto en los últimos ${PICK_WINDOW_DAYS} días (las páginas de producto y el resumen semanal revisan hasta ${PRICE_WINDOW_DAYS} días) y los compradores lo valoran bien. Un descuento calculado sobre un precio de lista inventado por el vendedor no cuenta. «Vendidos al día últimamente» es el valor central de nuestros últimos ${RECENT_CHANGES} recuentos diarios de pedidos; la página de tendencias usa toda la semana. Ganamos una pequeña comisión si compras, y nunca cambia el veredicto.`,
    whyIlCta: 'Calculadora de coste',
    whyAlt: 'Buscar una alternativa',
    asOf: 'Datos a',
    trust: (date: string) => `Precios registrados cada día, la última vez el ${date}. Podemos ganar una comisión.`,
    line: `Precio en los últimos ${PICK_WINDOW_DAYS} días`,
    empty: 'Aún estamos recogiendo los datos de hoy. Busca arriba o explora una categoría.',
  },
  it: {
    h1: 'Quell’offerta AliExpress conviene davvero?',
    sub: 'Ogni giorno registriamo prezzi e ordini di migliaia di prodotti, così puoi distinguere un vero calo di prezzo da uno inventato.',
    label: 'Incolla un link AliExpress o cerca',
    placeholder: 'Incolla un link o cerca',
    check: 'Verifica',
    drops: 'Veri cali di prezzo di oggi',
    dropsSub: `Più economico del prezzo abituale del prodotto negli ultimi ${PICK_WINDOW_DAYS} giorni, non del prezzo di listino del venditore.`,
    sellers: 'Vanno a ruba e sono ben recensiti',
    sellersSub: 'Quello che gli acquirenti stanno ordinando adesso, da venditori ben valutati.',
    finds: 'Le migliori scoperte di oggi',
    findsSub: 'Prima i veri cali di prezzo, poi ciò che si vende più in fretta tra i venditori ben valutati. Tutto dai nostri rilevamenti quotidiani.',
    browse: 'Sfoglia',
    seeAll: 'Vedi tutto',
    howTitle: 'Come valutiamo un’offerta',
    how: `Shopli segue i prezzi su AliExpress. Ogni giorno registriamo prezzo e numero di ordini di ogni prodotto, ed è così che capiamo se un’offerta è reale: in homepage il prezzo è sotto la mediana del prodotto negli ultimi ${PICK_WINDOW_DAYS} giorni (le pagine prodotto e il riepilogo settimanale controllano fino a ${PRICE_WINDOW_DAYS} giorni) e gli acquirenti lo valutano bene. Uno sconto calcolato su un prezzo di listino inventato dal venditore non conta. «Venduti al giorno di recente» è il valore centrale dei nostri ultimi ${RECENT_CHANGES} conteggi quotidiani degli ordini; la pagina Trend usa l’intera settimana. Se compri riceviamo una piccola commissione, e non cambia mai il giudizio.`,
    whyIlCta: 'Calcolatore dei costi',
    whyAlt: 'Trova un’alternativa',
    asOf: 'Dati al',
    trust: (date: string) => `Prezzi registrati ogni giorno, l’ultima volta il ${date}. Possiamo ricevere una commissione.`,
    line: `Prezzo negli ultimi ${PICK_WINDOW_DAYS} giorni`,
    empty: 'Stiamo ancora raccogliendo i dati di oggi. Cerca qui sopra o sfoglia una categoria.',
  },
  ru: {
    h1: 'Эта скидка на AliExpress настоящая?',
    sub: 'Каждый день мы записываем цены и заказы тысяч товаров, чтобы вы могли отличить настоящее снижение цены от придуманного.',
    label: 'Вставьте ссылку AliExpress или найдите товар',
    placeholder: 'Вставьте ссылку или найдите',
    check: 'Проверить',
    drops: 'Настоящие снижения цен сегодня',
    dropsSub: `Дешевле обычной цены этого товара за последние ${PICK_WINDOW_DAYS} дней, а не «старой цены» продавца.`,
    sellers: 'Быстро раскупают, хорошие оценки',
    sellersSub: 'То, что покупатели заказывают прямо сейчас, у продавцов с высоким рейтингом.',
    finds: 'Лучшие находки дня',
    findsSub: 'Сначала настоящие снижения цен, потом то, что быстрее всего покупают у продавцов с высоким рейтингом. Всё из наших ежедневных записей.',
    browse: 'Категории',
    seeAll: 'Смотреть все',
    howTitle: 'Как мы оцениваем скидку',
    how: `Shopli следит за ценами на AliExpress. Каждый день мы записываем цену и число заказов каждого товара, и поэтому видим, настоящая ли скидка: на главной странице цена ниже медианы этого товара за последние ${PICK_WINDOW_DAYS} дней (страницы товаров и еженедельная сводка учитывают до ${PRICE_WINDOW_DAYS} дней), и покупатели хорошо его оценивают. Скидка от «старой цены», придуманной продавцом, не считается. «В последнее время продаж в день» — среднее по величине из ${RECENT_CHANGES} последних ежедневных подсчётов заказов; на странице трендов берётся вся неделя. Если вы покупаете, мы получаем небольшую комиссию, и она никогда не меняет оценку.`,
    whyIlCta: 'Калькулятор стоимости',
    whyAlt: 'Найти альтернативу',
    asOf: 'Данные на',
    trust: (date: string) => `Цены записываются каждый день, последний раз ${date}. Мы можем получить комиссию.`,
    line: `Цена за последние ${PICK_WINDOW_DAYS} дней`,
    empty: 'Данные за сегодня ещё собираются. Воспользуйтесь поиском выше или выберите категорию.',
  },
};

export const homeCopy = (lang?: string) => (COPY as Record<string, typeof COPY.en>)[lang || 'en'] || COPY.en;

/** Fewer cards than this and the old two rows read better than a one-row feed. */
const FEED_MIN_CARDS = 4;

type FeedBlock = Omit<HomeFeedProps, 'region' | 'lang' | 'rtl' | 'sym'>;

/** The day the prices were last recorded, written the way the page's language writes dates. */
function recordedOn(isoDay: string, lang: string): string {
  const d = new Date(`${isoDay.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDay;
  return d.toLocaleDateString(lang === 'he' ? 'he-IL' : lang, { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export default function HomePage({ region, config, rtl, drops, sellers, chips, moodLinks, guides, asOf, saleReport, openGiftThemes, feed }: HomePageProps & { saleReport?: boolean; openGiftThemes: string[]; feed?: FeedBlock | null }) {
  const t = homeCopy(config.lang);
  const invite = telegramInvite(config);
  const pageUrl = `${SITE_URL}/${region}`;
  const structuredData = [
    breadcrumbJsonLd([{ name: rtl ? 'דף הבית' : 'Home', url: pageUrl }]),
    websiteJsonLd(`${SITE_URL}/${region}/search?q={search_term_string}`, region as RegionCode),
    ...listingProductsJsonLd(
      t.finds,
      pageUrl,
      region,
      config.currency,
      (drops.length >= 3 ? [...drops, ...sellers] : [...drops, ...sellers].slice(0, 8)).map((c) => ({
        id: c.productId,
        title: c.title,
        imageUrl: c.imageUrl,
        price: c.price,
      }))
    ),
  ];
  const sym = config.currencySymbol;
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => (mainRef.current ? trackRails(mainRef.current, region) : undefined), [region]);

  const section = (id: string, title: string, sub: string, cards: HomeCard[], lead = false) =>
    cards.length ? (
      <section aria-labelledby={id} className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-4">
          <h2 id={id} className="text-xl sm:text-2xl font-bold m-0">
            {title}
          </h2>
          <a href={`/${region}/trending`} className="text-sm font-semibold shrink-0" style={{ color: 'var(--shopli-ink)' }}>
            {t.seeAll} {rtl ? '←' : '→'}
          </a>
        </div>
        <p className="text-sm m-0" style={{ color: 'var(--shopli-warm-gray)' }}>
          {sub}
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {cards.slice(0, cards.length < 4 ? cards.length : cards.length - (cards.length % 4)).map((c, i) => (
            <RailCard key={c.productId} c={c} region={region} sym={sym} rtl={rtl} rail={`home_${id}`} lead={lead && i < 2} buy />
          ))}
        </div>
      </section>
    ) : null;

  return (
    <>
      <SeoHead
        region={region}
        path=""
        title={config.meta.title}
        description={config.meta.description}
        jsonLd={structuredData}
        noindex={!!feed && feed.chip !== 'all'}
      >
        <link rel="alternate" type="text/markdown" href={`/${region}.md`} />
      </SeoHead>
      <Header currentRegion={region} dir={config.direction} hideSearch />

      <main
        ref={mainRef}
        dir={config.direction}
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10 flex flex-col gap-10 sm:gap-14"
        style={{ fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}
      >
        <div className="grid gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-center">
        <section className="flex flex-col gap-4 max-w-2xl">
          <h1 className="text-[2rem] sm:text-5xl lg:text-6xl font-bold leading-[1.05] tracking-tight m-0">{t.h1}</h1>
          <p className="hidden sm:block text-lg leading-relaxed m-0" style={{ color: '#4A443C' }}>
            {t.sub}
          </p>
          <SearchBox
            region={region}
            lang={config.lang}
            surface="home"
            className="flex gap-2"
            inputId="home-q"
            placeholder={t.placeholder}
            examples={searchBoxCopy(config.lang).examples}
            label={t.label}
            inputClassName="w-full h-14 px-5 text-base bg-white rounded-full focus:outline-none focus:ring-4 focus:ring-orange-200"
            inputStyle={{ border: '1px solid var(--shopli-line-strong)', boxShadow: 'var(--shopli-shadow)' }}
            button={
              <button type="submit" className="btn-primary h-14 px-5 text-base">
                {t.check}
              </button>
            }
            tool={{
              name: 'search_aliexpress_deals',
              description: 'Search AliExpress products by keyword and open the results ranked by price, rating and orders.',
              param: "Product keywords such as 'wireless earbuds', or an AliExpress product link.",
            }}
          />
          <DealStrip cards={drops.length >= 3 ? drops : [...drops, ...sellers]} region={region} lang={config.lang} sym={sym} rtl={rtl} />
          {asOf && (
            <p className="text-xs leading-relaxed m-0 flex gap-2 items-start" style={{ color: 'var(--shopli-warm-gray)' }}>
              <span aria-hidden className="mt-1 w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--shopli-drop)' }} />
              {t.trust(recordedOn(asOf, config.lang || 'en'))}
            </p>
          )}
          <p className="m-0 flex flex-wrap items-center gap-2">
            <a href={deckPath(region)} className="hero-chip">{deckNavLabel(config.lang)}</a>
            <a href={`/${region}/alternative`} className="hero-chip">{t.whyAlt}</a>
            {region === 'il' && <a href="/landed" className="hero-chip">{t.whyIlCta}</a>}
          </p>
        </section>
        {(drops[0] || sellers[0]) && (() => {
          const pool = [...drops, ...sellers];
          // A real drop with its own price line says what Shopli does better than any video.
          const ex = drops.find((c) => c.series && c.usual) || pool.find((c) => c.videoUrl) || pool[0];
          return (
            <div className="hidden lg:block">
              <VideoHero
                rtl={rtl}
                lang={config.lang}
                item={{
                  href: `/${region}/product/${ex.productId}`,
                  title: rtl ? ex.title : headlineTitle(ex.title),
                  imageUrl: ex.imageUrl,
                  ...(ex.videoUrl ? { videoUrl: ex.videoUrl } : {}),
                  price: `${sym}${ex.price.toFixed(2)}`,
                  badge: ex.badge,
                  badgeTone: ex.tone,
                  caption: ex.why,
                  ...(ex.tone === 'drop' && ex.usual ? { was: `${sym}${ex.usual.toFixed(2)}` } : {}),
                  ...(ex.series ? { series: ex.series, seriesLabel: t.line } : {}),
                }}
              />
            </div>
          );
        })()}
        </div>

        {drops.length === 0 && sellers.length === 0 && (
          <p className="m-0" style={{ color: 'var(--shopli-warm-gray)' }}>
            {t.empty}
          </p>
        )}
        {feed ? (
          <HomeFeed region={region} lang={config.lang} rtl={rtl} sym={sym} {...feed} />
        ) : drops.length >= 3 ? (
          <>
            {section('drops', t.drops, t.dropsSub, drops, true)}
            {section('sellers', t.sellers, t.sellersSub, sellers)}
          </>
        ) : (
          // One or two drops make a lonely row: show them first in a single grid.
          section('finds', t.finds, t.findsSub, [...drops, ...sellers].slice(0, 8), true)
        )}

        {saleReport && <SaleReportPromo region={region} lang={config.lang} rtl={rtl} />}

        <SeasonalGuides guides={guides} region={region} lang={config.lang} />

        {(region === 'il' || invite) && (
          <div className="flex flex-col gap-2 text-sm sm:text-base">
            {region === 'il' && (
              <p className="m-0">
                <a href="/il/aliexpress-deals" className="font-semibold underline" style={{ color: 'var(--shopli-ink)' }}>
                  מבצעים עלי אקספרס השבוע: ירידות מחיר מאומתות והעלות עד הבית בישראל
                </a>
              </p>
            )}
            {invite && (
              <p className="m-0" style={{ color: 'var(--shopli-warm-gray)' }}>
                {invite.home}{' '}
                <a
                  href={invite.url}
                  target="_blank"
                  rel="noopener"
                  data-cta="home_telegram_invite"
                  className="font-semibold underline"
                  style={{ color: 'var(--shopli-ink)' }}
                >
                  {invite.join}
                </a>
              </p>
            )}
          </div>
        )}

        <GiftEditsRow region={region} lang={config.lang} rtl={rtl} openThemes={openGiftThemes} />
        <HomeExploreTiles region={region} lang={config.lang} rtl={rtl} />

        {chips.length > 0 && (
          <section aria-labelledby="browse" className="flex flex-col gap-3">
            <h2 id="browse" className="text-xl sm:text-2xl font-bold m-0">
              {t.browse}
            </h2>
            <div className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <a
                  key={c.slug}
                  href={`/${region}/collection/${c.slug}`}
                  className="px-4 py-2.5 rounded-full text-sm font-semibold"
                  style={{ background: tileBg(c.slug), color: 'var(--shopli-ink)', textDecoration: 'none' }}
                >
                  {c.name}
                </a>
              ))}
              <a
                href={`/${region}/collections`}
                className="px-4 py-2.5 rounded-full text-sm font-semibold"
                style={{
                  border: '1px solid var(--shopli-ink)',
                  background: 'var(--shopli-ink)',
                  color: 'var(--shopli-cream)',
                  textDecoration: 'none',
                }}
              >
                {t.seeAll}
              </a>
            </div>
          </section>
        )}

        <MoodBoardsRow links={moodLinks} region={region} rtl={rtl} lang={config.lang} />

        <PersonalRails region={region} lang={config.lang} rtl={rtl} sym={sym} pool={[...drops, ...sellers]} />

        <section
          className="max-w-3xl"
        >
          <Fold label={t.howTitle} heading><p>{t.how}</p></Fold>
        </section>
      </main>

      <DealAlertsForm source="home" rtl={rtl} />
      <FeaturedOn lang={config.lang} />
    </>
  );
}

export const getServerSideProps: GetServerSideProps = tagged('home', async ({ params, query, res }) => {
  const region = (query?.region as string) || (params?.region as string) || 'eu';
  // Unknown region slugs must 404, not render the EU homepage as a duplicate.
  if (!isValidRegion(region)) return { notFound: true };

  const props = await loadHomeProps(region);
  const feed = await loadFeedBlock(region, query?.feed, props);
  const found = props.drops.length + props.sellers.length > 0 && props.pricesChecked && (!feed || feed.checked);

  cacheIfNotEmpty(res, found, PRICE_PAGE_CACHE);

  return {
    props: {
      ...props,
      saleReport: saleReportPromoVisible(todayUtc(), region),
      openGiftThemes: liveGiftThemes().map((t) => t.slug),
      feed: feed ? feed.block : null,
    },
  };
});

/**
 * The feed's first batch, rendered on the server for the chip in `?feed=`.
 * Null when the pool is too thin to be worth a feed; the home page then keeps
 * its two plain rows. Prices already checked for the rows above are reused.
 */
async function loadFeedBlock(
  region: RegionCode,
  param: string | string[] | undefined,
  home: HomePageProps
): Promise<{ block: FeedBlock; checked: boolean } | null> {
  try {
    const meta = await loadFeedMeta(region);
    const asked = Array.isArray(param) ? param[0] : param;
    const chip = isFeedChip(asked) && meta.chips.some((c) => c.id === asked) ? asked : 'all';
    const known = new Map<string, number>();
    if (home.pricesChecked) for (const c of [...home.drops, ...home.sellers]) known.set(c.productId, c.price);
    const page = await loadFeedPage(region, chip, 0, FEED_FIRST, { known, deadlineMs: 2000 });
    if (page.cards.length < FEED_MIN_CARDS) return null;
    return {
      checked: page.checked,
      block: {
        chip,
        cards: page.cards,
        next: page.next,
        chips: meta.chips,
        underAmount: meta.underAmount,
        numbers: FEED_NUMBERS,
        batch: FEED_BATCH_MIN,
        laterBatch: FEED_BATCH_MAX,
      },
    };
  } catch {
    return null;
  }
}
