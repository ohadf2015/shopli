import Link from 'next/link';
import Reveal from './Reveal';
import SeoHead from './SeoHead';
import { PopcornPage as Layout } from './PopcornPage';
import { getRegion, type RegionCode } from '../lib/regions';
import { SITE_URL, breadcrumbJsonLd, faqJsonLd, itemListJsonLd } from '../lib/seo';
import { productImage } from '../lib/img';
import type { Closest } from '../lib/closest';
import { closestHeading } from '../lib/closest-copy';
import ClosestProducts from './ClosestProducts';
import PhotoButton from './PhotoButton';
import { TIME_ZONES } from '../lib/popcorn-copy';
import { trendBuyHref } from '../lib/trend-page';
import { priceRange } from '../lib/desk-robots';
import { WINTER_GEAR_KINDS, WINTER_GEAR_REGIONS, winterGearPath, type WinterGearKind } from '../lib/winter-gear';
import { WINTER_GEAR_SOURCES, WINTER_GEAR_SOURCES_CHECKED, winterGearCopy, winterSourceHref, type WinterSourceKey } from '../lib/winter-gear-copy';
import type { WinterKindData, WinterListing } from '../lib/winter-gear-build';
import type { BuyerVoice } from '../lib/buyer-voice';

function useFormat(region: string) {
  const config = getRegion(region);
  const locale = config.locale === 'en-EU' ? 'en-GB' : config.locale;
  const t = winterGearCopy(config.lang);
  const lang = config.lang === 'he' ? 'he' : 'en';
  const money = (n: number) => `${config.currencySymbol}${n.toFixed(2).replace(/\.00$/, '')}`;
  const when = (iso: string, time = false) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', ...(time ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric' }), timeZone: TIME_ZONES[region] }).format(new Date(iso));
  const num = (n: number) => n.toLocaleString(locale);
  return { config, t, lang, money, when, num };
}

const H2 = ({ children, id }: { children: React.ReactNode; id?: string }) => (
  <Reveal className="pop-reveal"><h2 id={id} className="mb-4 text-2xl font-bold">{children}</h2></Reveal>
);

function BuyButton({ listing, placement, label }: { listing: WinterListing; placement: string; label: string }) {
  return (
    <a
      href={trendBuyHref(listing)}
      target="_blank"
      rel="sponsored nofollow noopener"
      data-cta={placement}
      className="pop-cta flex min-h-12 items-center justify-center rounded-2xl bg-[color:var(--shopli-orange)] px-4 text-lg font-extrabold text-[color:var(--shopli-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--shopli-ink)]"
    >
      {label}
    </a>
  );
}

function cardData(l: WinterListing, region: string, kind: string) {
  return { 'data-product-id': l.id, 'data-product-title': l.title, 'data-price': l.price, 'data-currency': l.currency, 'data-region': region, 'data-category': `winter-${kind}` };
}

/** The tags buyers chose for the listings on the page, added up, and how they rated the fit. */
function Voice({ region, voice }: { region: string; voice: BuyerVoice }) {
  const { t, num } = useFormat(region);
  if (!voice.listings || (!voice.praise.length && !voice.fit)) return null;
  const Row = ({ items, tone }: { items: BuyerVoice['praise']; tone: string }) => (
    <ul className="space-y-2">
      {items.map((x) => (
        <li key={x.key} className="flex items-center justify-between gap-3 rounded-xl bg-white p-2 ps-3">
          <span className="font-semibold">{x.key}</span>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-sm font-bold ${tone}`}>{t.ui.times(num(x.count))}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="mt-10 rounded-3xl bg-[color:var(--shopli-cream)] p-4 sm:p-6" aria-labelledby="buyers-say">
      <H2 id="buyers-say">{t.ui.buyersSay}</H2>
      <div className="grid gap-5 md:grid-cols-2">
        {voice.praise.length > 0 && (
          <div>
            <h3 className="mb-2 font-bold">{t.ui.praised}</h3>
            <Row items={voice.praise} tone="bg-[color:var(--shopli-ink)] text-white" />
          </div>
        )}
        <div>
          <h3 className="mb-2 font-bold">{t.ui.complained}</h3>
          {voice.complaints.length ? <Row items={voice.complaints} tone="border border-[color:var(--shopli-ink)]" /> : <p>{t.ui.noComplaints}</p>}
          {voice.fit && (
            <div className="mt-4">
              <div className="flex h-3 overflow-hidden rounded-full" aria-hidden="true">
                <span className="bg-[color:var(--shopli-orange)]" style={{ width: `${voice.fit.small}%` }} />
                <span className="bg-[color:var(--shopli-ink)]" style={{ width: `${voice.fit.ok}%` }} />
                <span className="bg-[color:var(--shopli-warm-gray)]" style={{ width: `${voice.fit.large}%` }} />
              </div>
              <p className="mt-2 text-sm">{t.ui.fit(voice.fit.small, voice.fit.ok, voice.fit.large, num(voice.fit.count))}</p>
            </div>
          )}
        </div>
      </div>
      <p className="mt-4 text-xs text-[color:var(--shopli-warm-gray)]">{t.ui.voiceIntro(voice.listings)}</p>
    </section>
  );
}

function alternates(kind: WinterGearKind) {
  return WINTER_GEAR_REGIONS.map((code) => [getRegion(code).hreflang, code]).concat([['x-default', 'eu']]).map(([hrefLang, code]) => (
    <link key={hrefLang} rel="alternate" hrefLang={hrefLang} href={`${SITE_URL}${winterGearPath(code, kind)}`} />
  ));
}

export function WinterGearPage({ region, data, closest }: { region: string; data: WinterKindData; closest: Closest | null }) {
  const { config, t, lang, money, when, num } = useFormat(region);
  const k = t.kinds[data.kind];
  const url = `${SITE_URL}${winterGearPath(region, data.kind)}`;
  const pick = data.listings.find((l) => l.id === data.topPickId) || null;
  const rest = data.listings.filter((l) => l.id !== data.topPickId);
  const r = priceRange(data.listings);
  const range = r ? t.ui.priceRange(money(r.min), money(r.max)) : null;
  const faq = [...k.faq, ...(config.defaultShipTo === 'IL' && t.vatFaq ? [t.vatFaq] : [])];
  const note = t.regionNote(data.kind, region);
  const facts = note ? [...k.facts, note] : k.facts;
  const sourceKeys = [...new Set(facts.map((f) => f.source))] as WinterSourceKey[];
  const sourceNo = (key: WinterSourceKey) => sourceKeys.indexOf(key) + 1;
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/winter/${data.kind}`}
        canonical={url}
        hreflang={false}
        noindex={!data.listings.length}
        title={k.title}
        description={k.description}
        image={pick?.imageUrl || data.listings[0]?.imageUrl}
        jsonLd={[
          breadcrumbJsonLd([
            { name: 'Shopli', url: `${SITE_URL}/${region}` },
            { name: t.crumb, url: `${SITE_URL}/${region}/winter` },
            { name: k.name, url },
          ]),
          itemListJsonLd(k.h1, url, data.listings.map((l, i) => ({ name: l.title, url: `${SITE_URL}/${region}/product/${l.id}`, image: l.imageUrl, position: i + 1 }))),
          faqJsonLd(faq)!,
        ]}
      >
        {alternates(data.kind)}
      </SeoHead>
      <Layout region={region}>
        <nav className="mb-3 text-sm text-[color:var(--shopli-warm-gray)]">
          <Link href={`/${region}/winter`} className="underline">{t.crumb}</Link>
        </nav>
        <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">{k.h1}</h1>
        <p className="mt-3 max-w-3xl text-lg">{k.intro}{range ? ` ${t.ui.todayRange(range)}` : ''}</p>

        {pick ? (
          <article
            className="product-card mt-8 grid gap-5 rounded-3xl border-2 border-[color:var(--shopli-ink)] bg-white p-4 shadow-[var(--shopli-shadow)] sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
            {...cardData(pick, region, data.kind)}
          >
            <figure className="m-0">
              <PhotoButton photos={[pick.imageUrl]} region={region} place="guide_product">
                <img {...productImage(pick.imageUrl, 480, '(min-width: 768px) 420px, 100vw')} loading="eager" alt={pick.title} className="aspect-square w-full rounded-2xl object-cover" />
              </PhotoButton>
              <figcaption className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">{t.ui.sellerPhoto}</figcaption>
            </figure>
            <div className="flex flex-col gap-3">
              <p className="text-xs font-bold uppercase tracking-wide text-[color:var(--shopli-warm-gray)]">{t.ui.ourPick}</p>
              <h2 className="text-lg font-bold"><Link href={`/${region}/product/${pick.id}`} className="hover:underline">{pick.title}</Link></h2>
              <p className="text-4xl font-extrabold">{money(pick.price)} <span className="text-sm font-normal text-[color:var(--shopli-warm-gray)]">{t.ui.beforeShipping}</span></p>
              <ul className="space-y-1 font-semibold">
                <li>{t.ui.checkedAt(when(data.checkedAt, true))}</li>
                <li>{t.ui.orders(num(pick.volume))}, {t.ui.positive(pick.rating)}</li>
                {pick.reviews && <li>{t.ui.stars(pick.reviews.averageStars.toFixed(1), num(pick.reviews.ratingCount))}</li>}
              </ul>
              {pick.reviews?.praise && (
                <blockquote className="m-0 rounded-2xl bg-[color:var(--shopli-cream)] p-3 text-sm">
                  <p className="text-xs font-bold">{t.ui.fromBuyers}</p>
                  <p>{pick.reviews.praise}</p>
                  <p className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">{t.ui.reviewsSource}</p>
                </blockquote>
              )}
              <BuyButton listing={pick} placement={`winter_pick_${data.kind}`} label={t.ui.buy} />
              <p className="text-xs text-[color:var(--shopli-warm-gray)]">{t.ui.affiliate}</p>
            </div>
          </article>
        ) : (
          !data.listings.length && (
            <section className="mt-8">
              <H2>{closestHeading(config.lang, closest)}</H2>
              <ClosestProducts region={region} closest={closest} none={t.ui.none} affiliate={t.ui.affiliate} />
            </section>
          )
        )}

        <Voice region={region} voice={data.voice} />

        {rest.length > 0 && (
          <section className="mt-10">
            <H2>{t.ui.others}</H2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((l, i) => (
                <Reveal key={l.id} delay={(i % 3) * 90} className="pop-reveal">
                  <article className="product-card flex h-full flex-col gap-3 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4" {...cardData(l, region, data.kind)}>
                    <Link href={`/${region}/product/${l.id}`}>
                      <img {...productImage(l.imageUrl, 320, '(min-width: 1024px) 300px, (min-width: 640px) 45vw, 100vw')} alt={l.title} className="aspect-square w-full rounded-xl object-cover" />
                      <h3 className="mt-2 line-clamp-2 font-semibold">{l.title}</h3>
                    </Link>
                    <p className="text-2xl font-extrabold">{money(l.price)}</p>
                    <p className="text-sm">{t.ui.orders(num(l.volume))}, {t.ui.positive(l.rating)}</p>
                    {l.reviews?.complaint && (
                      <blockquote className="m-0 rounded-xl bg-[color:var(--shopli-cream)] p-2 text-sm"><p className="text-xs font-bold">{t.ui.complaintFrom}</p><p>{l.reviews.complaint}</p></blockquote>
                    )}
                    <div className="mt-auto"><BuyButton listing={l} placement={`winter_list_${data.kind}`} label={t.ui.buy} /></div>
                  </article>
                </Reveal>
              ))}
            </div>
          </section>
        )}
        {data.listings.length > 0 && <p className="mt-4 max-w-3xl text-sm"><strong>{t.ui.how}</strong> {t.ui.howBody}</p>}

        <section className="mt-12 max-w-3xl">
          <H2>{t.ui.whatReviewsSay}</H2>
          <ul className="space-y-3">
            {facts.map((f) => (
              <li key={f.text} className="rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
                {f.text} <a href={`#src-${f.source}`} className="align-super text-xs underline">[{sourceNo(f.source)}]</a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12">
          <H2>{t.ui.beforeOrder}</H2>
          <ol className="grid gap-3 md:grid-cols-3">
            {k.checks.map((c, i) => (
              <li key={c.title}>
                <Reveal delay={i * 120} className="pop-reveal flex h-full gap-3 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--shopli-ink)] font-bold text-white">{i + 1}</span>
                  <span><strong className="block">{c.title}</strong>{c.body}</span>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-12 max-w-3xl">
          <H2>{t.ui.faqTitle}</H2>
          {faq.map((f) => (
            <Reveal key={f.question} className="pop-reveal mb-3 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
              <h3 className="font-bold">{f.question}</h3>
              <p className="mt-1">{f.answer}</p>
            </Reveal>
          ))}
        </section>

        <section className="mt-12">
          <H2>{t.ui.otherGuides}</H2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {WINTER_GEAR_KINDS.filter((x) => x !== data.kind).map((x) => (
              <li key={x}>
                <Link href={winterGearPath(region, x)} className="block h-full rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4 hover:shadow-[var(--shopli-shadow)]">
                  <strong className="block">{t.kinds[x].name}</strong>
                  {t.kinds[x].short}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12 text-sm">
          <h2 className="mb-2 font-bold">{t.ui.sources}</h2>
          <ol className="list-decimal space-y-1 ps-5">
            {sourceKeys.map((key) => (
              <li key={key} id={`src-${key}`}><a href={winterSourceHref(key, region)} className="underline">{WINTER_GEAR_SOURCES[key].name[lang]}</a></li>
            ))}
          </ol>
          <p className="mt-2 text-[color:var(--shopli-warm-gray)]">{t.ui.sourcesRead(when(`${WINTER_GEAR_SOURCES_CHECKED}T12:00:00Z`))}</p>
        </section>
      </Layout>
    </>
  );
}
