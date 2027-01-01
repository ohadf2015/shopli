import { GetServerSideProps } from 'next';
import { useEffect, useState } from 'react';
import Header from '../../components/Header';
import SeoHead from '../../components/SeoHead';
import VideoHero, { type VideoHeroItem } from '../../components/VideoHero';
import WhatsAppShare from '../../components/WhatsAppShare';
import { getRegion, isValidRegion, type RegionCode, type RegionConfig } from '../../lib/regions';
import { SITE_URL } from '../../lib/seo';
import { productImage } from '../../lib/img';
import { outHref } from '../../lib/out-link';
import { cacheIfNotEmpty } from '../../lib/cache';
import type { SearchProduct } from '../../lib/aliexpress';
import { HE_SUGGESTIONS } from '../../lib/alternative';
import { clientAddress, rateLimiter } from '../../lib/rate-limit';
import { tagged } from '../../lib/call-source';

const COPY = {
  en: {
    title: 'Find it cheaper on AliExpress',
    h1: 'Seen it somewhere else? Find it on AliExpress.',
    sub: 'Type what the product is, or paste its link from any online store. We search AliExpress for similar listings from well-rated sellers and leave out the ones that copy the brand name.',
    nameLabel: 'Product name or link',
    namePh: 'e.g. 40oz insulated tumbler with handle',
    priceLabel: 'Price you saw (optional)',
    go: 'Find it',
    popular: 'People look for',
    results: (l: string) => `On AliExpress: like “${l}”`,
    youSaw: (seen: string, from: string, to: string) => `You saw it for ${seen}. The listings below cost ${from} to ${to} on AliExpress. Compare the specs before you decide.`,
    fromLabel: 'from',
    orders: (n: string) => `${n} orders`,
    rated: (r: number) => `${r}% positive · `,
    view: 'Price history',
    buy: 'View on AliExpress',
    share: 'Send this to someone who was about to buy it',
    copy: 'Copy link',
    copied: 'Copied',
    noName: "That link doesn't say what the product is. Type its name instead, for example “hot air styling brush”.",
    brandOnly: 'That is just a brand or model name. Describe what the product does, for example “hot air styling brush”, so we can find unbranded ones.',
    none: 'No well-rated listing on AliExpress matched. Try fewer or more general words.',
    busy: 'Too many searches at once. Wait a few seconds and try again.',
    noTranslation: 'We could not read that name just now. Try one of the searches below, or type the name in English.',
    note: 'Listings that use the original brand name are left out, because those are usually replicas. We compare titles, so check the photos and size before you buy. Shopli earns a small commission if you buy through these links.',
    showcase: 'From our daily price records',
    howTitle: 'How it works',
    how: [
      'Type what the product is, or paste its link from another store.',
      'We search AliExpress for similar listings and drop the ones that use the original brand name, which are usually replicas.',
      'Each result shows price, rating and orders. Open its price history to see whether today’s price is usual for it.',
    ],
  },
  he: {
    title: 'למצוא את זה בזול באליאקספרס',
    h1: 'ראיתם מוצר באתר אחר? מצאו אותו באליאקספרס.',
    sub: 'כתבו מה המוצר או הדביקו את הקישור אליו מכל חנות. אנחנו מחפשים באליאקספרס מוצרים דומים ממוכרים עם דירוג טוב, ומשמיטים את אלה שמעתיקים את שם המותג.',
    nameLabel: 'שם המוצר או קישור',
    namePh: 'למשל: כוס תרמית עם ידית וקש',
    priceLabel: 'המחיר שראיתם (לא חובה)',
    go: 'חיפוש',
    popular: 'מה מחפשים',
    results: (l: string) => `באליאקספרס: דומים ל־"${l}"`,
    youSaw: (seen: string, from: string, to: string) => `ראיתם את זה ב־${seen}. המוצרים כאן עולים באליאקספרס בין ${from} ל־${to}. השוו את המפרט לפני שמחליטים.`,
    fromLabel: 'מ־',
    orders: (n: string) => `${n} הזמנות`,
    rated: (r: number) => `${r}% חיובי · `,
    view: 'היסטוריית מחיר',
    buy: 'לצפייה באליאקספרס',
    share: 'שלחו למי שעמד לקנות את זה',
    copy: 'העתקת קישור',
    copied: 'הועתק',
    noName: 'מהקישור הזה אי אפשר לדעת מה המוצר. כתבו את השם שלו, למשל "מברשת מייבשת".',
    brandOnly: 'זה רק שם של מותג או דגם. תארו מה המוצר עושה, למשל "מברשת מייבשת", כדי שנמצא דומים בלי המותג.',
    none: 'לא מצאנו באליאקספרס מוצר מתאים עם דירוג טוב. נסו מילים כלליות יותר.',
    busy: 'יותר מדי חיפושים בבת אחת. חכו כמה שניות ונסו שוב.',
    noTranslation: 'לא הצלחנו לחפש את השם הזה כרגע. נסו אחד החיפושים למטה, או כתבו את שם המוצר באנגלית.',
    note: 'מוצרים שמשתמשים בשם המותג המקורי לא מופיעים כאן, כי בדרך כלל אלה חיקויים. ההתאמה לפי הכותרת, אז בדקו תמונות ומידות לפני שקונים. שופלי מקבלת עמלה קטנה אם קונים דרך הקישורים.',
    showcase: 'מתוך תיעוד המחירים היומי שלנו',
    howTitle: 'איך זה עובד',
    how: [
      'כתבו מה המוצר או הדביקו את הקישור אליו מחנות אחרת.',
      'אנחנו מחפשים באליאקספרס מוצרים דומים ומשמיטים את אלה שמשתמשים בשם המותג המקורי, שבדרך כלל הם חיקויים.',
      'כל תוצאה מציגה מחיר, דירוג והזמנות. בהיסטוריית המחיר רואים אם המחיר היום הוא הרגיל למוצר הזה.',
    ],
  },
};

const SUGGESTIONS = {
  en: ['40oz insulated tumbler with handle', 'hot air styling brush', 'noise cancelling earbuds', 'mini projector', 'cordless handheld vacuum', 'massage gun', 'belt bag', 'LED face mask'],
  he: Object.keys(HE_SUGGESTIONS),
};

interface Props {
  region: RegionCode;
  config: RegionConfig;
  rtl: boolean;
  q: string;
  seen: number | null;
  label: string;
  products: SearchProduct[];
  error: 'no_name' | 'brand_only' | 'none_found' | 'no_translation' | 'busy' | null;
  showcase: VideoHeroItem | null;
}

function fmt(n: number, sym: string) {
  return `${sym}${n.toFixed(2)}`;
}

function CopyLink({ url, t }: { url: string; t: (typeof COPY)['en'] }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-secondary"
      onClick={() => navigator.clipboard?.writeText(url).then(() => setDone(true)).catch(() => undefined)}
    >
      {done ? t.copied : t.copy}
    </button>
  );
}

export default function AlternativePage({ region, config, rtl, q, seen, label, products, error, showcase }: Props) {
  const t = rtl ? COPY.he : COPY.en;
  const sym = config.currencySymbol;
  const [shareUrl, setShareUrl] = useState('');
  useEffect(() => setShareUrl(window.location.href), []);

  const cheapest = products.length ? Math.min(...products.map((p) => p.price)) : null;
  const dearest = products.length ? Math.max(...products.map((p) => p.price)) : null;
  const top = products.find((p) => p.videoUrl) || products[0];
  const hero: VideoHeroItem | null = top
    ? {
        href: `/${region}/product/${top.id}`,
        title: top.title,
        imageUrl: top.imageUrl,
        videoUrl: top.videoUrl,
        price: fmt(top.price, sym),
        caption: label,
      }
    : showcase;

  const pageUrl = `${SITE_URL}/${region}/alternative${q ? `?q=${encodeURIComponent(q)}${seen ? `&p=${seen}` : ''}` : ''}`;
  const ogImage = top
    ? `${SITE_URL}/api/og/product?${new URLSearchParams({
        title: label,
        price: top.price.toFixed(2),
        currencySymbol: sym,
        image: top.imageUrl,
        lang: rtl ? 'he' : 'en',
        page: 'alternative',
      })}`
    : undefined;

  return (
    <>
      <SeoHead
        region={region}
        path="/alternative"
        title={q ? `${t.results(label)} | Shopli` : `${t.title} | Shopli`}
        description={t.sub}
        image={ogImage}
        noindex={!!q || !['en', 'he'].includes(config.lang)}
      />
      <Header currentRegion={region} dir={config.direction} />
      <main
        dir={config.direction}
        className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-12 flex flex-col gap-10"
        style={{ fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}
      >
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-center">
          <section className="flex flex-col gap-4">
            <h1 className="text-4xl sm:text-5xl font-bold leading-[1.05] m-0">{t.h1}</h1>
            <p className="text-base sm:text-lg leading-relaxed m-0" style={{ color: '#4A443C' }}>
              {t.sub}
            </p>
            <form
              action={`/${region}/alternative`}
              method="get"
              className="flex flex-col gap-3"
              toolname="find_aliexpress_alternative"
              tooldescription="Find similar unbranded AliExpress listings for a product name or a product link from another store."
            >
              <label htmlFor="alt-q" className="text-sm font-semibold">
                {t.nameLabel}
              </label>
              <input
                id="alt-q"
                name="q"
                required
                defaultValue={q}
                placeholder={t.namePh}
                toolparamdescription="Product name, or a link to the product in another online store."
                className="h-14 px-4 text-base bg-white rounded-xl"
                style={{ border: '1px solid var(--shopli-line-strong)' }}
              />
              <div className="flex gap-2 items-end">
                <label className="flex flex-col gap-1 text-sm font-semibold flex-1 min-w-0">
                  {t.priceLabel}
                  <input
                    name="p"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    defaultValue={seen ?? ''}
                    placeholder={sym}
                    toolparamdescription={`Price the person saw elsewhere, in ${config.currency}. Optional.`}
                    className="h-14 px-4 text-base bg-white rounded-xl font-normal"
                    style={{ border: '1px solid var(--shopli-line-strong)' }}
                  />
                </label>
                <button type="submit" className="btn-primary h-14 px-6 text-base shrink-0">
                  {t.go}
                </button>
              </div>
            </form>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold">{t.popular}</span>
              <div className="flex flex-wrap gap-2">
                {(rtl ? SUGGESTIONS.he : SUGGESTIONS.en).map((s) => (
                  <a
                    key={s}
                    href={`/${region}/alternative?q=${encodeURIComponent(s)}`}
                    className="px-3.5 py-2 rounded-full bg-white text-sm font-semibold"
                    style={{ border: '1px solid var(--shopli-line-strong)', color: 'var(--shopli-ink)', textDecoration: 'none' }}
                  >
                    {s}
                  </a>
                ))}
              </div>
            </div>
          </section>
          {hero && <VideoHero item={hero} rtl={rtl} lang={rtl ? 'he' : 'en'} eager />}
        </div>

        {!q && (
          <section aria-labelledby="alt-how" className="flex flex-col gap-3">
            <h2 id="alt-how" className="text-xl sm:text-2xl font-bold m-0">
              {t.howTitle}
            </h2>
            <ol className="m-0 ps-5 flex flex-col gap-2 text-base leading-relaxed" style={{ color: '#4A443C' }}>
              {t.how.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="text-xs m-0" style={{ color: '#5C554C' }}>
              {t.note}
            </p>
          </section>
        )}

        {error && (
          <p className="m-0 rounded-xl p-4 text-base" style={{ background: '#FFF0C2', border: '1px solid var(--shopli-line-strong)' }}>
            {error === 'no_name' ? t.noName : error === 'brand_only' ? t.brandOnly : error === 'no_translation' ? t.noTranslation : error === 'busy' ? t.busy : t.none}
          </p>
        )}

        {products.length > 0 && (
          <section aria-labelledby="alt-results" className="flex flex-col gap-4">
            <h2 id="alt-results" className="text-2xl sm:text-3xl font-bold m-0">
              {t.results(label)}
            </h2>
            {seen != null && cheapest != null && (
              <p className="m-0 text-base sm:text-lg font-semibold rounded-xl p-4" style={{ background: '#B8F2C9', border: '1px solid var(--shopli-line-strong)' }}>
                {t.youSaw(fmt(seen, sym), fmt(cheapest, sym), fmt(dearest!, sym))}
              </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {products.map((p) => (
                <article key={p.id} className="product-card flex flex-col">
                  <a href={`/${region}/product/${p.id}`} className="relative block aspect-square overflow-hidden" style={{ background: '#F6F1EA' }}>
                    {p.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img {...productImage(p.imageUrl, 320, '(max-width: 640px) 45vw, 260px')} alt={p.title} className="w-full h-full object-cover" loading="lazy" />
                    )}
                    {p.videoUrl && (
                      <span className="absolute bottom-2 end-2 text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(20,20,20,.75)', color: '#fff' }}>
                        ▶
                      </span>
                    )}
                  </a>
                  <div className="p-3 flex flex-col gap-1.5 flex-1">
                    <a href={`/${region}/product/${p.id}`} className="text-sm leading-snug line-clamp-2" style={{ color: 'var(--shopli-ink)', textDecoration: 'none' }}>
                      {p.title}
                    </a>
                    <span className="font-extrabold text-lg tabular-nums" dir="ltr" style={{ textAlign: rtl ? 'right' : 'left' }}>
                      {fmt(p.price, sym)}
                    </span>
                    <span className="text-xs" style={{ color: '#5C554C' }}>
                      {p.rating > 0 ? t.rated(p.rating) : ''}
                      {t.orders(p.volume.toLocaleString(rtl ? 'he-IL' : 'en-US'))}
                    </span>
                    <div className="mt-auto pt-1 flex flex-col gap-1.5">
                      {p.affiliateLink && (
                        <a href={outHref(p.affiliateLink)} rel="sponsored nofollow noopener" target="_blank" className="btn-primary text-sm text-center">
                          {t.buy}
                        </a>
                      )}
                      <a href={`/${region}/product/${p.id}`} className="text-xs font-semibold text-center" style={{ color: 'var(--shopli-ink)' }}>
                        {t.view}
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-xl p-4" style={{ border: '2px dashed var(--shopli-ink)' }}>
              <span className="font-semibold">{t.share}</span>
              <WhatsAppShare
                title={t.results(label)}
                url={shareUrl || pageUrl}
                description={cheapest != null ? (seen ? t.youSaw(fmt(seen, sym), fmt(cheapest, sym), fmt(dearest!, sym)) : `${t.fromLabel} ${fmt(cheapest, sym)}`) : undefined}
                locale={rtl ? 'he' : 'en'}
                size="md"
              />
              <CopyLink url={shareUrl || pageUrl} t={t} />
            </div>
            <p className="text-xs m-0" style={{ color: '#5C554C' }}>
              {t.note}
            </p>
          </section>
        )}
      </main>
    </>
  );
}

// One uncached answer is up to three searches and a price check per card.
const allow = rateLimiter(12, 0.5);

export const getServerSideProps: GetServerSideProps<Props> = tagged('alternative', async ({ params, query, req, res }) => {
  const region = String(params?.region || '');
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 500) : '';
  const seenRaw = Number(typeof query.p === 'string' ? query.p : NaN);
  const seen = Number.isFinite(seenRaw) && seenRaw > 0 && seenRaw < 1e6 ? Math.round(seenRaw * 100) / 100 : null;

  let products: SearchProduct[] = [];
  let label = q;
  let error: Props['error'] = null;
  let showcase: VideoHeroItem | null = null;

  if (q && !allow(clientAddress(req))) {
    error = 'busy';
    res.statusCode = 429;
    res.setHeader('Retry-After', '5');
  } else if (q) {
    const { findAlternatives } = await import('../../lib/alternative-live');
    const oidc = req.headers['x-vercel-oidc-token'];
    const r = await findAlternatives(q, region, 8, typeof oidc === 'string' ? oidc : undefined);
    if ('error' in r) {
      error = r.error;
      label = r.label || q;
    } else {
      products = r.products;
      label = r.label;
    }
  } else {
    const { getPicks } = await import('../../lib/picks');
    const picks = await getPicks(region, { limit: 24 }).catch(() => []);
    const p = picks.find((x) => x.videoUrl) || picks[0];
    if (p) {
      showcase = {
        href: `/${region}/product/${p.productId}`,
        title: p.title,
        imageUrl: p.imageUrl,
        ...(p.videoUrl ? { videoUrl: p.videoUrl } : {}),
        price: fmt(p.price, config.currencySymbol),
        badge: p.reason === 'price_drop' && p.dropPct > 0 ? (rtl ? `${p.dropPct}% מתחת לרגיל` : `${p.dropPct}% under its usual price`) : undefined,
        badgeTone: p.reason === 'price_drop' ? 'drop' : 'hot',
        caption: rtl ? COPY.he.showcase : COPY.en.showcase,
      };
      if (!showcase.badge) delete showcase.badge;
    }
  }

  cacheIfNotEmpty(res, !q || products.length > 0, 'public, s-maxage=900, stale-while-revalidate=21600');
  return { props: { region: region as RegionCode, config, rtl, q, seen, label, products, error, showcase } };
});
