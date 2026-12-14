import { useEffect, useMemo, useState } from 'react';
import type { GetServerSideProps } from 'next';
import Header from '../../components/Header';
import Icon from '../../components/icons';
import SeoHead from '../../components/SeoHead';
import CouponTicket from '../../components/CouponTicket';
import { getRegion } from '../../lib/regions';
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, SITE_URL } from '../../lib/seo';
import { cacheIfNotEmpty } from '../../lib/cache';
import { COUPONS_MD_PATH, COUPONS_MIN_INDEXED, COUPONS_PATH, dayMonth, ils, lastCheck, monthYear, type CheckedCoupon, type CouponKind } from '../../lib/coupon-view';
import { liveCoupons } from '../../lib/coupons';

interface Props { coupons: CheckedCoupon[]; tgChannel: string | null }

const KIND: Record<CouponKind, string> = {
  tools: 'כלי עבודה', car: 'לרכב', tech: 'גאדג׳טים', home: 'לבית', beauty: 'טיפוח', fashion: 'אופנה', fun: 'פנאי',
};

const FAQ = [
  { q: 'למה קוד קופון לאלי אקספרס שמצאתי באינטרנט לא עובד?', a: 'ברוב המקרים הקוד שייך למדינה אחרת. אליאקספרס מחלקת קודים לפי כתובת המשלוח, ולקוד שלא מיועד לישראל היא עונה שהוא לא זמין במדינה שלכם. לכן אנחנו בודקים כל קוד עם כתובת בישראל.' },
  { q: 'איפה מזינים קוד קופון באליאקספרס?', a: 'לוחצים Buy now או נכנסים לעגלה וממשיכים לתשלום. בסיכום ההזמנה לוחצים על Promo codes, מדביקים את הקוד ולוחצים Apply. הסכום יורד לפני שמשלמים.' },
  { q: 'איך אתם יודעים שהקוד עובד?', a: 'הזנו כל קוד בעמוד התשלום של אליאקספרס עם כתובת בישראל, ורשמנו כמה ירד מהמחיר. קודים שאליאקספרס דחתה לא מופיעים כאן.' },
  { q: 'למה קוד לפעמים לא מתקבל?', a: 'המוכר קבע כמות מוגבלת, סכום מינימום או תאריך סיום. אם המחיר ירד אל מתחת למינימום, הקוד לא יחול על פריט אחד.' },
];

const SAVED_KEY = 'shopli:coupons';

export default function CouponsPage({ coupons, tgChannel }: Props) {
  const [kind, setKind] = useState<CouponKind | null>(null);
  const [mine, setMine] = useState<string[]>([]);

  useEffect(() => {
    try { setMine(JSON.parse(localStorage.getItem(SAVED_KEY) || '[]')); } catch { /* storage blocked */ }
  }, []);

  const collect = (c: CheckedCoupon) =>
    setMine((m) => {
      const next = m.includes(c.code) ? m : [...m, c.code];
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
      return next;
    });

  const kinds = useMemo(() => (Object.keys(KIND) as CouponKind[]).filter((k) => coupons.some((c) => c.kind === k)), [coupons]);
  const shown = kind ? coupons.filter((c) => c.kind === kind) : coupons;
  const held = coupons.filter((c) => mine.includes(c.code));
  const worth = held.reduce((s, c) => s + c.off, 0);
  const top = coupons.reduce((m, c) => Math.max(m, c.off), 0);
  const checked = lastCheck(coupons);
  const pageUrl = `${SITE_URL}${COUPONS_PATH}`;

  return (
    <>
      <SeoHead
        region="il"
        path="/coupons"
        title={coupons.length ? `קופון אליאקספרס לישראל: ${coupons.length} קודים שעובדים, ${monthYear(checked)} | שופלי` : 'קופונים לאליאקספרס | שופלי'}
        description={coupons.length ? `קוד קופון לאלי אקספרס שמתקבל בישראל: ${coupons.length} קודים, עד ${ils(top)} הנחה. כל קוד הוזן בעמוד התשלום עם כתובת בישראל והתקבל. נבדק ב-${dayMonth(checked)}.` : 'קודי קופון לאליאקספרס שנבדקו בעמוד התשלום עם כתובת בישראל.'}
        hreflang={false}
        noindex={coupons.length < COUPONS_MIN_INDEXED}
        jsonLd={[
          breadcrumbJsonLd([{ name: 'דף הבית', url: `${SITE_URL}/il` }, { name: 'קופונים לאליאקספרס', url: pageUrl }]),
          ...(coupons.length ? [itemListJsonLd('קודי קופון לאליאקספרס', pageUrl, coupons.map((c) => ({ name: `${ils(c.off)} הנחה: ${c.title}`, url: `${SITE_URL}/il/product/${c.productId}`, image: c.imageUrl })))] : []),
          ...[faqJsonLd(FAQ.map((f) => ({ question: f.q, answer: f.a })))].filter((x): x is NonNullable<typeof x> => !!x),
        ]}
      >
        <link rel="alternate" type="text/markdown" href={COUPONS_MD_PATH} />
      </SeoHead>
      <Header currentRegion="il" dir="rtl" />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-24" dir="rtl" style={{ fontFamily: 'var(--font-assistant), system-ui, sans-serif' }}>
        <header className="mb-6 max-w-2xl">
          <h1 className="text-[2rem] sm:text-5xl font-bold leading-[1.05] tracking-tight m-0">קופונים לאליאקספרס שעובדים בישראל</h1>
          {coupons.length > 0 ? (
            <p className="text-base sm:text-lg mt-3 mb-0" style={{ color: '#4A443C' }}>
              הזנו כל קוד בעמוד התשלום עם כתובת בישראל. כאן רק אלה שהורידו את המחיר, נכון ל-<time dateTime={checked}>{dayMonth(checked)}</time>.
            </p>
          ) : (
            <p className="text-base mt-3 mb-0">
              אין כרגע קודים שבדקנו לאחרונה. <a href="/il/aliexpress-deals" className="font-semibold underline">לירידות המחיר של השבוע</a>
            </p>
          )}
        </header>

        {kinds.length > 1 && (
          <div className="flex flex-wrap gap-2 mb-5">
            {[null, ...kinds].map((k) => (
              <button key={k || 'all'} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className="coupon-filter">
                {k ? KIND[k] : 'הכול'}
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => <CouponTicket key={c.code} c={c} placement="coupons_page" onCopied={collect} />)}
        </div>

        {tgChannel && coupons.length > 0 && (
          <p className="mt-10 mb-0 text-base">
            קופון אחד בכל יום גם בערוץ שלנו, עם הקוד מוכן להעתקה.{' '}
            <a href={`https://t.me/${tgChannel}`} target="_blank" rel="noopener" className="font-semibold underline inline-flex items-center gap-1">
              <Icon name="telegram" size={16} /> להצטרפות לטלגרם
            </a>
          </p>
        )}

        <section className="mt-12 max-w-2xl" aria-labelledby="faq">
          <h2 id="faq" className="text-xl sm:text-2xl font-bold mb-4">שאלות על קופונים</h2>
          {FAQ.map((f) => (
            <div key={f.q} className="mb-5">
              <h3 className="text-base font-bold mb-1">{f.q}</h3>
              <p className="m-0 text-[15px] leading-relaxed" style={{ color: '#4A443C' }}>{f.a}</p>
            </div>
          ))}
          <p className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>מחירים וקודים משתנים באליאקספרס. שופלי עשויה להרוויח עמלה על קנייה, בלי תוספת מחיר.</p>
        </section>
      </main>
      {held.length > 0 && (
        <p className="coupon-tally" dir="rtl" role="status">
          {held.length === 1 ? 'אספתם קוד אחד ששווה' : `אספתם ${held.length} קודים ששווים`} <b key={held.length} className="coupon-tally-sum" dir="ltr">{ils(Math.round(worth * 100) / 100)}</b>
        </p>
      )}
    </>
  );
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, res }) => {
  if (params?.region !== 'il') return { notFound: true };
  const coupons = liveCoupons('IL');
  cacheIfNotEmpty(res, coupons.length > 0, 'public, s-maxage=3600, stale-while-revalidate=3600');
  return { props: { coupons, tgChannel: getRegion('il').tgChannel || null } };
};
