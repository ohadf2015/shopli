import type { GetServerSideProps } from 'next';
import Link from 'next/link';
import Header from '../../components/Header';
import SeoHead from '../../components/SeoHead';
import PageCouponsRow from '../../components/PageCouponsRow';
import { liveCoupons } from '../../lib/coupons';
import { couponNote, type CheckedCoupon } from '../../lib/coupon-view';
import { getRegion } from '../../lib/regions';
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, SITE_URL } from '../../lib/seo';
import { fmtInt, fmtMoney, formatDay, DROP_MIN_PCT } from '../../lib/weekly';
import {
  buyHref,
  ilDealsDescription,
  ilDealsFaq,
  ilDealsSummary,
  ilDealsTitle,
  landedTextHe,
  weekRangeHe,
  IL_DEALS_MD_PATH,
  IL_DEALS_PATH,
  IL_WEEKLY_PATH,
  type IlDealsPage,
} from '../../lib/il-weekly-deals';
import { loadIlDealsPage } from '../../lib/weekly-store';

interface Props {
  page: IlDealsPage | null;
  tgChannel: string | null;
  coupons: CheckedCoupon[];
}

export default function IlWeeklyDealsPage({ page, tgChannel, coupons }: Props) {
  const pageUrl = `${SITE_URL}${IL_DEALS_PATH}`;
  const title = page ? ilDealsTitle(page, coupons.length > 0) : 'מבצעים עלי אקספרס השבוע | שופלי';
  const description = page
    ? ilDealsDescription(page)
    : 'מבצעים ודילים עלי אקספרס השבוע: ירידות מחיר מאומתות מול המחיר הרגיל של כל מוצר, והעלות המשוערת עד הבית בישראל.';
  const summary = page ? ilDealsSummary(page) : [];
  const faq = ilDealsFaq();
  const hasContent = !!page && page.drops.length + page.risers.length > 0;

  const jsonLd: Record<string, unknown>[] = [
    breadcrumbJsonLd([
      { name: 'דף הבית', url: `${SITE_URL}/il` },
      { name: 'מבצעים עלי אקספרס השבוע', url: pageUrl },
    ]),
  ];
  if (page && page.drops.length) {
    jsonLd.push(
      itemListJsonLd(
        `ירידות מחיר מאומתות באליאקספרס, ${weekRangeHe(page)}`,
        pageUrl,
        page.drops.map((d) => ({ name: d.title, url: `${SITE_URL}/il/product/${d.id}`, image: d.imageUrl }))
      )
    );
  }
  if (page && page.risers.length) {
    jsonLd.push(
      itemListJsonLd(
        `מוצרים שההזמנות שלהם עולות באליאקספרס, ${weekRangeHe(page)}`,
        pageUrl,
        page.risers.map((r) => ({ name: r.title, url: `${SITE_URL}/il/product/${r.id}`, image: r.imageUrl }))
      )
    );
  }
  const faqLd = faqJsonLd(faq.map((f) => ({ question: f.q, answer: f.a })));
  if (faqLd) jsonLd.push(faqLd);

  const productLink = (id: string) => `/il/product/${encodeURIComponent(id)}`;

  const buyButton = (id: string) => {
    const href = buyHref(id);
    return href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        data-cta="il_weekly_deals_buy"
        className="inline-flex items-center justify-center text-sm font-bold px-3 py-2 rounded-lg whitespace-nowrap"
        style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
      >
        לקנייה באליאקספרס
      </a>
    ) : null;
  };

  return (
    <>
      <SeoHead region="il" path="/aliexpress-deals" title={title} description={coupons.length ? `${description} ${couponNote(coupons.length)}` : description} hreflang={false} noindex={!hasContent} jsonLd={jsonLd}>
        <link rel="alternate" type="text/markdown" href={IL_DEALS_MD_PATH} />
      </SeoHead>
      <Header currentRegion="il" dir="rtl" />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16" dir="rtl" style={{ fontFamily: 'var(--font-assistant), system-ui, sans-serif' }}>
        <header className="mb-6">
          <h1 className="text-3xl md:text-4xl font-extrabold mb-3" style={{ color: 'var(--shopli-navy)' }}>
            מבצעים עלי אקספרס השבוע{coupons.length > 0 ? ' וקופונים' : ''}
          </h1>
          {page && (
            <p className="text-base font-semibold" style={{ color: 'var(--shopli-navy)' }}>
              השבוע: <time dateTime={page.weekFrom}>{formatDay(page.weekFrom, 'he')}</time> עד{' '}
              <time dateTime={page.asOf}>{formatDay(page.asOf, 'he')}</time>
            </p>
          )}
        </header>

        {summary.length > 0 ? (
          <section aria-labelledby="summary" className="rounded-2xl border border-[#141414] bg-orange-50/60 p-5 sm:p-6 mb-10">
            <h2 id="summary" className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
              בקצרה
            </h2>
            <ul className="space-y-2 text-[15px] leading-relaxed" style={{ color: 'var(--shopli-navy)' }}>
              {summary.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="rounded-2xl border border-[#141414] bg-white p-6 mb-10" style={{ color: 'var(--shopli-warm-gray)' }}>
            אין לנו עדיין מספיק נתונים לשבוע הזה.{' '}
            <Link href={IL_WEEKLY_PATH} className="text-orange-700 font-semibold hover:underline">
              לשופלי השבועי
            </Link>
          </p>
        )}

        {coupons.length > 0 && <PageCouponsRow topic="לאלי אקספרס" coupons={coupons} placement="deals" />}

        {page && (
          <section aria-labelledby="drops" className="mb-12">
            <h2 id="drops" className="text-2xl font-bold mb-1" style={{ color: 'var(--shopli-navy)' }}>
              ירידות מחיר מאומתות
            </h2>
            <p className="text-sm mb-5" style={{ color: 'var(--shopli-warm-gray)' }}>
              מוצרים שמחירם השבוע נמוך ב-{DROP_MIN_PCT}% ומעלה מהמחיר הרגיל שלהם עצמם, לפי המחירים שרשמנו כל יום.
            </p>
            {page.drops.length === 0 ? (
              <p className="text-sm rounded-xl border border-dashed border-gray-300 p-4" style={{ color: 'var(--shopli-warm-gray)' }}>
                השבוע אף מוצר לא עבר את הרף. זה קורה: רוב ההנחות שמוצגות ליד המוצרים הן מול המחיר הרגיל.
              </p>
            ) : (
              <ol className="grid gap-3">
                {page.drops.map((d) => (
                  <li key={d.id} className="flex flex-col sm:flex-row gap-3 sm:items-center bg-white rounded-xl border border-[#141414] p-3">
                    <Link href={productLink(d.id)} className="flex gap-3 items-center flex-1 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={d.imageUrl} alt="" width={72} height={72} loading="lazy" className="w-[72px] h-[72px] object-cover rounded-lg flex-none" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold line-clamp-2" style={{ color: 'var(--shopli-navy)' }}>
                          {d.title}
                        </p>
                        <p className="text-sm mt-1">
                          <b className="text-emerald-700">{fmtMoney(d.price, d.currency, 'he')}</b>{' '}
                          <span style={{ color: 'var(--shopli-warm-gray)' }}>במקום {fmtMoney(d.usual, d.currency, 'he')} בדרך כלל</span>{' '}
                          <span className="font-semibold text-emerald-700">{`זול ב-${d.dropPct}% מהרגיל`}</span>
                        </p>
                        {d.landed && (
                          <p className="text-xs mt-0.5" style={{ color: 'var(--shopli-warm-gray)' }}>
                            {landedTextHe(d.landed)}
                          </p>
                        )}
                      </div>
                    </Link>
                    {buyButton(d.id)}
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        {page && page.risers.length > 0 && (
          <section aria-labelledby="risers" className="mb-12">
            <h2 id="risers" className="text-2xl font-bold mb-1" style={{ color: 'var(--shopli-navy)' }}>
              מוצרים שההזמנות שלהם עולות
            </h2>
            <p className="text-sm mb-5" style={{ color: 'var(--shopli-warm-gray)' }}>
              הזמנות ביום השבוע מול השבוע שלפני, לפי מונה ההזמנות של אליאקספרס. עלייה בהזמנות לא אומרת שהמחיר ירד.
            </p>
            <ol className="grid gap-3">
              {page.risers.map((r) => (
                <li key={r.id} className="flex flex-col sm:flex-row gap-3 sm:items-center bg-white rounded-xl border border-[#141414] p-3">
                  <Link href={productLink(r.id)} className="flex gap-3 items-center flex-1 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.imageUrl} alt="" width={72} height={72} loading="lazy" className="w-[72px] h-[72px] object-cover rounded-lg flex-none" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold line-clamp-2" style={{ color: 'var(--shopli-navy)' }}>
                        {r.title}
                      </p>
                      <p className="text-sm mt-1">
                        <b style={{ color: 'var(--shopli-navy)' }}>{fmtMoney(r.price, r.currency, 'he')}</b>{' '}
                        <span className="font-semibold text-emerald-700">
                          כ-{fmtInt(r.perDay, 'he')} הזמנות ביום, עלייה של {r.risePct}%
                        </span>
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--shopli-warm-gray)' }}>
                        בשבוע שלפני: כ-{fmtInt(r.prevPerDay, 'he')} הזמנות ביום.
                        {r.landed ? ` ${landedTextHe(r.landed)}.` : ''}
                      </p>
                    </div>
                  </Link>
                  {buyButton(r.id)}
                </li>
              ))}
            </ol>
          </section>
        )}

        <section aria-labelledby="faq" className="mb-12">
          <h2 id="faq" className="text-2xl font-bold mb-4" style={{ color: 'var(--shopli-navy)' }}>
            שאלות נפוצות על מבצעים עלי אקספרס
          </h2>
          <div className="space-y-3">
            {faq.map((f) => (
              <details key={f.q} className="rounded-xl border border-gray-200 bg-white p-4">
                <summary className="font-semibold cursor-pointer" style={{ color: 'var(--shopli-navy)' }}>
                  {f.q}
                </summary>
                <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {f.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 p-5 text-sm flex flex-col gap-2" style={{ color: 'var(--shopli-warm-gray)' }}>
          <p className="m-0">
            הגיליון השבועי המלא, עם המוצרים שנמכרים הכי מהר והקטגוריות בתנועה:{' '}
            <Link href={IL_WEEKLY_PATH} className="text-orange-700 font-semibold hover:underline">
              שופלי השבועי
            </Link>
            .
          </p>
          <p className="m-0">
            כמה תשלמו כשההזמנה מגיעה לישראל:{' '}
            <Link href="/landed" className="text-orange-700 font-semibold hover:underline">
              מחשבון העלות לישראל
            </Link>
            .
          </p>
          {tgChannel && (
            <p className="m-0">
              מבצעים כל יום בערוץ הטלגרם שלנו:{' '}
              <a href={`https://t.me/${tgChannel}`} target="_blank" rel="noopener" className="text-orange-700 font-semibold hover:underline">
                {`@${tgChannel}`}
              </a>
            </p>
          )}
        </section>
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, res }) => {
  if (String(params?.region || '') !== 'il') return { notFound: true };
  const page = await loadIlDealsPage();
  const hasContent = !!page && page.drops.length + page.risers.length > 0;
  res.setHeader('Cache-Control', hasContent ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'public, s-maxage=600');
  return { props: { page, tgChannel: getRegion('il').tgChannel || null, coupons: liveCoupons('IL').slice(0, 3) } };
};
