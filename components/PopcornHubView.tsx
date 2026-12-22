import Link from 'next/link';
import Reveal from './Reveal';
import SeoHead from './SeoHead';
import PopcornPickCard from './PopcornPick';
import { PopcornPage, DemoVideo } from './PopcornPage';
import { popcornAlternates } from './popcornAlternates';
import type { Closest } from '../lib/closest';
import { closestCopy, closestHeading } from '../lib/closest-copy';
import type { PopcornPick } from '../lib/popcorn';
import { popcornPath } from '../lib/popcorn-path';
import { popcornCopy } from '../lib/popcorn-copy';
import { getRegion, type RegionCode } from '../lib/regions';
import { SITE_URL, faqJsonLd, breadcrumbJsonLd } from '../lib/seo';

export default function PopcornHubView({ region, pick, closest }: { region: string; pick: PopcornPick | null; closest: Closest | null }) {
  const config = getRegion(region);
  const t = popcornCopy(config.lang);
  const c = closestCopy(config.lang);
  const url = `${SITE_URL}${popcornPath(region)}`;
  const faq = [...t.faq, ...(config.defaultShipTo === 'IL' ? [t.vatFaq!] : [])];
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/popcorn-pens"
        canonical={url}
        hreflang={false}
        noindex={region !== 'il' && !pick}
        title={t.title}
        description={t.description}
        image={`${SITE_URL}/popcorn/hero.webp`}
        jsonLd={[faqJsonLd(faq)!, breadcrumbJsonLd([{ name: 'Shopli', url: `${SITE_URL}/${region}` }, { name: t.name, url }])]}
      >
        {popcornAlternates('')}
      </SeoHead>
      <PopcornPage region={region}>
        <div className="relative isolate grid items-center gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          {['top-0 left-4 h-6 w-6 bg-pink-400', 'top-1/2 right-0 h-3 w-3 bg-teal-500', 'bottom-4 left-1/2 h-4 w-4 bg-amber-400', 'top-6 left-1/2 h-3 w-3 bg-orange-500'].map((c, i) => (
            <span key={c} aria-hidden="true" className={`pop-dot pointer-events-none absolute -z-10 rounded-full opacity-60 ${c}`} style={{ animationDelay: `${i * 0.7}s` }} />
          ))}
          <div>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">
              {t.h1.split(' ').map((w, i) => (
                <span key={i}><span className="pop-word" style={{ animationDelay: `${i * 90}ms` }}>{w}</span>{' '}</span>
              ))}
            </h1>
            <p className="mt-3 text-lg">
              {t.intro}{pick ? ` ${t.nowPrice(`${config.currencySymbol}${pick.set.price}`)}` : ''}
            </p>
            <a href={pick || closest ? '#sets' : `/${region}/trending`} className="mt-4 inline-flex min-h-12 items-center rounded-xl bg-[color:var(--shopli-orange)] px-6 text-lg font-bold text-[color:var(--shopli-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--shopli-ink)]">{pick ? t.toSet : closest ? c.button : c.all}</a>
          </div>
          <DemoVideo clip="puff" lang={config.lang} />
        </div>

        <section id="sets" className="mt-12 scroll-mt-24">
          <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{pick ? t.ourSet : closestHeading(config.lang, closest)}</h2></Reveal>
          <PopcornPickCard pick={pick} closest={closest} placement="popcorn_hub" region={region} />
        </section>

        <section className="mt-12 grid items-center gap-6 md:grid-cols-2">
          <div>
            <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{t.howTo}</h2></Reveal>
            <ol className="space-y-3">
              {t.steps.map(([title, body], i) => (
                <li key={title}>
                  <Reveal delay={i * 120} className="pop-reveal pop-side flex gap-3 rounded-2xl bg-white p-4 border border-[color:var(--shopli-line)]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--shopli-ink)] font-bold text-white">{i + 1}</span>
                  <span><strong className="block">{title}</strong>{body}</span>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
          <DemoVideo clip="howto" lang={config.lang} setId={pick?.set.id} />
        </section>

        <section className="mt-12">
          <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{t.whatToDraw}</h2></Reveal>
          <Link href={popcornPath(region, '/ideas')} className="block">
            <span className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {['card', 'doughnut', 'rainbow', 'notebook', 'bookmark', 'frame'].map((n, i) => (
                <Reveal key={n} delay={i * 90} className="pop-reveal pop-spin"><img src={`/popcorn/idea-${n}.webp`} alt="" width={480} height={480} loading="lazy" className="pop-wiggle w-full rounded-2xl" /></Reveal>
              ))}
            </span>
            <span className="mt-3 inline-block font-bold underline">{t.ideasH1}</span>
          </Link>
        </section>

        <section className="mt-12 max-w-3xl">
          <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{t.faqTitle}</h2></Reveal>
          {faq.map((f) => (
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
