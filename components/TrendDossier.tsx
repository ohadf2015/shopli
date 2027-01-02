import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { trackRails } from '../lib/rail-beacon';
import { photoCopy } from '../lib/photo-copy';
import LandedCostBadge from './LandedCostBadge';
import PhotoButton from './PhotoButton';
import SeoHead from './SeoHead';
import { PopcornPage as TrendLayout } from './PopcornPage';
import { getRegion, type RegionCode } from '../lib/regions';
import { SITE_URL, breadcrumbJsonLd, faqJsonLd, itemListJsonLd } from '../lib/seo';
import { productImage, cdnImage } from '../lib/img';
import { TIME_ZONES } from '../lib/popcorn-copy';
import { headlineTitle } from '../lib/titles';
import { sparklineSegments, verdictLabel, verdictReason } from '../lib/verdict';
import { PDP_COPY } from '../lib/pdp-copy';
import { euDutyNote, EU_DUTY_SOURCE } from '../lib/eu-duty';
import { PARCEL_LINK_HE, parcelNoteHe } from '../lib/landed-guide';
import { anyJudged, barPosition, dutyShare, fairNow, sharedModel, type ListingCheck, type TrendView } from '../lib/trend-view';
import { earlyCopy } from '../lib/early-copy';
import { trendCopy, trendHubDescription } from '../lib/trend-page-copy';
import RailCard from './RailCard';
import ThemeTiles from './ThemeTiles';
import { themeCopy } from '../lib/trend-theme-copy';
import type { ThemeTile } from '../lib/trend-themes';
import { hubFallbackCopy, type HubFallback } from '../lib/starter-deals';
import type { HomeCard } from '../lib/home-markdown';
import { pageFacts, rateShown, trendBuyHref, type TrendListing, type TrendPageBody, type TrendPageStatus } from '../lib/trend-page';

export interface TrendLink {
  slug: string;
  name: string;
  imageUrl: string;
  /** Hub cards only: the price range of the page's listings and its best seller's daily rate, when shown on the page itself. */
  price?: { min: number; max: number };
  perDay?: number | null;
}

export const trendPath = (region: string, slug = '') => `/${region}/trend${slug ? `/${slug}` : ''}`;

function useFormat(region: string) {
  const config = getRegion(region);
  const locale = config.locale === 'en-EU' ? 'en-GB' : config.locale;
  const money = (n: number) => `${config.currencySymbol}${n.toFixed(2).replace(/\.00$/, '')}`;
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: TIME_ZONES[region] }).format(new Date(iso));
  const num = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: n < 10 ? 1 : 0 });
  return { config, money, when, num };
}

function BuyButton({ listing, placement, label }: { listing: TrendListing; placement: string; label: string }) {
  return (
    <a
      href={trendBuyHref(listing)}
      target="_blank"
      rel="sponsored nofollow noopener"
      data-cta={placement}
      className="pop-cta flex min-h-14 items-center justify-center rounded-2xl bg-[color:var(--shopli-orange)] px-4 text-lg font-extrabold text-[color:var(--shopli-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--shopli-ink)]"
    >
      {label}
    </a>
  );
}

function Histogram({ h, total, label }: { h: Record<1 | 2 | 3 | 4 | 5, number>; total: number; label: string }) {
  return (
    <div aria-label={label}>
      {([5, 4, 3, 2, 1] as const).map((s) => (
        <div key={s} className="flex items-center gap-2 text-xs">
          <span className="w-6">{s}★</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-[color:var(--shopli-line)]">
            <span className="pop-bar block h-full bg-[color:var(--shopli-orange)]" style={{ width: `${(100 * h[s]) / Math.max(total, 1)}%` }} />
          </span>
          <span className="w-8 text-end">{h[s]}</span>
        </div>
      ))}
    </div>
  );
}

function PriceChart({ history, priceNow, title, note, money }: { history: TrendPageBody['priceHistory']; priceNow: number; title: string; note: string; money: (n: number) => string }) {
  const W = 320;
  const H = 90;
  const pts = history.map((p) => ({ ...p, volume: 0 }));
  const { solid, gaps } = sparklineSegments(pts, priceNow, W, H);
  if (!solid.length) return null;
  const prices = history.map((p) => p.price);
  return (
    <figure className="m-0 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
      <figcaption className="mb-2 font-bold">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full" role="img" aria-label={`${title}: ${money(Math.min(...prices))} – ${money(Math.max(...prices))}`}>
        {gaps.map((g) => <polyline key={g} points={g} fill="none" stroke="currentColor" strokeDasharray="4 4" strokeWidth="2" className="text-[color:var(--shopli-warm-gray)]" />)}
        {solid.map((s) => <polyline key={s} points={s} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" className="text-[color:var(--shopli-ink)]" />)}
      </svg>
      <p className="mt-1 flex justify-between text-xs text-[color:var(--shopli-warm-gray)]"><span>{money(Math.min(...prices))}</span><span>{note}</span><span>{money(Math.max(...prices))}</span></p>
    </figure>
  );
}

function OrdersChart({ series, title, note }: { series: TrendPageBody['ordersPerDay']; title: string; note: string }) {
  if (series.length < 3) return null;
  const max = Math.max(...series.map((s) => s.units), 1);
  return (
    <figure className="m-0 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
      <figcaption className="mb-2 font-bold">{title}</figcaption>
      <div className="flex h-24 items-end gap-1" role="img" aria-label={`${title}: ${series.map((s) => `${s.day} ${s.units}`).join(', ')}`}>
        {series.slice(-21).map((s) => (
          <span key={s.day} title={`${s.day}: ${s.units}`} className="flex-1 rounded-t bg-[color:var(--shopli-orange)]" style={{ height: `${Math.max(4, (100 * s.units) / max)}%` }} />
        ))}
      </div>
      <p className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">{note}</p>
    </figure>
  );
}

const STAMP_TONE: Record<'good' | 'fair' | 'wait' | 'other', string> = {
  good: 'bg-[color:var(--shopli-drop)] text-white',
  fair: 'bg-[color:var(--shopli-ink)] text-white',
  wait: 'bg-[#FFD9B3] text-[color:var(--shopli-ink)]',
  other: 'bg-[color:var(--shopli-line)] text-[color:var(--shopli-ink)]',
};

/** Whether today's price is a good one, and the sentence that says why. */
function useCheck(region: string) {
  const { config, money, when } = useFormat(region);
  const t = trendCopy(config.lang);
  const old = PDP_COPY[config.lang].check;
  return ({ verdict: v, stale, priceDay }: ListingCheck) => {
    if (stale && v.kind !== 'mixed') return { tone: STAMP_TONE.other, label: old.old, why: v.median == null ? verdictReason({ ...v, kind: 'new' }, config.lang, money) : old.oldWhy(when(priceDay), money(v.median)) };
    const tone = STAMP_TONE[v.kind === 'good' || v.kind === 'fair' || v.kind === 'wait' ? v.kind : 'other'];
    const label = v.kind === 'wait' ? t.stampWait : v.kind === 'new' ? t.stampNew : verdictLabel(v.kind, config.lang);
    return { tone, label, why: verdictReason(v, config.lang, money) };
  };
}

const Stamp = ({ tone, label }: { tone: string; label: string }) => (
  <span className={`inline-block rounded-lg px-2.5 py-1 text-sm font-bold ${tone}`}>{label}</span>
);

/** Lowest to highest price we recorded, with the usual one and today's marked on it. */
function PriceBar({ check, price, region }: { check: ListingCheck; price: number; region: string }) {
  const { config, money } = useFormat(region);
  const t = trendCopy(config.lang);
  const { low, high, median: usual } = check.verdict;
  if (check.stale || low == null || high == null || usual == null || high <= low * 1.02) return null;
  return (
    <div>
      <div role="img" aria-label={t.bar(money(low), money(usual), money(price), money(high))} className="relative mx-2 my-2 h-2.5 rounded-full bg-[color:var(--shopli-line)]">
        <span className="absolute -top-1 h-[18px] w-1 rounded-sm bg-[color:var(--shopli-ink)]" style={{ insetInlineStart: `calc(${barPosition(low, high, usual)}% - 2px)` }} />
        <span className="absolute -top-1 h-[18px] w-[18px] rounded-full border-[3px] border-white bg-[color:var(--shopli-orange)] shadow-[0_0_0_1px_var(--shopli-ink)]" style={{ insetInlineStart: `calc(${barPosition(low, high, price)}% - 9px)` }} />
      </div>
      <p className="flex justify-between text-xs"><span>{t.barLow(money(low))}</span><span>{t.barHigh(money(high))}</span></p>
    </div>
  );
}

export default function TrendDossier({ region, slug, status, view, others }: { region: string; slug: string; status: TrendPageStatus; view: TrendView; others: TrendLink[] }) {
  const { config, money, when, num } = useFormat(region);
  const check = useCheck(region);
  const { body, checks } = view;
  const t = trendCopy(config.lang);
  const url = `${SITE_URL}${trendPath(region, slug)}`;
  const facts = pageFacts(body);
  const top = facts.top;
  const topCheck = top ? checks?.[top.id] : undefined;
  const judged = anyJudged(view);
  const checked = when(Object.values(checks ?? {}).map((c) => c.priceDay).sort()[0] ?? body.checkedAt);
  const faq = [
    { question: t.faq.costQ(body.name), answer: t.faq.costA(headlineTitle(facts.cheapest?.title ?? body.name), money(facts.min), money(facts.max), checked) },
    ...(facts.bestSeller ? [{ question: t.faq.bestQ(body.name), answer: t.faq.bestA(headlineTitle(facts.bestSeller.title), num(facts.bestSeller.perDay)) }]
      : facts.mostOrdered ? [{ question: t.faq.mostQ(body.name), answer: t.faq.mostA(headlineTitle(facts.mostOrdered.title), num(facts.mostOrdered.volume), money(facts.mostOrdered.price)) }] : []),
  ];
  const rest = body.listings.filter((l) => l.id !== body.topPickId);
  const sold = (l: TrendListing) => (l.rating > 0 && l.volume > 0 ? t.facts(Math.round(l.rating), num(l.volume), rateShown(l) ? num(l.perDay!) : null) : null);
  const why = fairNow(topCheck) ? t.whyFair : topCheck && !topCheck.stale && topCheck.verdict.kind === 'wait' ? t.whyWait : t.pickWhy;
  const model = sharedModel(body.listings);
  const duty = facts.cheapest && euDutyNote(region, config.lang, facts.cheapest.price);
  const share = duty && dutyShare(facts.min);
  const topSays = topCheck && check(topCheck);
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/trend/${slug}`}
        canonical={url}
        hreflang={false}
        noindex={status !== 'live'}
        title={(judged ? t.title : t.titleNew)(body.name, config.currency)}
        description={(judged ? t.description : t.descriptionNew)(body.name, facts.count, config.currency)}
        image={top?.imageUrl}
        jsonLd={[
          breadcrumbJsonLd([
            { name: 'Shopli', url: `${SITE_URL}/${region}` },
            { name: t.hubH1, url: `${SITE_URL}${trendPath(region)}` },
            { name: body.name, url },
          ]),
          itemListJsonLd(body.name, url, body.listings.map((l, i) => ({ name: l.title, url: `${SITE_URL}/${region}/product/${l.id}`, image: l.imageUrl, position: i + 1 }))),
          faqJsonLd(faq)!,
        ]}
      />
      <TrendLayout region={region}>
        <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">{top ? (fairNow(topCheck) ? t.h1 : t.h1Pick)(body.name) : body.name}</h1>

        {top && (
          <article
            id="pick"
            className="product-card mt-5 grid gap-4 rounded-3xl border-2 border-[color:var(--shopli-ink)] bg-white p-4 shadow-[var(--shopli-shadow)] sm:p-6 md:grid-cols-2 md:gap-6"
            data-product-id={top.id}
            data-product-title={top.title}
            data-price={top.price}
            data-currency={top.currency}
            data-region={region}
            data-category={`trend-${slug}`}
          >
            <figure className="m-0">
              {top.videoUrl ? (
                <video src={top.videoUrl} poster={cdnImage(top.imageUrl, 480)} controls muted playsInline preload="none" className="aspect-[16/11] w-full rounded-2xl bg-black object-cover md:aspect-square" aria-label={t.sellerVideo} />
              ) : (
                <PhotoButton photos={[top.imageUrl]} region={region} place="guide_product">
                  <img {...productImage(top.imageUrl, 480, '(min-width: 768px) 440px, 100vw')} loading="eager" alt={top.title} className="aspect-[16/11] w-full rounded-2xl object-cover md:aspect-square" />
                </PhotoButton>
              )}
              <figcaption className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">{top.videoUrl ? t.sellerVideo : t.sellerPhoto}</figcaption>
            </figure>
            <div className="flex flex-col gap-3">
              <h2 className="text-xl font-bold">{headlineTitle(top.title)}</h2>
              {topSays && <p className="m-0"><Stamp {...topSays} /></p>}
              <p className="text-4xl font-extrabold">{money(top.price)} <span className="text-sm font-normal text-[color:var(--shopli-warm-gray)]">{t.beforeShipping}</span></p>
              {region === 'il' && <LandedCostBadge price={top.price} currency={top.currency} />}
              {topSays && <p className="text-sm">{topSays.why}</p>}
              {topCheck && <PriceBar check={topCheck} price={top.price} region={region} />}
              {sold(top) && <p className="text-sm">{sold(top)}</p>}
              <BuyButton listing={top} placement="trend_pick" label={t.buy} />
              <p className="text-sm">{why} <Link href={`${trendPath(region)}#how`} className="underline">{t.faq.pickQ}</Link></p>
              <p className="text-sm">{t.checkedAt(when(topCheck?.priceDay ?? body.checkedAt))}. <Link href={`/${region}/product/${top.id}`} className="font-semibold underline">{t.seePage}</Link></p>
              <p className="text-xs text-[color:var(--shopli-warm-gray)]">{t.affiliate}</p>
            </div>
          </article>
        )}

        {rest.length > 0 && (
          <section className="mt-10">
            {checks && <h2 className="mb-1 text-2xl font-bold">{t.rowsTitle}</h2>}
            {judged && <p className="mb-4 text-sm">{t.barNote}</p>}
            <div className="grid gap-3 md:grid-cols-2">
              {rest.map((l) => {
                const c = checks?.[l.id];
                const says = c && check(c);
                return (
                  <article
                    key={l.id}
                    className="product-card flex flex-col gap-2 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-3.5"
                    data-product-id={l.id}
                    data-product-title={l.title}
                    data-price={l.price}
                    data-currency={l.currency}
                    data-region={region}
                    data-category={`trend-${slug}`}
                  >
                    <div className="flex items-start gap-3">
                      <Link href={`/${region}/product/${l.id}`} className="shrink-0">
                        <img {...productImage(l.imageUrl, 160, '80px')} loading="lazy" alt={l.title} className="h-20 w-20 rounded-xl object-cover" />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold leading-snug"><Link href={`/${region}/product/${l.id}`}>{headlineTitle(l.title)}</Link></h3>
                        {says && <p className="mt-2"><Stamp {...says} /></p>}
                      </div>
                      <p className="shrink-0 text-xl font-extrabold">{money(l.price)}</p>
                    </div>
                    {c && <PriceBar check={c} price={l.price} region={region} />}
                    {says && <p className="text-sm">{says.why}</p>}
                    {sold(l) && <p className="text-sm">{sold(l)}</p>}
                    <a href={trendBuyHref(l)} target="_blank" rel="sponsored nofollow noopener" data-cta="trend_list" className="mt-auto flex min-h-11 items-center justify-center rounded-xl border-2 border-[color:var(--shopli-ink)] px-4 font-bold">{t.buy}</a>
                  </article>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-[color:var(--shopli-warm-gray)]">{t.affiliate}</p>
          </section>
        )}

        <section className="mt-10 max-w-3xl">
          <h2 className="mb-3 text-2xl font-bold">{t.beforeTitle}</h2>
          <ul className="list-disc space-y-2 ps-5">
            {model && <li>{t.sameModel(model)}</li>}
            {duty && <li>{duty.note}{share ? ` ${t.dutyShare(money(facts.min), share)}` : ''} <a href={EU_DUTY_SOURCE} target="_blank" rel="noopener" className="underline">{duty.source}</a></li>}
            {region === 'il' && <li>{parcelNoteHe()} <Link href="/landed" className="underline">{PARCEL_LINK_HE}</Link></li>}
            <li>{t.checkout}</li>
            <li>{t.notTested}</li>
          </ul>
        </section>

        {top && (body.priceHistory.length >= 2 || body.ordersPerDay.length >= 3) && (
          <section className="mt-10 grid gap-4 md:grid-cols-2">
            <PriceChart history={body.priceHistory} priceNow={top.price} title={t.priceChart} note={t.chartNote(body.priceHistory.length)} money={money} />
            <OrdersChart series={body.ordersPerDay} title={t.ordersChart} note={t.chartNote(body.ordersPerDay.length + 1)} />
          </section>
        )}

        {top?.reviews && (
          <section className="mt-10">
            <h2 className="mb-4 text-2xl font-bold">{t.buyersSay}</h2>
            <p className="mb-2 font-semibold">{t.rating(top.reviews.averageStars.toFixed(1), top.reviews.ratingCount)}</p>
            <div className="mb-3 max-w-md"><Histogram h={top.reviews.histogram} total={top.reviews.ratingCount} label={t.buyersSay} /></div>
            {top.reviews.photos.length > 0 && (
              <div className="mb-3 grid grid-cols-4 gap-2">
                {top.reviews.photos.map((src, i, all) => (
                  <PhotoButton key={src} photos={all} at={i} region={region} place="guide_buyer" label={photoCopy(config.lang).open}>
                    <img src={cdnImage(src, 220)} alt="" loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                  </PhotoButton>
                ))}
              </div>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {top.reviews.praise && <blockquote className="m-0 rounded-2xl bg-[color:var(--shopli-cream)] p-3"><p className="text-xs font-bold">{t.praise}</p><p>{top.reviews.praise}</p></blockquote>}
              {top.reviews.complaint && <blockquote className="m-0 rounded-2xl bg-[color:var(--shopli-cream)] p-3"><p className="text-xs font-bold">{t.complaint}</p><p>{top.reviews.complaint}</p></blockquote>}
            </div>
          </section>
        )}

        <section className="mt-10 max-w-3xl">
          <h2 className="mb-4 text-2xl font-bold">{t.faqTitle}</h2>
          {faq.map((f) => (
            <div key={f.question} className="mb-3 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
              <h3 className="font-bold">{f.question}</h3>
              <p className="mt-1">{f.answer}</p>
            </div>
          ))}
        </section>

        {others.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 text-2xl font-bold">{t.more}</h2>
            <TrendGrid region={region} links={others} />
          </section>
        )}
      </TrendLayout>
    </>
  );
}

export function TrendGrid({ region, links }: { region: string; links: TrendLink[] }) {
  const { config, money, num } = useFormat(region);
  const cols = trendCopy(config.lang).cols;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {links.map((o) => (
        <li key={o.slug}>
          <Link href={trendPath(region, o.slug)} className="block rounded-2xl border border-[color:var(--shopli-line)] bg-white p-3 font-bold hover:shadow-[var(--shopli-shadow)]">
            {o.imageUrl && <img {...productImage(o.imageUrl, 240, '(min-width: 1024px) 220px, 45vw')} alt="" className="mb-2 aspect-square w-full rounded-xl object-cover" />}
            {o.name}
            {o.price && (
              <span className="mt-1 block text-sm font-normal">
                {cols.price}: <span className="price-mono">{o.price.min === o.price.max ? money(o.price.min) : `${money(o.price.min)} – ${money(o.price.max)}`}</span>
              </span>
            )}
            {o.perDay != null && o.perDay > 0 && (
              <span className="block text-sm font-normal">{cols.perDay}: {num(o.perDay)}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TrendHub({ region, links, themes = [], early = false, fallback = null }: { region: string; links: TrendLink[]; themes?: ThemeTile[]; early?: boolean; fallback?: { mode: HubFallback; cards: HomeCard[] } | null }) {
  const config = getRegion(region);
  const t = trendCopy(config.lang);
  const fb = hubFallbackCopy(config.lang || 'en', fallback?.mode ?? 'empty');
  // The words describe what is listed: trend pages, or the products standing in for them.
  const c = links.length ? { title: t.hubTitle, description: trendHubDescription(config.lang || 'en', links.map((l) => l.name), config.currency), h1: t.hubH1, intro: t.hubIntro } : fb;
  const cards = links.length ? [] : fallback?.cards ?? [];
  const url = `${SITE_URL}${trendPath(region)}`;
  const cardsRef = useRef<HTMLUListElement>(null);
  useEffect(() => (cardsRef.current ? trackRails(cardsRef.current, region) : undefined), [region, cards.length]);
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/trend"
        canonical={url}
        hreflang={false}
        noindex={links.length < 3}
        title={c.title}
        description={c.description}
        jsonLd={[
          breadcrumbJsonLd([{ name: 'Shopli', url: `${SITE_URL}/${region}` }, { name: c.h1, url }]),
          itemListJsonLd(c.h1, url, links.map((l, i) => ({ name: l.name, url: `${SITE_URL}${trendPath(region, l.slug)}`, image: l.imageUrl, position: i + 1 }))),
        ]}
      />
      <TrendLayout region={region}>
        <h1 className="text-4xl font-extrabold sm:text-5xl">{c.h1}</h1>
        <p className="mt-3 max-w-2xl text-lg">{c.intro}</p>
        <ThemeTiles region={region} tiles={themes} heading={themeCopy(config.lang).hubTitle} className="mt-6" />
        {early && <p className="mt-3"><Link href={`/${region}/early`} className="font-semibold underline">{earlyCopy(config.lang).link}</Link></p>}
        {links.length > 0 && <div className="mt-8"><TrendGrid region={region} links={links} /></div>}
        {links.length > 0 && (
          <section id="how" className="mt-12 max-w-3xl scroll-mt-24 space-y-4">
            <div><h2 className="font-bold">{t.faq.pickQ}</h2><p className="mt-1">{t.faq.pickA}</p></div>
            <div><h2 className="font-bold">{t.faq.sellQ}</h2><p className="mt-1">{t.faq.sellA}</p></div>
          </section>
        )}
        {cards.length > 0 && (
          <ul ref={cardsRef} className="mt-8 grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-4">
            {cards.map((card) => (
              <li key={card.productId}>
                <RailCard c={card} region={region} sym={config.currencySymbol} rtl={config.direction === 'rtl'} rail="trend_risers" buy />
              </li>
            ))}
          </ul>
        )}
        {!links.length && (
          <p className="mt-6">
            <Link href={`/${region}/trending`} className="font-semibold underline">{fb.all}</Link>
          </p>
        )}
      </TrendLayout>
    </>
  );
}
