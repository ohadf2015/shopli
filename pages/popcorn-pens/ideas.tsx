import type { GetServerSideProps } from 'next';
import Link from 'next/link';
import Reveal from '../../components/Reveal';
import SeoHead from '../../components/SeoHead';
import PopcornPickCard from '../../components/PopcornPick';
import { PopcornPage } from '../../components/PopcornPage';
import { popcornPick, type PopcornPick } from '../../lib/popcorn';
import { cacheIfNotEmpty, offersChecked, PRICE_PAGE_CACHE } from '../../lib/cache';
import { SITE_URL, breadcrumbJsonLd } from '../../lib/seo';

const IDEAS = [
  ['card', 'כרטיס ברכה עם לב', 'מציירים לב גדול על קרטון מקופל, ומסביבו נקודות. מחממים לפני שכותבים את הברכה.'],
  ['doughnut', 'סופגנייה', 'עיגול עם חור, ציפוי בצבע אחד וסוכריות בקווים קצרים בצבעים אחרים.'],
  ['rainbow', 'קשת ועננים', 'קשתות עבות זו לצד זו עם רווח קטן, ועננים בלבן בשני הקצוות.'],
  ['notebook', 'כריכה עם כוכבים', 'כוכבים בגדלים שונים על דף שמדביקים על המחברת.'],
  ['bookmark', 'סימנייה עם חתול', 'רצועת קרטון, אוזניים, עיניים ושפם. בראש עושים חור לסרט.'],
  ['frame', 'פרח למסגרת', 'עלי כותרת גדולים, ובמרכז הרבה נקודות צפופות.'],
] as const;

export const getServerSideProps: GetServerSideProps<{ pick: PopcornPick | null }> = async ({ res }) => {
  const pick = await popcornPick().catch(() => null);
  cacheIfNotEmpty(res, !!pick?.reviews && offersChecked([pick.set]), PRICE_PAGE_CACHE);
  return { props: { pick: JSON.parse(JSON.stringify(pick)) } };
};

export default function PopcornIdeasPage({ pick }: { pick: PopcornPick | null }) {
  return (
    <>
      <SeoHead
        region="il"
        path="/popcorn-pens/ideas"
        canonical={`${SITE_URL}/popcorn-pens/ideas`}
        hreflang={false}
        title="רעיונות לציור עם עטי פופקורן: 6 יצירות לילדים | Shopli"
        description="6 רעיונות ליצירה עם טושים פופקורן: כרטיס ברכה, סופגנייה, קשת, כריכה למחברת, סימנייה ופרח."
        image={`${SITE_URL}/popcorn/idea-doughnut.webp`}
        jsonLd={breadcrumbJsonLd([{ name: 'עטי פופקורן', url: `${SITE_URL}/popcorn-pens` }, { name: 'רעיונות', url: `${SITE_URL}/popcorn-pens/ideas` }])}
      />
      <PopcornPage>
        <h1 className="text-4xl font-extrabold leading-tight">6 רעיונות לציור עם עטי פופקורן</h1>
        <p className="mt-2 text-lg">
          מייבשים כשעה, ומבוגר מחמם. עדיין אין עטים? <Link href="/popcorn-pens#sets" className="font-bold underline">לסט ולמחיר</Link>
        </p>
        <p className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">הציורים כאן הם איורים להמחשה, לא צילומים של תוצאות.</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {IDEAS.map(([img, title, body], i) => (
            <li key={img}>
              <Reveal delay={(i % 3) * 110} className="pop-reveal h-full overflow-hidden rounded-3xl border-2 border-[color:var(--shopli-ink)] bg-white">
              <img src={`/popcorn/idea-${img}.webp`} alt={`איור: ${title}`} width={480} height={480} loading={i < 2 ? 'eager' : 'lazy'} className="w-full" />
              <div className="p-4">
                <h2 className="text-xl font-bold">{title}</h2>
                <p className="mt-1">{body}</p>
              </div>
              </Reveal>
            </li>
          ))}
        </ul>
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-bold">עם מה מציירים</h2>
          <PopcornPickCard pick={pick} placement="popcorn_ideas" />
        </section>
      </PopcornPage>
    </>
  );
}
