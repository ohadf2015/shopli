import Header from './Header';
import ProductCard from './ProductCard';
import ShareBar from './ShareBar';
import DealAlertsForm from './DealAlertsForm';
import SeoHead from './SeoHead';
import { getRegion, type RegionCode } from '../lib/regions';
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, SITE_URL } from '../lib/seo';
import { trendCopy } from '../lib/trend-page-copy';
import { TIME_ZONES } from '../lib/popcorn-copy';
import type { ThemeData } from '../lib/trend-theme-build';
import { THEME_REGIONS, themeCopy } from '../lib/trend-theme-copy';
import type { ThemeTile, ThemeWords } from '../lib/trend-themes';
import ThemeTiles from './ThemeTiles';

export default function TrendThemeView({ region, words, data, others }: { region: string; words: ThemeWords; data: ThemeData; others: ThemeTile[] }) {
  const { slug } = words;
  const config = getRegion(region);
  const lang = config.lang;
  const rtl = config.direction === 'rtl';
  const c = themeCopy(lang);
  const sym = config.currencySymbol;
  const url = `${SITE_URL}/${region}/trend/${slug}`;
  const locale = config.locale === 'en-EU' ? 'en-GB' : config.locale;
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: TIME_ZONES[region] }).format(new Date(iso));
  const money = (n: number) => `\u2066${sym}${n.toFixed(2)}\u2069`;

  const sections = data.sections.map((s) => ({ ...s, slot: words.slots[s.key] }));
  const picks = sections.map((s) => s.products[0]);
  const lead = sections.find((s) => s.key === words.hero) ?? sections[0];
  // The card that opens the page is not shown again right below it, unless its section would be left with one.
  const shown = (s: (typeof sections)[number]) => (s === lead && s.products.length > 2 ? s.products.slice(1) : s.products).slice(0, 4);
  const all = [...(lead ? [lead.products[0]] : []), ...sections.flatMap(shown).filter((p) => p.id !== lead?.products[0].id)];
  const total = money(picks.reduce((n, p) => n + p.price, 0));
  const faq = [
    ...(sections.length > 1 ? [{ question: c.costQ, answer: c.costA(sections.length, total, when(data.checkedAt)) }] : []),
    ...words.faq,
  ];
  const card = (p: (typeof all)[number], compact: boolean, stamp?: string) => (
    <ProductCard
      key={p.id}
      product={p}
      currencySymbol={sym}
      rtl={rtl}
      locale={lang}
      fallbackUrl={url}
      region={region}
      category={`theme_${slug}`}
      compact={compact}
      dealButton
      stamp={stamp ? { label: stamp, tone: 'plain' } : null}
    />
  );

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/trend/${slug}`}
        title={`${words.metaTitle} | ${rtl ? 'שופלי' : 'Shopli'}`}
        description={words.metaDesc}
        image={lead?.products[0].imageUrl}
        noindex={words.draft}
        hreflang={THEME_REGIONS}
        // The US and UK pages carry the /eu words with other prices, like the guides (lib/seo.ts isEnglishCopy).
        hideFromGoogle={region === 'us' || region === 'uk'}
        jsonLd={[
          breadcrumbJsonLd([
            { name: 'Shopli', url: `${SITE_URL}/${region}` },
            { name: trendCopy(lang).hubH1, url: `${SITE_URL}/${region}/trend` },
            { name: words.title, url },
          ]),
          ...(all.length ? [itemListJsonLd(words.title, url, all.map((p, i) => ({ name: p.title, url: `${SITE_URL}/${region}/product/${p.id}`, image: p.imageUrl, position: i + 1 })))] : []),
          faqJsonLd(faq)!,
        ]}
      />
      <Header currentRegion={region} dir={config.direction} />
      <main dir={config.direction} style={{ '--gift-a': words.tones[0], '--gift-b': words.tones[1], fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined } as React.CSSProperties}>
        <section className="gift-hero theme-hero">
          <div className="gift-hero-inner max-w-7xl mx-auto px-4 sm:px-6">
            <div className="gift-hero-copy">
              <nav aria-label="breadcrumb" className="gift-crumbs"><a href={`/${region}/trend`}>{trendCopy(lang).hubH1}</a></nav>
              <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight">{words.h1}</h1>
              <p className="mt-3 text-base sm:text-lg">{words.intro}</p>
              {words.notice && <p className="mt-2 text-sm opacity-90">{words.notice}</p>}
            </div>
            {lead && (
              <div className="gift-hero-pick" aria-label={c.start}>
                <p className="gift-pick-label">{c.start}</p>
                {card(lead.products[0], false)}
              </div>
            )}
          </div>
          {sections.length > 0 && (
            <nav aria-label={c.sections} className="theme-jump max-w-7xl mx-auto px-4 sm:px-6">
              {sections.map((s) => <a key={s.key} href={`#${s.key}`} className="gift-pill">{s.slot.caption}</a>)}
            </nav>
          )}
        </section>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
          {all.length === 0 && (
            <p className="text-sm pt-8">{c.empty} <a href={`/${region}/trend/${slug}`} data-reload className="underline font-semibold">{c.retry}</a></p>
          )}
          {sections.length > 1 && <p className="theme-kit">{c.kit(sections.length, total)}</p>}
          {sections.map((s) => (
            <section key={s.key} id={s.key} className="gift-section gift-reveal" aria-labelledby={`${s.key}-h`}>
              <div className="gift-section-head">
                <h2 id={`${s.key}-h`} className="text-2xl font-extrabold">{s.slot.caption}</h2>
                <p className="text-sm mt-1">{s.slot.line}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 content-start">
                {shown(s).map((p) => card(p, true, p.id === s.pickId ? c.pick : undefined))}
              </div>
              <p className="gift-tip"><strong>{c.check}:</strong> {s.slot.tip}</p>
            </section>
          ))}

          <div className="theme-about">
            <section aria-labelledby="why-h">
              <h2 id="why-h" className="text-xl font-extrabold">{c.why}</h2>
              <ul>
                {words.facts.map((f) => (
                  <li key={f.source.url}>
                    {f.text} <a href={f.source.url} target="_blank" rel="noopener nofollow" className="underline whitespace-nowrap">{c.source}: {f.source.name}</a>
                  </li>
                ))}
              </ul>
              <p className="text-sm opacity-80">{c.readOn(when(`${words.readOn}T12:00:00Z`))}</p>
            </section>
            <section aria-labelledby="how-h">
              <h2 id="how-h" className="text-xl font-extrabold">{c.how}</h2>
              <p>{c.howBody}</p>
            </section>
          </div>

          <section className="theme-faq" aria-labelledby="faq-h">
            <h2 id="faq-h" className="text-xl font-extrabold">{c.faq}</h2>
            {faq.map((f) => (
              <div key={f.question}>
                <h3 className="font-bold">{f.question}</h3>
                <p>{f.answer}</p>
              </div>
            ))}
          </section>

          <p className="gift-note">{c.note}</p>
          <ThemeTiles region={region} tiles={others} heading={c.more} className="gift-more" />
          <div className="flex justify-end py-8">
            <ShareBar title={words.title} url={url} description={words.metaDesc} pageType="collection" region={region} locale={lang} rtl={rtl} size="md" />
          </div>
          <DealAlertsForm source="collection" rtl={rtl} />
        </div>
      </main>
    </>
  );
}
