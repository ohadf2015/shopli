import Link from 'next/link';
import { useEffect, useState } from 'react';
import Icon from './icons';
import Reveal from './Reveal';
import SeoHead from './SeoHead';
import { PopcornPage as TrendLayout } from './PopcornPage';
import { trackConversion } from '../lib/analytics';
import type { EarlyStage } from '../lib/early';
import { earlyCopy, type EarlyCopy } from '../lib/early-copy';
import type { EarlyCard } from '../lib/early-view';
import { productImage } from '../lib/img';
import { railBuyHref } from '../lib/out-link';
import { getRegion, type RegionCode } from '../lib/regions';
import { SITE_URL, breadcrumbJsonLd, itemListJsonLd } from '../lib/seo';
import { TREND_REGIONS } from '../lib/trend-page';

const LIVE: EarlyStage[] = ['rising', 'new', 'watching'];
const DONE: EarlyStage[] = ['hit', 'faded'];
type Call = { yes: boolean; day: string; views: number };
const callKey = (term: string) => `shopli_early_${term}`;
function readCall(term: string): Call | null {
  try { return JSON.parse(localStorage.getItem(callKey(term)) || 'null'); } catch { return null; }
}

function useFormat(region: string) {
  const c = getRegion(region);
  const locale = c.locale === 'en-EU' ? 'en-GB' : c.locale;
  return {
    num: (n: number) => n.toLocaleString(locale, { maximumFractionDigits: n < 10 ? 1 : 0 }),
    short: (n: number) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n),
    day: (iso: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)),
    money: (n: number) => `${c.currencySymbol}${n.toFixed(2).replace(/\.00$/, '')}`,
  };
}

function Spark({ history, label }: { history: EarlyCard['history']; label: string }) {
  if (history.length < 4) return null;
  const max = Math.max(...history.map((h) => h.views), 1);
  const pts = history.map((h, i) => `${((i / (history.length - 1)) * 200).toFixed(1)},${(38 - (h.views / max) * 34).toFixed(1)}`).join(' ');
  return (
    <svg viewBox="0 0 200 40" role="img" aria-label={label} preserveAspectRatio="none" className="my-1 h-9 w-full [direction:ltr]">
      <polyline points={pts} fill="none" stroke="var(--shopli-orange)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function Signal({ label, value, up, children }: { label: string; value: string; up: boolean | null; children?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-2 border-t border-[color:var(--shopli-line)] py-2 text-sm">
      <dt className="text-[color:var(--shopli-warm-gray)]">{label}</dt>
      <dd className="m-0 font-semibold">
        <span className={up ? 'inline-flex items-center gap-1 text-[color:var(--shopli-drop)]' : ''}>
          {up && <Icon name="trending-up" size={16} />}
          {value}
        </span>
        {children}
      </dd>
    </div>
  );
}

function YourCall({ card, region, t }: { card: EarlyCard; region: string; t: EarlyCopy }) {
  const f = useFormat(region);
  const [call, setCall] = useState<Call | null>(null);
  useEffect(() => setCall(readCall(card.term)), [card.term]);
  const choose = (yes: boolean) => {
    const c = { yes, day: new Date().toISOString().slice(0, 10), views: card.clipViews };
    try { localStorage.setItem(callKey(card.term), JSON.stringify(c)); } catch { /* the answer still shows for this visit */ }
    setCall(c);
    trackConversion('early_find_vote', { term: card.term, vote: yes ? 'yes' : 'no', stage: card.stage, region });
  };
  return (
    <div className="mt-3 min-h-11 text-sm" aria-live="polite">
      {call ? (
        <p>{t.youSaid(call.yes, f.day(call.day))} {call.views !== card.clipViews ? t.sinceThen(f.short(call.views), f.short(card.clipViews)) : t.nothingYet}</p>
      ) : (
        <div className="flex items-center gap-2">
          <span className="me-auto font-semibold">{t.ask}</span>
          {[true, false].map((yes) => (
            <button
              key={String(yes)}
              type="button"
              onClick={() => choose(yes)}
              aria-label={`${yes ? t.yes : t.no}: ${card.name}`}
              className="min-h-11 min-w-16 rounded-xl border border-[color:var(--shopli-line-strong)] bg-white px-4 font-bold hover:border-[color:var(--shopli-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {yes ? t.yes : t.no}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FindCard({ card, region, t, eager }: { card: EarlyCard; region: string; t: EarlyCopy; eager: boolean }) {
  const f = useFormat(region);
  const href = card.trendSlug ? `/${region}/trend/${card.trendSlug}` : `/${region}/product/${card.productId}`;
  return (
    <article
      id={card.term.replace(/ /g, '-')}
      data-product-id={card.productId}
      data-region={region}
      className="flex h-full flex-col overflow-hidden rounded-3xl border border-[color:var(--shopli-line)] bg-[color:var(--shopli-warm-card)] shadow-[var(--shopli-shadow)]"
    >
      <Link href={href} tabIndex={-1} aria-hidden="true" className="grid aspect-[3/2] min-h-0 grid-cols-3 grid-rows-2 gap-px overflow-hidden bg-[color:var(--shopli-line)]">
        {card.images.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            {...productImage(src, i ? 160 : 320)}
            loading={eager && !i ? 'eager' : 'lazy'}
            alt=""
            className={`h-full min-h-0 w-full bg-white object-cover ${i === 0 ? (card.images.length > 1 ? 'col-span-2 row-span-2' : 'col-span-3 row-span-2') : card.images.length === 2 ? 'row-span-2' : ''}`}
          />
        ))}
      </Link>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-xl font-extrabold leading-tight"><Link href={href}>{card.name}</Link></h3>
          <span className="shrink-0 font-bold">{t.from(f.money(card.price))}</span>
        </div>
        <p className="mt-2 text-[0.95rem] leading-relaxed">{card.what}</p>
        <p className="mt-2 text-xs text-[color:var(--shopli-warm-gray)]">{t.since(f.day(card.foundOn))}. {t.sites(card.sites)}.</p>
        <dl className="mb-0 mt-3">
          <Signal label={t.labels.clips} up={card.signals.clips} value={card.clips ? t.clips(f.num(card.clips), f.short(card.clipViews)) : t.noClips}>
            <Spark history={card.history} label={t.chart} />
            {card.topClip && <a href={card.topClip} target="_blank" rel="noopener nofollow" data-cta="early_clip" className="block font-normal underline">{t.watch}</a>}
          </Signal>
          <Signal label={t.labels.orders} up={card.signals.orders} value={card.perDay ? t.perDay(f.num(card.perDay)) : t.orders(f.num(card.orders))} />
          <Signal label={t.labels.search} up={card.signals.search} value={card.signals.search == null ? t.searchNone : card.signals.search ? t.searchUp : t.searchFlat} />
        </dl>
        <div className="mt-auto pt-3">
          <a
            href={railBuyHref(card.productId, region)}
            target="_blank"
            rel="sponsored nofollow noopener"
            data-cta="early_buy"
            data-pid={card.productId}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[color:var(--shopli-orange)] px-4 font-extrabold text-[color:var(--shopli-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {t.buy}
            <Icon name="external" size={16} rtl={getRegion(region).direction === 'rtl'} />
          </a>
          <Link href={href} className="mt-2 flex min-h-11 items-center justify-center text-sm font-semibold underline">{card.trendSlug ? t.trendPage : t.details}</Link>
          {LIVE.includes(card.stage) && <YourCall card={card} region={region} t={t} />}
        </div>
      </div>
    </article>
  );
}

function Stage({ stage, cards, region, t, first, level = 2 }: { stage: EarlyStage; cards: EarlyCard[]; region: string; t: EarlyCopy; first: boolean; level?: 2 | 3 }) {
  if (!cards.length) return null;
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <section className="mt-10" aria-labelledby={`stage-${stage}`}>
      <H id={`stage-${stage}`} className="text-2xl font-extrabold">{t.stage[stage].name}</H>
      <p className="mt-1 text-[color:var(--shopli-warm-gray)]">{t.stage[stage].note}</p>
      <ul className="mt-4 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c, i) => (
          <li key={c.term}><Reveal className="h-full"><FindCard card={c} region={region} t={t} eager={first && i < 3} /></Reveal></li>
        ))}
      </ul>
    </section>
  );
}

export default function EarlyBoard({ region, cards, indexed }: { region: string; cards: EarlyCard[]; indexed: boolean }) {
  const config = getRegion(region);
  const t = earlyCopy(config.lang);
  const url = `${SITE_URL}/${region}/early`;
  const of = (s: EarlyStage) => cards.filter((c) => c.stage === s);
  const live = LIVE.filter((s) => of(s).length);
  const done = DONE.filter((s) => of(s).length);
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/early"
        canonical={url}
        hreflang={TREND_REGIONS}
        noindex={!indexed}
        title={t.title}
        description={t.description}
        jsonLd={[
          breadcrumbJsonLd([{ name: 'Shopli', url: `${SITE_URL}/${region}` }, { name: t.h1, url }]),
          itemListJsonLd(t.h1, url, cards.map((c, i) => ({ name: c.name, url: `${url}#${c.term.replace(/ /g, '-')}`, image: c.images[0], position: i + 1 }))),
        ]}
      />
      <TrendLayout region={region}>
        <h1 className="text-4xl font-extrabold sm:text-5xl">{t.h1}</h1>
        <p className="mt-3 max-w-2xl text-lg">{t.intro}</p>
        {live.map((s, i) => <Stage key={s} stage={s} cards={of(s)} region={region} t={t} first={!i} />)}
        {done.length > 0 && (
          <div className="mt-14 border-t border-[color:var(--shopli-line)] pt-8">
            <h2 className="text-2xl font-extrabold">{t.record}</h2>
            <p className="mt-1 max-w-2xl">{t.recordLine(cards.length, of('hit').length, of('faded').length)}</p>
            {done.map((s) => <Stage key={s} stage={s} cards={of(s)} region={region} t={t} first={false} level={3} />)}
          </div>
        )}
        <section className="mt-14 max-w-2xl">
          <h2 className="text-xl font-extrabold">{t.howTitle}</h2>
          <p className="mt-2 leading-relaxed">{t.how}</p>
          <p className="mt-3 text-sm text-[color:var(--shopli-warm-gray)]">{t.affiliate}</p>
        </section>
      </TrendLayout>
    </>
  );
}
