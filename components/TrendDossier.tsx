import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { trackRails } from '../lib/rail-beacon';
import { photoCopy } from '../lib/photo-copy';
import PhotoButton from './PhotoButton';
import Reveal from './Reveal';
import SeoHead from './SeoHead';
import { PopcornPage as TrendLayout } from './PopcornPage';
import { getRegion, type RegionCode } from '../lib/regions';
import { SITE_URL, breadcrumbJsonLd, faqJsonLd, itemListJsonLd } from '../lib/seo';
import { productImage, cdnImage } from '../lib/img';
import { TIME_ZONES } from '../lib/popcorn-copy';
import { headlineTitle } from '../lib/titles';
import { sparklineSegments } from '../lib/verdict';
import { earlyCopy } from '../lib/early-copy';
import { trendCopy, trendHubDescription } from '../lib/trend-page-copy';
import RailCard from './RailCard';
import ThemeTiles from './ThemeTiles';
import { themeCopy } from '../lib/trend-theme-copy';
import type { ThemeTile } from '../lib/trend-themes';
import { hubFallbackCopy, type HubFallback } from '../lib/starter-deals';
import type { HomeCard } from '../lib/home-markdown';
import { MIN_RATE_DAYS, pageFacts, rateShown, trendBuyHref, type TrendListing, type TrendPageBody, type TrendPageStatus } from '../lib/trend-page';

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

export default function TrendDossier({ region, slug, status, body, others }: { region: string; slug: string; status: TrendPageStatus; body: TrendPageBody; others: TrendLink[] }) {
  const { config, money, when, num } = useFormat(region);
  const t = trendCopy(config.lang);
  const url = `${SITE_URL}${trendPath(region, slug)}`;
  const facts = pageFacts(body);
  const top = facts.top;
  const checked = when(body.checkedAt);
  const rated = body.listings.some(rateShown);
  const faq = [
    { question: t.faq.costQ(body.name), answer: t.faq.costA(headlineTitle(facts.cheapest?.title ?? body.name), money(facts.min), money(facts.max), checked) },
    ...(facts.bestSeller ? [{ question: t.faq.bestQ(body.name), answer: t.faq.bestA(headlineTitle(facts.bestSeller.title), num(facts.bestSeller.perDay)) }]
      : facts.mostOrdered ? [{ question: t.faq.mostQ(body.name), answer: t.faq.mostA(headlineTitle(facts.mostOrdered.title), num(facts.mostOrdered.volume), money(facts.mostOrdered.price)) }] : []),
  ];
  const rest = body.listings.filter((l) => l.id !== body.topPickId);
  const chartDays = body.priceHistory.length;
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/trend/${slug}`}
        canonical={url}
        hreflang={false}
        noindex={status !== 'live'}
        title={(rated ? t.title : t.titleNew)(body.name, config.currency)}
        description={(rated ? t.description : t.descriptionNew)(body.name, facts.count, config.currency)}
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
        <header className="grid items-center gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
              {t.h1(body.name).split(' ').map((w, i) => (
                <span key={i}><span className="pop-word" style={{ animationDelay: `${i * 90}ms` }}>{w}</span>{' '}</span>
              ))}
            </h1>
            <p className="mt-3 text-lg">{t.intro(facts.count)}</p>
            {top && <a href="#pick" className="mt-4 inline-flex min-h-12 items-center rounded-xl bg-[color:var(--shopli-ink)] px-6 text-lg font-bold text-white">{t.toPick}</a>}
          </div>
          {top && (
            <img {...productImage(top.imageUrl, 420, '(min-width: 768px) 360px, 100vw')} loading="eager" alt={top.title} className="pop-tilt aspect-square w-full max-w-[360px] justify-self-center rounded-[2rem] border-4 border-[color:var(--shopli-ink)] object-cover shadow-[var(--shopli-shadow-hover)]" />
          )}
        </header>

        {top && (
          <section id="pick" className="mt-12 scroll-mt-24">
            <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{t.pickTitle}</h2></Reveal>
            <article
              className="product-card grid gap-5 rounded-3xl border-2 border-[color:var(--shopli-ink)] bg-white p-4 shadow-[var(--shopli-shadow)] sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
              data-product-id={top.id}
              data-product-title={top.title}
              data-price={top.price}
              data-currency={top.currency}
              data-region={region}
              data-category={`trend-${slug}`}
            >
              <figure className="m-0">
                {top.videoUrl ? (
                  <video src={top.videoUrl} poster={cdnImage(top.imageUrl, 480)} controls muted playsInline preload="none" className="aspect-square w-full rounded-2xl bg-black object-cover" aria-label={t.sellerVideo} />
                ) : (
                  <PhotoButton photos={[top.imageUrl]} region={region} place="guide_product">
                    <img {...productImage(top.imageUrl, 480, '(min-width: 768px) 420px, 100vw')} alt={top.title} className="aspect-square w-full rounded-2xl object-cover" />
                  </PhotoButton>
                )}
                <figcaption className="mt-1 text-xs text-[color:var(--shopli-warm-gray)]">{top.videoUrl ? t.sellerVideo : t.sellerPhoto}</figcaption>
              </figure>
              <div className="flex flex-col gap-4">
                <h3 className="text-lg font-bold">{top.title}</h3>
                <p className="text-sm">{t.pickWhy} <Link href={`${trendPath(region)}#how`} className="underline">{t.faq.pickQ}</Link></p>
                <p className="text-4xl font-extrabold">{money(top.price)} <span className="text-sm font-normal text-[color:var(--shopli-warm-gray)]">{t.beforeShipping}</span></p>
                <ul className="space-y-1 font-semibold">
                  <li>{t.checkedAt(checked)}</li>
                  {rateShown(top) && <li>{t.perDay(num(top.perDay!))}</li>}
                  {top.volume > 0 && <li>{t.orders(num(top.volume))}</li>}
                  {top.reviews && <li>{t.rating(top.reviews.averageStars.toFixed(1), top.reviews.ratingCount)}</li>}
                </ul>
                {top.reviews && <Histogram h={top.reviews.histogram} total={top.reviews.ratingCount} label={t.buyersSay} />}
                <BuyButton listing={top} placement="trend_pick" label={t.buy} />
                <Link href={`/${region}/product/${top.id}`} className="text-center font-semibold underline">{t.seePage}</Link>
                <p className="text-xs text-[color:var(--shopli-warm-gray)]">{t.affiliate}</p>
              </div>
            </article>
          </section>
        )}

        {top && (body.priceHistory.length >= 2 || body.ordersPerDay.length >= 3) && (
          <section className="mt-8 grid gap-4 md:grid-cols-2">
            <PriceChart history={body.priceHistory} priceNow={top.price} title={t.priceChart} note={t.chartNote(chartDays)} money={money} />
            <OrdersChart series={body.ordersPerDay} title={t.ordersChart} note={t.chartNote(body.ordersPerDay.length + 1)} />
          </section>
        )}

        <section className="mt-12">
          <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{t.compareTitle}</h2></Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((l, i) => (
              <Reveal key={l.id} delay={(i % 3) * 90} className="pop-reveal">
                <article
                  className="product-card flex h-full flex-col gap-3 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4"
                  data-product-id={l.id}
                  data-product-title={l.title}
                  data-price={l.price}
                  data-currency={l.currency}
                  data-region={region}
                  data-category={`trend-${slug}`}
                >
                  <Link href={`/${region}/product/${l.id}`}>
                    <img {...productImage(l.imageUrl, 320, '(min-width: 1024px) 300px, (min-width: 640px) 45vw, 100vw')} alt={l.title} className="aspect-square w-full rounded-xl object-cover" />
                    <h3 className="mt-2 line-clamp-2 font-semibold">{l.title}</h3>
                  </Link>
                  <dl className="grid grid-cols-3 gap-1 text-sm">
                    <div><dt className="text-xs text-[color:var(--shopli-warm-gray)]">{t.cols.price}</dt><dd className="font-bold">{money(l.price)}</dd></div>
                    {l.perDay != null && l.trackedDays >= MIN_RATE_DAYS
                      ? <div><dt className="text-xs text-[color:var(--shopli-warm-gray)]">{t.cols.perDay}</dt><dd className="font-bold">{num(l.perDay)}</dd></div>
                      : <div><dt className="text-xs text-[color:var(--shopli-warm-gray)]">{t.cols.orders}</dt><dd className="font-bold">{l.volume > 0 ? num(l.volume) : '–'}</dd></div>}
                    <div><dt className="text-xs text-[color:var(--shopli-warm-gray)]">{t.cols.rating}</dt><dd className="font-bold">{l.reviews ? `${l.reviews.averageStars.toFixed(1)}★` : l.rating > 0 ? `${Math.round(l.rating)}%` : '–'}</dd></div>
                  </dl>
                  {(l.reviews?.praise || l.reviews?.complaint) && (
                    <div className="space-y-2 text-sm">
                      {l.reviews?.praise && <blockquote className="m-0 rounded-xl bg-[color:var(--shopli-cream)] p-2"><p className="text-xs font-bold">{t.praise}</p><p>{l.reviews.praise}</p></blockquote>}
                      {l.reviews?.complaint && <blockquote className="m-0 rounded-xl bg-[color:var(--shopli-cream)] p-2"><p className="text-xs font-bold">{t.complaint}</p><p>{l.reviews.complaint}</p></blockquote>}
                    </div>
                  )}
                  <div className="mt-auto"><BuyButton listing={l} placement="trend_list" label={t.buy} /></div>
                </article>
              </Reveal>
            ))}
          </div>
          <p className="mt-3 text-xs text-[color:var(--shopli-warm-gray)]">{t.affiliate}</p>
        </section>

        {top?.reviews && (top.reviews.praise || top.reviews.complaint || top.reviews.photos.length > 0) && (
          <section className="mt-12">
            <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{t.buyersSay}</h2></Reveal>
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

        <section className="mt-12 max-w-3xl">
          <Reveal className="pop-reveal"><h2 className="mb-4 text-2xl font-bold">{t.faqTitle}</h2></Reveal>
          {faq.map((f) => (
            <Reveal key={f.question} className="pop-reveal mb-3 rounded-2xl border border-[color:var(--shopli-line)] bg-white p-4">
              <h3 className="font-bold">{f.question}</h3>
              <p className="mt-1">{f.answer}</p>
            </Reveal>
          ))}
        </section>

        {others.length > 0 && (
          <section className="mt-12">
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
