import Link from 'next/link';
import Header from './Header';
import SeoHead from './SeoHead';
import ProductCard from './ProductCard';
import ShareBar from './ShareBar';
import type { RegionCode, RegionConfig } from '../lib/regions';
import { breadcrumbJsonLd, SITE_URL } from '../lib/seo';
import { MISPRICED_FROM, MISPRICED_UNTIL } from '../lib/verdict';
import { emptyReport, saleReportWithdrawn, INFLATED_LIMIT, REAL_DROP_MIN_PCT, RAISE_MIN_PCT, VISIBLE_CUT_PCT, type SaleReport } from '../lib/sale-report';
import {
  fmtSaleDay,
  fmtSaleMoney,
  SALE_REPORT_INDEXED_REGIONS,
  saleReportCopy,
  saleReportDays,
  saleReportJsonLd,
  saleReportPath,
} from '../lib/sale-report-copy';
import { addDays, DROP_MIN_RATING, isWeeklyRegion } from '../lib/weekly';

export interface SaleReportPageProps {
  region: RegionCode;
  config: RegionConfig;
  report: SaleReport | null;
}

const navy = { color: 'var(--shopli-navy)' } as const;
const gray = { color: 'var(--shopli-warm-gray)' } as const;

export default function SaleReportView({ region, config, report: loaded }: SaleReportPageProps) {
  const report = loaded || emptyReport(region);
  const c = saleReportCopy(config.lang);
  const rtl = config.direction === 'rtl';
  const locale = config.locale;
  const days = saleReportDays(locale);
  const ready = report.status !== 'waiting';
  const pageUrl = `${SITE_URL}/${region}${saleReportPath}`;
  const withdrawn = saleReportWithdrawn(region) ? { title: c.withdrawn.title, body: c.withdrawn.body(fmtSaleDay(MISPRICED_FROM, locale), fmtSaleDay(addDays(MISPRICED_UNTIL, -1), locale)) } : null;
  const description = withdrawn ? withdrawn.body : c.description(report);
  const indexed = (SALE_REPORT_INDEXED_REGIONS as readonly string[]).includes(region);
  const s = report.stats;
  const money = (n: number, currency: string) => fmtSaleMoney(n, currency, config.currency, locale);

  const jsonLd = [
    breadcrumbJsonLd([
      { name: c.home, url: `${SITE_URL}/${region}` },
      { name: c.breadcrumbBlog, url: `${SITE_URL}/${region}/blog` },
      { name: c.name, url: pageUrl },
    ]),
    ...(withdrawn ? [] : saleReportJsonLd({ report, copy: c, url: pageUrl, description, title: c.title.split(' | ')[0] })),
  ];

  const tiles: Array<[string, number, string]> = [
    [c.stat.judged, s.judged, 'var(--shopli-navy)'],
    [c.stat.real, s.real, '#047857'],
    [c.stat.inflated, s.inflated, '#b45309'],
    [c.stat.dearer, s.dearer, '#b91c1c'],
    [c.stat.flat, s.flat, 'var(--shopli-warm-gray)'],
  ];

  return (
    <>
      <SeoHead
        region={region}
        path={saleReportPath}
        title={c.title}
        description={description}
        ogType="article"
        noindex={Boolean(withdrawn) || (!ready && !indexed)}
        hreflang={indexed ? [...SALE_REPORT_INDEXED_REGIONS] : false}
        jsonLd={jsonLd}
      />
      <Header currentRegion={region} dir={config.direction} />
      <main
        className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16"
        dir={config.direction}
        style={{ fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}
      >
        <nav className="text-xs mb-4" style={gray}>
          <Link href={`/${region}/blog`} className="hover:underline">
            {c.breadcrumbBlog}
          </Link>
          {' / '}
          <span>{c.name}</span>
        </nav>

        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-700 mb-2">{c.eyebrow}</p>
          <h1 className="text-3xl md:text-4xl font-extrabold mb-3" style={navy}>
            {c.h1}
          </h1>
          <p className="text-base max-w-3xl" style={gray}>
            {c.lead}
          </p>
          <ShareBar title={c.h1} url={pageUrl} description={description} pageType="blog" region={region} locale={config.lang} rtl={rtl} googleFavorites className="mt-4" />
        </header>

        {!ready && (
          <section className="rounded-2xl border border-[#141414] bg-orange-50/60 p-5 sm:p-6 mb-10" aria-live="polite">
            <h2 className="text-lg font-bold mb-2" style={navy}>
              {withdrawn ? withdrawn.title : c.statusWaiting}
            </h2>
            <p className="text-[15px] leading-relaxed" style={navy}>
              {withdrawn ? withdrawn.body : c.waitingBody(s.baselined, days)}
            </p>
          </section>
        )}

        {ready && (
          <>
            <p className="text-xs mb-3" style={gray}>
              {report.status === 'final' ? c.statusFinal(fmtSaleDay(report.asOf!, locale)) : c.statusLive(fmtSaleDay(report.asOf!, locale), days)}
            </p>
            <section className="mb-10" aria-labelledby="sale-stats">
              <h2 id="sale-stats" className="text-2xl font-bold mb-4" style={navy}>
                {c.statsTitle}
              </h2>
              <ul className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
                {tiles.map(([label, n, color]) => (
                  <li key={label} className="rounded-xl border border-[#141414] bg-white p-3">
                    <b className="block text-3xl font-extrabold" style={{ color }}>
                      {n.toLocaleString(locale)}
                    </b>
                    <span className="text-xs" style={gray}>
                      {label}
                    </span>
                  </li>
                ))}
              </ul>
              <ul className="space-y-2 text-[15px] leading-relaxed" style={navy}>
                {c.summary(report).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </section>

            <section className="mb-12" aria-labelledby="sale-picks">
              <h2 id="sale-picks" className="text-2xl font-bold mb-1" style={navy}>
                {c.picksTitle}
              </h2>
              <p className="text-sm mb-5" style={gray}>
                {c.picksSub(REAL_DROP_MIN_PCT, DROP_MIN_RATING)}
              </p>
              {report.picks.length === 0 ? (
                <p className="text-sm rounded-xl border border-dashed border-gray-300 p-4" style={gray}>
                  {c.picksNone}
                </p>
              ) : (
                <ul className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {report.picks.map((p) => (
                    <li key={p.id}>
                      <ProductCard
                        product={{
                          id: p.id,
                          title: p.title,
                          price: p.sale,
                          currency: p.currency,
                          imageUrl: p.imageUrl,
                          rating: p.rating,
                          volume: p.volume,
                          affiliateLink: `https://www.aliexpress.com/item/${p.id}.html`,
                        }}
                        currencySymbol={config.currencySymbol}
                        rtl={rtl}
                        locale={config.lang}
                        region={region}
                        category="sale-report-picks"
                        compact
                        dealButton
                      />
                      <p className="text-xs mt-1 font-semibold text-emerald-700">
                        {c.pickLine(money(p.sale, p.currency), money(p.usual, p.currency), Math.abs(p.vsUsualPct))}
                      </p>
                      <p className="text-xs" style={gray}>
                        {c.pickDay(fmtSaleDay(p.saleDay, locale), Math.round(p.perDay))}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {report.inflated.length > 0 && (
              <section className="mb-12" aria-labelledby="sale-inflated">
                <h2 id="sale-inflated" className="text-2xl font-bold mb-1" style={navy}>
                  {c.inflatedTitle}
                </h2>
                <p className="text-sm mb-5" style={gray}>
                  {c.inflatedSub(RAISE_MIN_PCT, VISIBLE_CUT_PCT, REAL_DROP_MIN_PCT)}
                </p>
                <ul className="grid gap-3">
                  {report.inflated.slice(0, INFLATED_LIMIT).map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/${region}/product/${encodeURIComponent(p.id)}`}
                        className="flex gap-4 items-center bg-white rounded-xl border border-[#141414] p-3 hover:shadow-md transition-shadow"
                        data-track="sale-report-inflated"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.imageUrl} alt="" width={72} height={72} loading="lazy" className="w-[72px] h-[72px] object-cover rounded-lg flex-none" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold line-clamp-2" style={navy}>
                            {p.title}
                          </p>
                          <p className="text-sm mt-1" style={gray}>
                            {c.inflatedLine(money(p.usual, p.currency), money(p.runUp ?? p.usual, p.currency), money(p.sale, p.currency), fmtSaleDay(p.saleDay, locale))}
                          </p>
                          {p.risePct != null && (
                            <p className="text-xs mt-0.5 font-semibold text-amber-700">{c.inflatedRise(p.risePct)}</p>
                          )}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        <section className="rounded-2xl border border-[#141414] bg-white p-5 sm:p-6 mb-8" aria-labelledby="sale-method">
          <h2 id="sale-method" className="text-xl font-bold mb-3" style={navy}>
            {c.methodTitle}
          </h2>
          <ol className="list-decimal ps-5 space-y-2 text-[15px] leading-relaxed" style={navy}>
            {c.method(days).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
          <p className="text-sm mt-4" style={gray}>
            {c.limits}
          </p>
        </section>

        <p className="text-sm flex flex-wrap gap-x-6 gap-y-2">
          {isWeeklyRegion(region) && (
            <Link href={`/${region}/weekly`} className="text-orange-700 font-semibold hover:underline">
              {c.related.weekly}
            </Link>
          )}
          <Link href={`/${region}/trending`} className="text-orange-700 font-semibold hover:underline">
            {c.related.trending}
          </Link>
        </p>
      </main>
    </>
  );
}
