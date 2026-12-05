import { useEffect, useRef, useState } from 'react';
import type { GetServerSideProps } from 'next';
import Link from 'next/link';
import Reveal from '../../components/Reveal';
import SeoHead from '../../components/SeoHead';
import PopcornPickCard from '../../components/PopcornPick';
import { PopcornPage, DemoVideo } from '../../components/PopcornPage';
import { popcornPick, type PopcornPick } from '../../lib/popcorn';
import { cacheIfNotEmpty, offersChecked, PRICE_PAGE_CACHE } from '../../lib/cache';
import { SITE_URL, faqJsonLd, breadcrumbJsonLd } from '../../lib/seo';
import { DUTY_FREE_THRESHOLD_USD, IL_VAT_RATE } from '../../lib/landed-cost';

const FAQ = [
  { question: 'מה זה עטי פופקורן?', answer: 'עטים עם צבע שתופח כשמחממים אותו. מציירים, מייבשים, מחממים, והקו הופך לבליטה רכה. קוראים להם גם טושים פופקורן או Popcorn Pens.' },
  { question: 'איך משתמשים בעטי פופקורן?', answer: 'מציירים בשכבה עבה על נייר או קרטון, מייבשים כשעה, ומבוגר מחמם עם מייבש שיער. נוגעים רק אחרי שהציור התקרר.' },
  { question: 'אפשר בלי מייבש שיער?', answer: 'בהוראות של המוכרים מחממים במייבש שיער. לא בדקנו מקורות חום אחרים. אל תחממו באש.' },
  { question: 'זה באמת עובד?', answer: 'בסרטונים בדף רואים את זה קורה. אנחנו לא בדקנו את העטים בעצמנו, אז קראו גם את הביקורות הפחות טובות.' },
  { question: 'מאיזה גיל?', answer: 'לא לילדים מתחת לגיל 3. את החימום צריך לעשות מבוגר. בדקו את הגיל שכתוב על האריזה, ואת פרטי הבטיחות אצל המוכר.' },
  { question: 'כמה זמן לוקח המשלוח ומה העלות?', answer: 'זמן ההגעה ודמי המשלוח משתנים בין מוכרים ומופיעים בדף המוצר באליאקספרס. בדקו אותם לפני התשלום, בעיקר אם זו מתנה עם תאריך.' },
  { question: 'משלמים מע״מ על ההזמנה?', answer: `על הזמנה אישית בשווי של עד $${DUTY_FREE_THRESHOLD_USD} אין מע״מ. מעל הסכום הזה משלמים מע״מ של ${Math.round(IL_VAT_RATE * 100)}%.` },
];

const STEPS = [
  ['מציירים', 'ישר מהשפופרת, על נייר או קרטון. ככל שהשכבה עבה יותר, היא תופחת יותר.'],
  ['מייבשים', 'נותנים לציור להתייבש כשעה לפני החימום.'],
  ['מחממים', 'מבוגר מעביר מייבש שיער מעל הציור.'],
  ['מחכים', 'נוגעים רק כשזה התקרר.'],
];

const HEART = 'M100 132C40 96 20 70 28 46c9-27 50-30 72 2 22-32 63-29 72-2 8 24-12 50-72 84Z';

/** A drawing of the idea: the line thickens as the slider moves. */
function HeatDemo() {
  const [heat, setHeat] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const touched = useRef(false);
  // Heats itself once when it scrolls into view, until the visitor takes the slider.
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const from = performance.now();
      const step = (now: number) => {
        if (touched.current) return;
        const t = Math.min(1, (now - from) / 1800);
        setHeat(Math.round(100 * t * t * (3 - 2 * t)));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  return (
    <figure ref={ref} className="m-0 rounded-3xl border-2 border-[color:var(--shopli-ink)] bg-white p-4 text-center">
      <svg viewBox="0 0 200 160" className="mx-auto w-full max-w-sm" aria-hidden="true">
        {/* Round dots on the same path read as the bumps of puffed paint. */}
        <path d={HEART} fill="none" stroke="oklch(68% 0.2 5)" strokeLinecap="round" strokeWidth={4 + heat * 0.2} strokeDasharray="0.1 9" />
        <path d={HEART} fill="none" stroke="oklch(72% 0.2 5)" strokeLinejoin="round" strokeWidth={3 + heat * 0.14} />
      </svg>
      <label className="mt-2 block font-bold">
        גררו כדי &quot;לחמם&quot;
        <input type="range" min={0} max={100} value={heat} onChange={(e) => { touched.current = true; setHeat(Number(e.target.value)); }} className="mt-2 block h-11 w-full accent-[var(--shopli-orange)]" />
      </label>
      <figcaption className="text-xs text-[color:var(--shopli-warm-gray)]">הדמיה. התוצאה האמיתית תלויה בעטים, בנייר ובחום.</figcaption>
    </figure>
  );
}

export const getServerSideProps: GetServerSideProps<{ pick: PopcornPick | null }> = async ({ res }) => {
  const pick = await popcornPick().catch(() => null);
  cacheIfNotEmpty(res, !!pick?.reviews && offersChecked([pick.set]), PRICE_PAGE_CACHE);
  return { props: { pick: JSON.parse(JSON.stringify(pick)) } };
};

export default function PopcornPensPage({ pick }: { pick: PopcornPick | null }) {
  return (
    <>
      <SeoHead
        region="il"
        path="/popcorn-pens"
        canonical={`${SITE_URL}/popcorn-pens`}
        hreflang={false}
        title="עטי פופקורן: סרטון, מחיר ואיך משתמשים | Shopli"
        description="עטי פופקורן (טושים שתופחים בחום): סרטון אמיתי, מחיר עדכני וביקורות קונים, הוראות שימוש, בטיחות ושאלות נפוצות."
        image={`${SITE_URL}/popcorn/hero.webp`}
        jsonLd={[faqJsonLd(FAQ)!, breadcrumbJsonLd([{ name: 'Shopli', url: `${SITE_URL}/il` }, { name: 'עטי פופקורן', url: `${SITE_URL}/popcorn-pens` }])]}
      />
      <PopcornPage>
        <div className="relative isolate grid items-center gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          {['top-0 left-4 h-6 w-6 bg-pink-400', 'top-1/2 right-0 h-3 w-3 bg-teal-500', 'bottom-4 left-1/2 h-4 w-4 bg-amber-400', 'top-6 left-1/2 h-3 w-3 bg-orange-500'].map((c, i) => (
            <span key={c} aria-hidden="true" className={`pop-dot pointer-events-none absolute -z-10 rounded-full opacity-60 ${c}`} style={{ animationDelay: `${i * 0.7}s` }} />
          ))}
          <div>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">
              {'עטי פופקורן: מציירים, מחממים, והצבע תופח'.split(' ').map((w, i) => (
                <span key={i}><span className="pop-word" style={{ animationDelay: `${i * 90}ms` }}>{w}</span>{' '}</span>
              ))}
            </h1>
            <p className="mt-3 text-lg">
              טושים לכרטיסי ברכה, מחברות ויצירה עם ילדים.{pick ? ` הסט שבחרנו עולה כרגע ₪${pick.set.price}, לפני משלוח.` : ''}
            </p>
            <a href="#sets" className="mt-4 inline-flex min-h-12 items-center rounded-xl bg-[color:var(--shopli-orange)] px-6 text-lg font-bold text-[color:var(--shopli-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--shopli-ink)]">לסט ולמחיר</a>
          </div>
          <DemoVideo clip="puff" />
        </div>

        <section id="sets" className="mt-12 scroll-mt-24">
          <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">הסט שבחרנו</h2></Reveal>
          <PopcornPickCard pick={pick} placement="popcorn_hub" />
        </section>

        <section className="mt-12 grid gap-6 md:grid-cols-2">
          <div>
            <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">איך משתמשים בעטי פופקורן</h2></Reveal>
            <ol className="space-y-3">
              {STEPS.map(([title, body], i) => (
                <li key={title}>
                  <Reveal delay={i * 120} className="pop-reveal pop-side flex gap-3 rounded-2xl bg-white p-4 border border-[color:var(--shopli-line)]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--shopli-ink)] font-bold text-white">{i + 1}</span>
                  <span><strong className="block">{title}</strong>{body}</span>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-6">
            <DemoVideo clip="howto" />
            <HeatDemo />
          </div>
        </section>

        <section className="mt-12">
          <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">מה מציירים?</h2></Reveal>
          <Link href="/popcorn-pens/ideas" className="block">
            <span className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {['card', 'doughnut', 'rainbow', 'notebook', 'bookmark', 'frame'].map((n, i) => (
                <Reveal key={n} delay={i * 90} className="pop-reveal pop-spin"><img src={`/popcorn/idea-${n}.webp`} alt="" width={480} height={480} loading="lazy" className="pop-wiggle w-full rounded-2xl" /></Reveal>
              ))}
            </span>
            <span className="mt-3 inline-block font-bold underline">6 רעיונות לציור עם עטי פופקורן</span>
          </Link>
        </section>

        <section className="mt-12 max-w-3xl">
          <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">שאלות נפוצות</h2></Reveal>
          {FAQ.map((f) => (
            <Reveal key={f.question} className="pop-reveal mb-3 rounded-2xl bg-white p-4 border border-[color:var(--shopli-line)]">
              <h3 className="font-bold">{f.question}</h3>
              <p className="mt-1">{f.answer}</p>
            </Reveal>
          ))}
        </section>
      </PopcornPage>
    </>
  );
}
