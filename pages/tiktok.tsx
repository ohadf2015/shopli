import type { GetServerSideProps } from 'next';
import Header from '../components/Header';
import SeoHead from '../components/SeoHead';
import { formatDay } from '../lib/weekly';
import { TIKTOK_WINDOW_DAYS, type TiktokPick } from '../lib/tiktok-picks';
import { readTiktokPicks } from '../lib/tiktok-picks-store';

interface Props {
  days: Array<{ day: string; picks: TiktokPick[] }>;
}

const buyLink = (id: string) => `/api/go?id=${id}&src=tiktok&pid=${id}&region=il`;
const ils = (n: number) => `${n.toFixed(2)} ₪`;

export default function TiktokPage({ days }: Props) {
  return (
    <>
      <SeoHead region="il" path="/tiktok" title="המוצרים מהסרטונים בטיקטוק | שופלי" description="המוצרים מהסרטונים של שופלי בטיקטוק, לפי היום ומספר המוצר בסרטון." hreflang={false} noindex />
      <Header currentRegion="il" dir="rtl" />
      <main className="max-w-3xl mx-auto px-4 pt-6 pb-16" dir="rtl" style={{ fontFamily: 'var(--font-assistant), system-ui, sans-serif' }}>
        <h1 className="text-3xl font-extrabold mb-2" style={{ color: 'var(--shopli-navy)' }}>המוצרים מהסרטונים</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--shopli-warm-gray)' }}>
          לפי תאריך הסרטון ומספר המוצר בו. המחיר הרגיל הוא החציון של המחירים שרשמנו ב-{TIKTOK_WINDOW_DAYS} הימים שלפני הסרטון, והמחיר היום יכול להיות שונה. הקישורים הם קישורי שותפים, ושופלי מקבלת עמלה על חלק מהקניות.
        </p>
        {days.length === 0 && <p style={{ color: 'var(--shopli-warm-gray)' }}>עוד אין סרטונים.</p>}
        {days.map(({ day, picks }) => (
          <section key={day} className="mb-8">
            <h2 className="text-xl font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
              הסרטון מ-<time dateTime={day}>{formatDay(day, 'he')}</time>
            </h2>
            <ol className="grid gap-3">
              {picks.map((p) => (
                <li key={p.productId} className="flex gap-3 items-center bg-white rounded-xl border border-[#141414] p-3">
                  <span className="text-2xl font-extrabold w-8 text-center flex-none" style={{ color: 'var(--shopli-orange)' }}>{p.position}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.imageUrl} alt="" width={72} height={72} loading="lazy" className="w-[72px] h-[72px] object-cover rounded-lg flex-none" />
                  <div className="flex-1 min-w-0">
                    <a href={`/il/product/${p.productId}`} className="font-semibold block truncate" style={{ color: 'var(--shopli-navy)' }}>{p.title}</a>
                    <p className="text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {ils(p.price)} במקום {ils(p.usualPrice)} בדרך כלל, {p.dropPct}% פחות.
                    </p>
                  </div>
                  <a href={buyLink(p.productId)} target="_blank" rel="nofollow sponsored noopener noreferrer" data-cta="tiktok_buy"
                    className="text-sm font-bold px-3 py-2 rounded-lg whitespace-nowrap" style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}>
                    לקנייה
                  </a>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ res }) => {
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  const rows = await readTiktokPicks().catch(() => [] as TiktokPick[]);
  const byDay = new Map<string, TiktokPick[]>();
  for (const r of rows) byDay.set(r.day, [...(byDay.get(r.day) || []), r]);
  return { props: { days: [...byDay].map(([day, picks]) => ({ day, picks })) } };
};
