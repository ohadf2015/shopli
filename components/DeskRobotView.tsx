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
import { DESK_ROBOT_KINDS, DESK_ROBOT_REGIONS, deskRobotPath, priceRange, type DeskRobotKind } from '../lib/desk-robots';
import { DESK_ROBOT_SOURCES, DESK_ROBOT_SOURCES_CHECKED, KIND_EXTRA_SOURCES, deskRobotCopy, type SourceKey } from '../lib/desk-robot-copy';
import type { DeskRobotKindData, DeskRobotListing } from '../lib/desk-robot-build';

function useFormat(region: string) {
  const config = getRegion(region);
  const locale = config.locale === 'en-EU' ? 'en-GB' : config.locale;
  const t = deskRobotCopy(config.lang);
  const money = (n: number) => `${config.currencySymbol}${n.toFixed(2).replace(/\.00$/, '')}`;
  const when = (iso: string, time = false) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', ...(time ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric' }), timeZone: TIME_ZONES[region] }).format(new Date(iso));
  const num = (n: number) => n.toLocaleString(locale);
  const range = (ls: DeskRobotListing[]) => {
    const r = priceRange(ls);
    return r ? t.ui.priceRange(money(r.min), money(r.max)) : null;
  };
  return { config, t, money, when, num, range };
}

const H2 = ({ children }: { children: React.ReactNode }) => (
  <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{children}</h2></Reveal>
);

function BuyButton({ listing, placement, label }: { listing: DeskRobotListing; placement: string; label: string }) {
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

function cardData(l: DeskRobotListing, region: string, kind: string) {
  return { 'data-product-id': l.id, 'data-product-title': l.title, 'data-price': l.price, 'data-currency': l.currency, 'data-region': region, 'data-category': `ai-desk-robots-${kind}` };
}

function Sources({ region, keys }: { region: string; keys: SourceKey[] }) {
  const { t, when } = useFormat(region);
  return (
    <section className="mt-12 text-sm">
      <h2 className="mb-2 font-bold">{t.ui.sources}</h2>
      <ol className="list-decimal space-y-1 ps-5">
        {keys.map((k) => (
          <li key={k} id={`src-${k}`}><a href={DESK_ROBOT_SOURCES[k].url} target="_blank" rel="noopener" className="underline">{DESK_ROBOT_SOURCES[k].name}</a></li>
        ))}
      </ol>
      <p className="mt-2 text-[color:var(--shopli-warm-gray)]">{t.ui.sourcesRead(when(`${DESK_ROBOT_SOURCES_CHECKED}T12:00:00Z`))}</p>
    </section>
  );
}

function Faq({ region, faq }: { region: string; faq: Array<{ question: string; answer: string }> }) {
  const { t } = useFormat(region);
  return (
    <section className="mt-12 max-w-3xl">
      <H2>{t.ui.faqTitle}</H2>
      {faq.map((f) => (
        <Reveal key={f.question} className="pop-reveal mb-3 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
          <h3 className="font-bold">{f.question}</h3>
          <p className="mt-1">{f.answer}</p>
        </Reveal>
      ))}
    </section>
  );
}

function Checks({ region, checks }: { region: string; checks: Array<{ title: string; body: string }> }) {
  const { t } = useFormat(region);
  return (
    <section className="mt-12">
      <H2>{t.ui.beforeOrder}</H2>
      <ol className="grid gap-3 md:grid-cols-3">
        {checks.map((c, i) => (
          <li key={c.title}>
            <Reveal delay={i * 120} className="pop-reveal flex h-full gap-3 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--shopli-ink)] font-bold text-white">{i + 1}</span>
              <span><strong className="block">{c.title}</strong>{c.body}</span>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** One kind on the hub: what it is, and the listing we would buy today. */
function KindCard({ region, data, closest }: { region: string; data: DeskRobotKindData; closest: Closest | null }) {
  const { t, money, num, range } = useFormat(region);
  const k = t.kinds[data.kind];
  const pick = data.listings.find((l) => l.id === data.topPickId) || data.listings[0];
  const r = range(data.listings);
  return (
    <article className="flex h-full flex-col gap-3 rounded-3xl border-2 border-[color:var(--shopli-ink)] bg-white p-4 shadow-[var(--shopli-shadow)]">
      <h2 className="text-xl font-extrabold"><Link href={deskRobotPath(region, data.kind)} className="hover:underline">{k.name}</Link></h2>
      <p>{k.short}</p>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-[color:var(--shopli-cream)] p-2"><dt className="text-xs text-[color:var(--shopli-warm-gray)]">{t.ui.talks}</dt><dd className="font-bold">{k.talks}</dd></div>
        <div className="rounded-xl bg-[color:var(--shopli-cream)] p-2"><dt className="text-xs text-[color:var(--shopli-warm-gray)]">{t.ui.online}</dt><dd className="font-bold">{k.online}</dd></div>
      </dl>
      {pick ? (
        <div className="product-card flex flex-1 flex-col gap-2" {...cardData(pick, region, data.kind)}>
          <p className="text-xs font-bold uppercase tracking-wide text-[color:var(--shopli-warm-gray)]">{pick.id === data.topPickId ? t.ui.ourPick : t.ui.others}</p>
          <Link href={`/${region}/product/${pick.id}`} className="flex gap-3">
            <img {...productImage(pick.imageUrl, 160, '96px')} alt={pick.title} className="aspect-square w-24 shrink-0 rounded-xl object-cover" />
            <span className="line-clamp-3 text-sm font-semibold">{pick.title}</span>
          </Link>
          <p className="text-2xl font-extrabold">{money(pick.price)} <span className="text-xs font-normal text-[color:var(--shopli-warm-gray)]">{t.ui.beforeShipping}</span></p>
          <p className="text-sm">{t.ui.orders(num(pick.volume))}{pick.reviews ? `, ${t.ui.stars(pick.reviews.averageStars.toFixed(1), num(pick.reviews.ratingCount))}` : ''}</p>
          <div className="mt-auto space-y-2">
            <BuyButton listing={pick} placement={`desk_robot_hub_${data.kind}`} label={t.ui.buy} />
            <Link href={deskRobotPath(region, data.kind)} className="block text-center font-semibold underline">
              {t.ui.seeAll(data.listings.length)}{r ? `, ${r}` : ''}
            </Link>
          </div>
        </div>
      ) : (
        <ClosestProducts region={region} closest={closest} none={t.ui.none} compact />
      )}
    </article>
  );
}

const ALL_SOURCES = Object.keys(DESK_ROBOT_SOURCES) as SourceKey[];

function alternates(kind?: DeskRobotKind) {
  return DESK_ROBOT_REGIONS.map((code) => [getRegion(code).hreflang, code]).concat([['x-default', 'eu']]).map(([hrefLang, code]) => (
    <link key={hrefLang} rel="alternate" hrefLang={hrefLang} href={`${SITE_URL}${deskRobotPath(code, kind)}`} />
  ));
}

export function DeskRobotHub({ region, kinds, closest }: { region: string; kinds: DeskRobotKindData[]; closest: Array<Closest | null> }) {
  const { config, t, range } = useFormat(region);
  const url = `${SITE_URL}${deskRobotPath(region)}`;
  const all = kinds.flatMap((k) => k.listings);
  const faq = [...t.hub.faq(range(all)), ...(config.defaultShipTo === 'IL' && t.vatFaq ? [t.vatFaq] : [])];
  const picks = kinds.map((k) => k.listings.find((l) => l.id === k.topPickId)).filter((l): l is DeskRobotListing => !!l);
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/ai-desk-robots"
        canonical={url}
        hreflang={false}
        noindex={!all.length}
        title={t.hub.title}
        description={t.hub.description}
        image={picks[0]?.imageUrl}
        jsonLd={[
          breadcrumbJsonLd([{ name: 'Shopli', url: `${SITE_URL}/${region}` }, { name: t.crumb, url }]),
          itemListJsonLd(t.hub.h1, url, picks.map((l, i) => ({ name: l.title, url: `${SITE_URL}/${region}/product/${l.id}`, image: l.imageUrl, position: i + 1 }))),
          faqJsonLd(faq)!,
        ]}
      >
        {alternates()}
      </SeoHead>
      <Layout region={region}>
        <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">{t.hub.h1}</h1>
        <p className="mt-3 max-w-3xl text-lg">{t.hub.intro}</p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {kinds.map((k, i) => <KindCard key={k.kind} region={region} data={k} closest={closest[i]} />)}
        </div>
        <p className="mt-3 text-xs text-[color:var(--shopli-warm-gray)]">{t.ui.affiliate}</p>

        <section className="mt-12">
          <H2>{t.ui.whichKind}</H2>
          <ul className="space-y-3">
            {DESK_ROBOT_KINDS.map((kind) => (
              <li key={kind} className="rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
                <Link href={deskRobotPath(region, kind)} className="font-bold underline">{t.kinds[kind].name}</Link>
                <p className="mt-1">{t.kinds[kind].fits}</p>
              </li>
            ))}
          </ul>
        </section>

        <Checks region={region} checks={t.checksBefore} />
        <Faq region={region} faq={faq} />
        <Sources region={region} keys={ALL_SOURCES} />
      </Layout>
    </>
  );
}

export function DeskRobotKindPage({ region, data, closest }: { region: string; data: DeskRobotKindData; closest: Closest | null }) {
  const { config, t, money, when, num, range } = useFormat(region);
  const k = t.kinds[data.kind];
  const url = `${SITE_URL}${deskRobotPath(region, data.kind)}`;
  const pick = data.listings.find((l) => l.id === data.topPickId) || null;
  const rest = data.listings.filter((l) => l.id !== data.topPickId);
  const r = range(data.listings);
  const faq = [...k.faq, ...(config.defaultShipTo === 'IL' && t.vatFaq ? [t.vatFaq] : [])];
  const sourceKeys = [...new Set([...k.facts.map((f) => f.source), ...KIND_EXTRA_SOURCES[data.kind]])];
  const sourceNo = (key: SourceKey) => sourceKeys.indexOf(key) + 1;
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/ai-desk-robots/${data.kind}`}
        canonical={url}
        hreflang={false}
        noindex={!data.listings.length}
        title={k.title}
        description={k.description}
        image={pick?.imageUrl || data.listings[0]?.imageUrl}
        jsonLd={[
          breadcrumbJsonLd([
            { name: 'Shopli', url: `${SITE_URL}/${region}` },
            { name: t.crumb, url: `${SITE_URL}${deskRobotPath(region)}` },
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
          <Link href={deskRobotPath(region)} className="underline">{t.crumb}</Link>
        </nav>
        <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">{k.h1}</h1>
        <p className="mt-3 max-w-3xl text-lg">{k.intro}{r ? ` ${t.ui.todayRange(r)}` : ''}</p>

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
              {pick.reported && <p className="rounded-xl border border-[color:var(--shopli-line)] p-2 text-sm">{t.ui.privacyNote}</p>}
              <BuyButton listing={pick} placement={`desk_robot_pick_${data.kind}`} label={t.ui.buy} />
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
                      <blockquote className="m-0 rounded-xl bg-[color:var(--shopli-cream)] p-2 text-sm"><p className="text-xs font-bold">{t.ui.fromBuyers}</p><p>{l.reviews.complaint}</p></blockquote>
                    )}
                    {l.reported && <p className="text-sm">{t.ui.privacyNote}</p>}
                    <div className="mt-auto"><BuyButton listing={l} placement={`desk_robot_list_${data.kind}`} label={t.ui.buy} /></div>
                  </article>
                </Reveal>
              ))}
            </div>
          </section>
        )}
        {data.listings.length > 0 && <p className="mt-4 max-w-3xl text-sm"><strong>{t.ui.how}</strong> {t.ui.howBody}</p>}

        <section className="mt-12 max-w-3xl">
          <H2>{t.ui.whatItDoes}</H2>
          <ul className="space-y-3">
            {k.facts.map((f) => (
              <li key={f.text} className="rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
                {f.text} <a href={`#src-${f.source}`} className="align-super text-xs underline">[{sourceNo(f.source)}]</a>
              </li>
            ))}
          </ul>
        </section>

        <Checks region={region} checks={k.checks} />
        <Faq region={region} faq={faq} />

        <section className="mt-12">
          <H2>{t.ui.otherKinds}</H2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {DESK_ROBOT_KINDS.filter((x) => x !== data.kind).map((x) => (
              <li key={x}>
                <Link href={deskRobotPath(region, x)} className="block rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4 hover:shadow-[var(--shopli-shadow)]">
                  <strong className="block">{t.kinds[x].name}</strong>
                  {t.kinds[x].short}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <Sources region={region} keys={sourceKeys} />
      </Layout>
    </>
  );
}
