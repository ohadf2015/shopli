import { useEffect, useState, type CSSProperties } from 'react';
import { GetServerSideProps } from 'next';
import Header from '../../components/Header';
import Icon, { type IconName } from '../../components/icons';
import ProductCard from '../../components/ProductCard';
import Reveal from '../../components/Reveal';
import SeoHead from '../../components/SeoHead';
import { getRegion, isValidRegion, type RegionCode, type RegionConfig } from '../../lib/regions';
import { breadcrumbJsonLd, getPageUrl, itemListJsonLd } from '../../lib/seo';
import { loadSalesPage, type SaleView, type SalesPageData } from '../../lib/campaign-live';
import { salesCopy, saleDate, saleName } from '../../lib/sales-copy';
import { salesCacheControl, type PoolKind } from '../../lib/campaigns';
import { cacheIfNotEmpty } from '../../lib/cache';
import { tagged } from '../../lib/call-source';

interface SalesPageProps extends SalesPageData {
  region: RegionCode;
  config: RegionConfig;
  nowMs: number;
}

const POOL_ICON: Record<PoolKind, IconName> = { bestsellers: 'fire', bigsave: 'percent', brands: 'star' };

function useNow(serverNow: number): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function Countdown({ targetMs, now, label, units }: { targetMs: number; now: number; label: string; units: string[] }) {
  const left = Math.max(0, Math.floor((targetMs - now) / 1000));
  const parts = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  const shown = parts[0] > 0 ? [0, 1, 2] : [1, 2, 3];
  return (
    <div className="sale-countdown" role="timer" aria-label={label}>
      <span className="sale-countdown-label"><Icon name="clock" size={16} />{label}</span>
      <div className="sale-countdown-boxes" dir="ltr">
        {shown.map((i) => (
          <div key={i} className="sale-countdown-box">
            <span key={parts[i]} className="sale-countdown-num">{String(parts[i]).padStart(2, '0')}</span>
            <span className="sale-countdown-unit">{units[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SaleBlock({ sale, region, config, now, next }: { sale: SaleView; region: RegionCode; config: RegionConfig; now: number; next: SalesPageData['next'] }) {
  const copy = salesCopy(config.lang);
  const rtl = config.direction === 'rtl';
  const [tab, setTab] = useState<PoolKind>(sale.pools[0].kind);
  const ended = now >= sale.endMs;

  useEffect(() => {
    if (!ended) return;
    const key = `sale-reload-${sale.endMs}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { /* storage blocked: still reload once */ }
    const t = setTimeout(() => window.location.reload(), 2500);
    return () => clearTimeout(t);
  }, [ended, sale.endMs]);

  return (
    <section className="mb-12">
      <div className="sale-hero">
        <div className="sale-hero-glow" aria-hidden="true" />
        <div className="sale-hero-grid">
          <div>
            <span className="sale-live-chip"><span className="sale-live-dot" aria-hidden="true" />{copy.live}</span>
            <h1 className="sale-hero-title">{saleName(sale.name, config.lang)}</h1>
            <p className="sale-hero-sub">{copy.subtitle}</p>
          </div>
          {ended
            ? <p className="sale-hero-ended">{copy.ended}</p>
            : <Countdown targetMs={sale.endMs} now={now} label={copy.endsIn} units={copy.units} />}
        </div>
        {next && (
          <p className="sale-next-chip">
            <Icon name="flash" size={14} />
            {copy.nextUp(saleName(next.name, config.lang), saleDate(next.startMs, config.locale))}
          </p>
        )}
      </div>

      {sale.pools.length > 1 && (
        <div className="sale-tabs" role="tablist" aria-label={saleName(sale.name, config.lang)}>
          {sale.pools.map((pool) => (
            <button
              key={pool.kind}
              type="button"
              role="tab"
              id={`tab-${pool.kind}`}
              aria-selected={tab === pool.kind}
              aria-controls={`pool-${pool.kind}`}
              className="sale-tab"
              onClick={() => setTab(pool.kind)}
            >
              <Icon name={POOL_ICON[pool.kind]} size={16} />
              {copy.pools[pool.kind]}
            </button>
          ))}
        </div>
      )}

      {sale.pools.map((pool) => (
        <div
          key={pool.kind}
          id={`pool-${pool.kind}`}
          role={sale.pools.length > 1 ? 'tabpanel' : undefined}
          aria-labelledby={sale.pools.length > 1 ? `tab-${pool.kind}` : undefined}
          hidden={sale.pools.length > 1 && tab !== pool.kind}
          className={sale.pools.length > 1 && tab !== pool.kind ? 'hidden' : 'sale-panel grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4'}
        >
          {pool.products.map((p, i) => (
            <Reveal key={p.id} delay={(i % 4) * 70} className="h-full">
              <div id={`p-${p.id}`} className="sale-card h-full" style={{ '--i': i % 8 } as CSSProperties}>
                <ProductCard
                  product={p}
                  currencySymbol={config.currencySymbol}
                  rtl={rtl}
                  locale={config.lang}
                  region={region}
                  category={`sale:${pool.kind}`}
                  className="h-full"
                  directAffiliate
                />
              </div>
            </Reveal>
          ))}
        </div>
      ))}
    </section>
  );
}

export default function SalesPage({ region, config, active, next, nowMs }: SalesPageProps) {
  const copy = salesCopy(config.lang);
  const rtl = config.direction === 'rtl';
  const now = useNow(nowMs);
  const lead = active[0];
  const leadName = lead ? saleName(lead.name, config.lang) : '';
  const pageUrl = getPageUrl(region, '/sales');

  const products = active.flatMap((s) => s.pools.flatMap((p) => p.products));
  const jsonLd = [
    breadcrumbJsonLd([
      { name: 'Shopli', url: getPageUrl(region) },
      { name: lead ? leadName : copy.idleTitle.split(' | ')[0], url: pageUrl },
    ]),
    ...(products.length
      ? [itemListJsonLd(leadName, pageUrl, products.map((p) => ({ name: p.title, url: `${pageUrl}#p-${p.id}`, image: p.imageUrl })))]
      : []),
  ];

  return (
    <>
      <SeoHead
        region={region}
        path="/sales"
        title={lead ? copy.title(leadName) : copy.idleTitle}
        description={lead ? copy.description(leadName) : copy.idleDescription}
        jsonLd={jsonLd}
        noindex={active.length === 0}
      />
      <Header currentRegion={region} dir={config.direction} />
      <main
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-16"
        dir={config.direction}
        style={{ fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}
      >
        {active.map((sale) => (
          <SaleBlock key={sale.name} sale={sale} region={region} config={config} now={now} next={sale === lead ? next : null} />
        ))}

        {active.length === 0 && (
          <section className="sale-hero sale-hero-idle">
            <div className="sale-hero-glow" aria-hidden="true" />
            <h1 className="sale-hero-title">{next ? saleName(next.name, config.lang) : copy.idle}</h1>
            {next && <p className="sale-hero-sub">{`${copy.idle} ${copy.idleNext(saleDate(next.startMs, config.locale))}`}</p>}
            {next && <Countdown targetMs={next.startMs} now={now} label={copy.startsIn} units={copy.units} />}
            <a href={`/deals?region=${region}`} className="sale-idle-cta">
              {copy.toDeals}
              <Icon name={rtl ? 'arrow-left' : 'arrow-right'} size={16} />
            </a>
          </section>
        )}
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = tagged('deals', async ({ params, res }) => {
  const region = String(params?.region || '');
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const nowMs = Date.now();
  const data = await loadSalesPage(region, nowMs);

  // Nothing active and nothing upcoming may just be a failed promo lookup: keep it short-lived.
  const hasContent = data.active.length > 0 || data.next != null;
  cacheIfNotEmpty(res, hasContent, salesCacheControl(data.boundarySeconds));

  return {
    props: JSON.parse(JSON.stringify({ region, config, nowMs, ...data })),
  };
});
