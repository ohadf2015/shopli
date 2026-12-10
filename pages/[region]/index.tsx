import { GetServerSideProps } from 'next';
import Header from '../../components/Header';
import SeoHead from '../../components/SeoHead';
import DealAlertsForm from '../../components/DealAlertsForm';
import MoodBoardsRow from '../../components/MoodBoardsRow';
import SeasonalGuides from '../../components/SeasonalGuides';
import VideoHero from '../../components/VideoHero';
import SaleReportPromo from '../../components/SaleReportPromo';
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
import { tileBg } from '../../lib/tile';
import GiftEditsRow from '../../components/GiftEditsRow';
import HomeFeed, { type HomeFeedProps } from '../../components/HomeFeed';
import DealStrip from '../../components/DealStrip';
import { headlineTitle } from '../../lib/titles';
import { FEED_BATCH_MAX, FEED_BATCH_MIN, FEED_FIRST, FEED_NUMBERS, isFeedChip } from '../../lib/feed';
import { loadFeedMeta, loadFeedPage } from '../../lib/feed-load';
import { saleReportPromoVisible } from '../../lib/sale-report';
import { todayUtc } from '../../lib/weekly';
import { deckNavLabel, deckPath } from '../../lib/deck-nav';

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
    dropsSub: `Cheaper than the product's own usual price over the last ${PICK_WINDOW_DAYS} days, not a list price the seller made up.`,
    sellers: 'Selling fast, rated well',
    sellersSub: 'What buyers are actually ordering right now, from well-rated sellers.',
    finds: "Today's best finds",
    findsSub: "Real price drops first, then what's selling fastest from well-rated sellers. All from our own daily records.",
    browse: 'Browse',
    seeAll: 'See all',
    howTitle: 'How we judge a deal',
    how: `Shopli tracks prices on AliExpress. Every day we record each product’s price and order count, which is how we can tell whether a deal is real: the price sits under the product’s own usual (median) price over the last ${PICK_WINDOW_DAYS} days, and buyers rate it well. A discount worked out from a list price the seller made up doesn’t count. We earn a small commission if you buy, and it never changes the verdict.`,
    why: [
      `Price history: every price is compared with that product’s own last ${PICK_WINDOW_DAYS} days.`,
      'Deal verdict: a drop only counts when it is under the usual price, not a made-up list price.',
      'Cheaper alternatives: paste a link from another store and we search AliExpress for similar listings.',
    ],
    whyIl: 'Import tax: see what an order costs once it reaches Israel.',
    whyIlCta: 'Cost calculator',
    whyAlt: 'Find an alternative',
    asOf: 'Data as of',
    trust: (date: string) => `Prices recorded every day, last on ${date}. We may earn a commission when you buy, and it never changes which deals we show.`,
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
    dropsSub: `זול יותר מהמחיר הרגיל של אותו מוצר ב-${PICK_WINDOW_DAYS} הימים האחרונים, לא ממחיר מחירון שהמוכר המציא.`,
    sellers: 'נמכרים מהר, עם דירוג טוב',
    sellersSub: 'מה שקונים מזמינים עכשיו, ממוכרים עם דירוג גבוה.',
    finds: 'המציאות של היום',
    findsSub: 'קודם ירידות מחיר אמיתיות, אחר כך מה שנמכר הכי מהר ממוכרים עם דירוג גבוה. הכול מהתיעוד היומי שלנו.',
    browse: 'קטגוריות',
    seeAll: 'לכל המוצרים',
    howTitle: 'איך אנחנו שופטים דיל',
    how: `ב-Shopli אנחנו עוקבים אחרי מחירים באלי אקספרס. כל יום אנחנו מתעדים את המחיר ומספר ההזמנות של כל מוצר, וכך אפשר לדעת אם דיל הוא אמיתי: המחיר נמוך מהמחיר הרגיל של המוצר עצמו ב-${PICK_WINDOW_DAYS} הימים האחרונים, והקונים מדרגים אותו גבוה. הנחה שמחושבת מול מחיר מחירון שהמוכר המציא לא נחשבת. אנחנו מרוויחים עמלה קטנה אם קונים, והיא אף פעם לא משנה את ההמלצה.`,
    why: [
      `היסטוריית מחיר: כל מחיר מושווה ל-${PICK_WINDOW_DAYS} הימים האחרונים של אותו מוצר.`,
      'הערכת דיל: ירידת מחיר נחשבת רק כשהמחיר מתחת לרגיל, לא ממחיר מחירון שהמוכר המציא.',
      'חלופות זולות יותר: הדביקו קישור מחנות אחרת ואנחנו מחפשים באליאקספרס מוצרים דומים.',
    ],
    whyIl: 'מס יבוא: בדקו כמה הזמנה עולה כשהיא מגיעה לישראל.',
    whyIlCta: 'מחשבון עלות',
    whyAlt: 'מצאו חלופה',
    asOf: 'נתונים נכון ל־',
    trust: (date: string) => `המחירים מתועדים כל יום, לאחרונה ב-${date}. ייתכן שנקבל עמלה כשקונים, והיא אף פעם לא משנה אילו דילים אנחנו מציגים.`,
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
    dropsSub: `Moins cher que le prix habituel du produit sur les ${PICK_WINDOW_DAYS} derniers jours, pas qu’un prix barré inventé par le vendeur.`,
    sellers: 'Ça part vite, et c’est bien noté',
    sellersSub: 'Ce que les acheteurs commandent en ce moment, chez des vendeurs bien notés.',
    finds: 'Les meilleures trouvailles du jour',
    findsSub: 'D’abord les vraies baisses de prix, puis ce qui se vend le plus vite chez des vendeurs bien notés. Tout vient de nos relevés quotidiens.',
    browse: 'Parcourir',
    seeAll: 'Tout voir',
    howTitle: 'Comment nous jugeons une offre',
    how: `Shopli suit les prix sur AliExpress. Chaque jour, nous relevons le prix et le nombre de commandes de chaque produit. C’est ce qui permet de savoir si une offre est réelle : le prix est sous le prix habituel (médian) du produit sur les ${PICK_WINDOW_DAYS} derniers jours, et les acheteurs le notent bien. Une remise calculée sur un prix barré inventé par le vendeur ne compte pas. Nous touchons une petite commission si vous achetez, et elle ne change jamais le verdict.`,
    why: [
      `Historique des prix : chaque prix est comparé aux ${PICK_WINDOW_DAYS} derniers jours du même produit.`,
      'Verdict : une baisse ne compte que sous le prix habituel, jamais sous un prix barré inventé.',
      'Alternatives moins chères : collez un lien d’une autre boutique et nous cherchons des annonces proches sur AliExpress.',
    ],
    whyIl: 'Taxes d’importation : voyez ce que coûte une commande une fois arrivée en Israël.',
    whyIlCta: 'Calculateur de coût',
    whyAlt: 'Trouver une alternative',
    asOf: 'Données au',
    trust: (date: string) => `Prix relevés chaque jour, dernier relevé le ${date}. Nous pouvons toucher une commission si vous achetez, et elle ne change jamais les offres affichées.`,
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
    dropsSub: `Günstiger als der übliche Preis des Produkts in den letzten ${PICK_WINDOW_DAYS} Tagen, nicht nur unter einem erfundenen Listenpreis des Verkäufers.`,
    sellers: 'Gefragt und gut bewertet',
    sellersSub: 'Was Käufer gerade bestellen, bei gut bewerteten Verkäufern.',
    finds: 'Die besten Funde des Tages',
    findsSub: 'Zuerst echte Preissenkungen, dann was sich bei gut bewerteten Verkäufern am schnellsten verkauft. Alles aus unseren täglichen Aufzeichnungen.',
    browse: 'Stöbern',
    seeAll: 'Alle ansehen',
    howTitle: 'So bewerten wir ein Angebot',
    how: `Shopli verfolgt Preise auf AliExpress. Jeden Tag erfassen wir Preis und Bestellzahl jedes Produkts. Daran erkennen wir, ob ein Angebot echt ist: Der Preis liegt unter dem üblichen Preis (Median) des Produkts in den letzten ${PICK_WINDOW_DAYS} Tagen, und Käufer bewerten es gut. Ein Rabatt auf einen erfundenen Listenpreis zählt nicht. Wenn Sie kaufen, erhalten wir eine kleine Provision. Sie ändert nie das Urteil.`,
    why: [
      `Preisverlauf: Jeder Preis wird mit den letzten ${PICK_WINDOW_DAYS} Tagen desselben Produkts verglichen.`,
      'Urteil: Eine Preissenkung zählt nur unter dem üblichen Preis, nicht unter einem erfundenen Listenpreis.',
      'Günstigere Alternativen: Fügen Sie einen Link aus einem anderen Shop ein, und wir suchen ähnliche Angebote auf AliExpress.',
    ],
    whyIl: 'Einfuhrsteuer: Sehen Sie, was eine Bestellung bis Israel kostet.',
    whyIlCta: 'Kostenrechner',
    whyAlt: 'Alternative finden',
    asOf: 'Daten vom',
    trust: (date: string) => `Preise werden täglich erfasst, zuletzt am ${date}. Wenn Sie kaufen, erhalten wir unter Umständen eine Provision. Sie ändert nie, welche Angebote wir zeigen.`,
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
    dropsSub: `Más barato que el precio habitual del producto en los últimos ${PICK_WINDOW_DAYS} días, no frente a un precio de lista que inventó el vendedor.`,
    sellers: 'Se venden rápido y tienen buena nota',
    sellersSub: 'Lo que los compradores están pidiendo ahora, de vendedores bien valorados.',
    finds: 'Los mejores hallazgos de hoy',
    findsSub: 'Primero las bajadas de precio reales, después lo que más rápido se vende entre vendedores bien valorados. Todo sale de nuestros registros diarios.',
    browse: 'Explorar',
    seeAll: 'Ver todo',
    howTitle: 'Cómo juzgamos una oferta',
    how: `Shopli sigue los precios de AliExpress. Cada día registramos el precio y el número de pedidos de cada producto, y así sabemos si una oferta es real: el precio está por debajo del precio habitual (la mediana) del producto en los últimos ${PICK_WINDOW_DAYS} días y los compradores lo valoran bien. Un descuento calculado sobre un precio de lista inventado por el vendedor no cuenta. Ganamos una pequeña comisión si compras, y nunca cambia el veredicto.`,
    why: [
      `Historial de precios: cada precio se compara con los últimos ${PICK_WINDOW_DAYS} días del mismo producto.`,
      'Veredicto: una bajada solo cuenta si queda por debajo del precio habitual, no de un precio de lista inventado.',
      'Alternativas más baratas: pega un enlace de otra tienda y buscamos anuncios parecidos en AliExpress.',
    ],
    whyIl: 'Impuestos de importación: mira cuánto cuesta un pedido al llegar a Israel.',
    whyIlCta: 'Calculadora de coste',
    whyAlt: 'Buscar una alternativa',
    asOf: 'Datos a',
    trust: (date: string) => `Precios registrados cada día, la última vez el ${date}. Podemos ganar una comisión si compras, y nunca cambia qué ofertas mostramos.`,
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
    dropsSub: `Più economico del prezzo abituale del prodotto negli ultimi ${PICK_WINDOW_DAYS} giorni, non di un prezzo di listino inventato dal venditore.`,
    sellers: 'Vanno a ruba e sono ben recensiti',
    sellersSub: 'Quello che gli acquirenti stanno ordinando adesso, da venditori ben valutati.',
    finds: 'Le migliori scoperte di oggi',
    findsSub: 'Prima i veri cali di prezzo, poi ciò che si vende più in fretta tra i venditori ben valutati. Tutto dai nostri rilevamenti quotidiani.',
    browse: 'Sfoglia',
    seeAll: 'Vedi tutto',
    howTitle: 'Come valutiamo un’offerta',
    how: `Shopli segue i prezzi su AliExpress. Ogni giorno registriamo prezzo e numero di ordini di ogni prodotto, ed è così che capiamo se un’offerta è reale: il prezzo è sotto il prezzo abituale (mediano) del prodotto negli ultimi ${PICK_WINDOW_DAYS} giorni e gli acquirenti lo valutano bene. Uno sconto calcolato su un prezzo di listino inventato dal venditore non conta. Se compri riceviamo una piccola commissione, e non cambia mai il giudizio.`,
    why: [
      `Storico prezzi: ogni prezzo è confrontato con gli ultimi ${PICK_WINDOW_DAYS} giorni dello stesso prodotto.`,
      'Giudizio: un calo conta solo se è sotto il prezzo abituale, non sotto un prezzo di listino inventato.',
      'Alternative più economiche: incolla un link di un altro negozio e cerchiamo annunci simili su AliExpress.',
    ],
    whyIl: 'Tasse di importazione: scopri quanto costa un ordine una volta arrivato in Israele.',
    whyIlCta: 'Calcolatore dei costi',
    whyAlt: 'Trova un’alternativa',
    asOf: 'Dati al',
    trust: (date: string) => `Prezzi registrati ogni giorno, l’ultima volta il ${date}. Possiamo ricevere una commissione se compri, e non cambia mai le offerte che mostriamo.`,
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
    dropsSub: `Дешевле обычной цены этого товара за последние ${PICK_WINDOW_DAYS} дней, а не «старой цены», которую придумал продавец.`,
    sellers: 'Быстро раскупают, хорошие оценки',
    sellersSub: 'То, что покупатели заказывают прямо сейчас, у продавцов с высоким рейтингом.',
    finds: 'Лучшие находки дня',
    findsSub: 'Сначала настоящие снижения цен, потом то, что быстрее всего покупают у продавцов с высоким рейтингом. Всё из наших ежедневных записей.',
    browse: 'Категории',
    seeAll: 'Смотреть все',
    howTitle: 'Как мы оцениваем скидку',
    how: `Shopli следит за ценами на AliExpress. Каждый день мы записываем цену и число заказов каждого товара, и поэтому видим, настоящая ли скидка: цена ниже обычной (медианной) цены этого товара за последние ${PICK_WINDOW_DAYS} дней, и покупатели хорошо его оценивают. Скидка от «старой цены», придуманной продавцом, не считается. Если вы покупаете, мы получаем небольшую комиссию, и она никогда не меняет оценку.`,
    why: [
      `История цен: каждая цена сравнивается с последними ${PICK_WINDOW_DAYS} днями того же товара.`,
      'Оценка: снижение засчитывается, только если цена ниже обычной, а не ниже придуманной «старой цены».',
      'Дешёвые альтернативы: вставьте ссылку из другого магазина, и мы найдём похожие товары на AliExpress.',
    ],
    whyIl: 'Ввозной налог: узнайте, сколько стоит заказ с доставкой в Израиль.',
    whyIlCta: 'Калькулятор стоимости',
    whyAlt: 'Найти альтернативу',
    asOf: 'Данные на',
    trust: (date: string) => `Цены записываются каждый день, последний раз ${date}. Мы можем получить комиссию, если вы купите, и она никогда не влияет на то, какие предложения мы показываем.`,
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

export default function HomePage({ region, config, rtl, drops, sellers, chips, moodLinks, guides, asOf, saleReport, feed }: HomePageProps & { saleReport?: boolean; feed?: FeedBlock | null }) {
  const t = homeCopy(config.lang);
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
          <h1 className="text-4xl sm:text-6xl font-bold leading-[1.02] tracking-tight m-0">{t.h1}</h1>
          <p className="text-base sm:text-lg leading-relaxed m-0" style={{ color: '#4A443C' }}>
            {t.sub}
          </p>
          <form
            action={`/${region}/search`}
            method="get"
            role="search"
            className="flex flex-col gap-2"
            toolname="search_aliexpress_deals"
            tooldescription="Search AliExpress products by keyword and open the results ranked by price, rating and orders."
          >
            <label htmlFor="home-q" className="text-sm font-semibold">
              {t.label}
            </label>
            <div className="flex gap-2">
              <input
                id="home-q"
                name="q"
                toolparamdescription="Product keywords such as 'wireless earbuds', or an AliExpress product link."
                placeholder={t.placeholder}
                className="flex-1 min-w-0 h-14 px-5 text-base bg-white rounded-full focus:outline-none focus:ring-4 focus:ring-orange-200"
                style={{ border: '1px solid var(--shopli-line-strong)', boxShadow: 'var(--shopli-shadow)' }}
              />
              <button type="submit" className="btn-primary h-14 px-5 text-base">
                {t.check}
              </button>
            </div>
          </form>
          <DealStrip cards={drops.length >= 3 ? drops : [...drops, ...sellers]} region={region} lang={config.lang} sym={sym} rtl={rtl} />
          {asOf && (
            <p className="text-sm leading-relaxed m-0 flex gap-2 items-start" style={{ color: 'var(--shopli-warm-gray)' }}>
              <span aria-hidden className="mt-1.5 w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--shopli-drop)' }} />
              {t.trust(recordedOn(asOf, config.lang || 'en'))}
            </p>
          )}
          <ul className="why-list m-0 p-0 list-none grid gap-2 sm:grid-cols-3 mt-2">
            {[...t.why, ...(region === 'il' ? [t.whyIl] : [])].slice(0, region === 'il' ? 4 : 3).map((line) => {
              const [head, ...rest] = line.split(': ');
              return (
                <li key={line} className="why-point text-sm leading-snug ps-3" style={{ borderInlineStart: '3px solid var(--shopli-ink)' }}>
                  <strong className="block mb-0.5">{head}</strong>
                  <span style={{ color: '#4A443C' }}>{rest.join(': ')}</span>
                </li>
              );
            })}
          </ul>
          <p className="m-0 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
            <a href={deckPath(region)} className="btn-secondary text-sm">{deckNavLabel(config.lang)}</a>
            <a href={`/${region}/alternative`} style={{ color: 'var(--shopli-ink)' }}>{t.whyAlt}</a>
            {region === 'il' && <a href="/landed" style={{ color: 'var(--shopli-ink)' }}>{t.whyIlCta}</a>}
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

        {region === 'il' && (
          <p className="m-0 text-sm sm:text-base">
            <a href="/il/aliexpress-deals" className="font-semibold underline" style={{ color: 'var(--shopli-ink)' }}>
              מבצעים עלי אקספרס השבוע: ירידות מחיר מאומתות והעלות עד הבית בישראל
            </a>
          </p>
        )}

        <GiftEditsRow region={region} lang={config.lang} rtl={rtl} />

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
          className="flex flex-col gap-2 pt-6 max-w-3xl"
          style={{ borderTop: '1px solid var(--shopli-line-strong)' }}
        >
          <h2 className="text-lg sm:text-xl font-bold m-0">{t.howTitle}</h2>
          <p className="text-sm sm:text-base leading-relaxed m-0" style={{ color: 'var(--shopli-warm-gray)' }}>{t.how}</p>
        </section>
      </main>

      <DealAlertsForm source="home" rtl={rtl} />
      <FeaturedOn lang={config.lang} />
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async ({ params, query, res }) => {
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
      saleReport: saleReportPromoVisible(todayUtc()),
      feed: feed ? feed.block : null,
    },
  };
};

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
