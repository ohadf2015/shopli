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
import GiftEditsRow from '../../components/GiftEditsRow';
import HomeFeed, { type HomeFeedProps } from '../../components/HomeFeed';
import DealStrip from '../../components/DealStrip';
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
};

/** Fewer cards than this and the old two rows read better than a one-row feed. */
const FEED_MIN_CARDS = 4;

type FeedBlock = Omit<HomeFeedProps, 'region' | 'lang' | 'rtl' | 'sym'>;

export default function HomePage({ region, config, rtl, drops, sellers, chips, moodLinks, guides, asOf, saleReport, feed }: HomePageProps & { saleReport?: boolean; feed?: FeedBlock | null }) {
  const t = rtl ? COPY.he : COPY.en;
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
          <h1 className="text-4xl sm:text-6xl font-bold leading-[1.03] m-0">{t.h1}</h1>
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
                className="flex-1 min-w-0 h-14 px-4 text-base bg-white rounded-xl focus:outline-none focus:ring-4 focus:ring-orange-200"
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
              {t.trust(asOf)}
            </p>
          )}
          <ul className="why-list m-0 p-0 list-none grid gap-2 sm:grid-cols-3 mt-2">
            {[...t.why, ...(region === 'il' ? [t.whyIl] : [])].slice(0, region === 'il' ? 4 : 3).map((line) => {
              const [head, ...rest] = line.split(': ');
              return (
                <li key={line} className="why-point rounded-xl bg-white p-3 text-sm leading-snug" style={{ border: '1px solid var(--shopli-line-strong)' }}>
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
                  title: ex.title,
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

        <SeasonalGuides guides={guides} region={region} rtl={rtl} />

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
                  className="px-4 py-2.5 rounded-full bg-white text-sm font-semibold"
                  style={{ border: '1px solid var(--shopli-line-strong)', color: 'var(--shopli-ink)', textDecoration: 'none' }}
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

        <MoodBoardsRow links={moodLinks} region={region} rtl={rtl} />

        <PersonalRails region={region} lang={config.lang} rtl={rtl} sym={sym} pool={[...drops, ...sellers]} />

        <section
          className="rounded-2xl p-5 sm:p-6 flex flex-col gap-2"
          style={{ background: 'var(--shopli-ink)', color: 'var(--shopli-cream)' }}
        >
          <h2 className="text-lg sm:text-xl font-bold m-0">{t.howTitle}</h2>
          <p className="text-sm sm:text-base leading-relaxed m-0">{t.how}</p>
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
