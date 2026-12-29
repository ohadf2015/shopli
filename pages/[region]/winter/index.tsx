import { useState } from 'react';
import { GetServerSideProps } from 'next';
import Header from '../../../components/Header';
import ProductCard from '../../../components/ProductCard';
import MallGlance from '../../../components/MallGlance';
import { ShareButtons } from '../../../components/ShareBar';
import DealAlertsForm from '../../../components/DealAlertsForm';
import SeoHead from '../../../components/SeoHead';
import { getRegion, isValidRegion, RegionCode } from '../../../lib/regions';
import { WINTER_SLOTS, WINTER_WATTS, distinct, kwh, winterCopy } from '../../../lib/winter';
import { cacheIfNotEmpty, offersChecked, PRICE_PAGE_CACHE } from '../../../lib/cache';
import { breadcrumbJsonLd, itemListJsonLd, SITE_URL } from '../../../lib/seo';
import { WINTER_GEAR_KINDS, WINTER_GEAR_SLOT, isWinterGearRegion, winterGearPath } from '../../../lib/winter-gear';
import { winterGearCopy } from '../../../lib/winter-gear-copy';
import { dutyFreeLine } from '../../../lib/landing-copy';
import { tagged } from '../../../lib/call-source';

const art = (key: string) => `/winter/${key}.webp`;

function PowerMeter({ t }: { t: ReturnType<typeof winterCopy> }) {
  const [hours, setHours] = useState(4);
  const max = WINTER_WATTS[WINTER_WATTS.length - 1].watts;
  return (
    <section className="winter-panel winter-reveal" aria-labelledby="winter-power">
      <h2 id="winter-power" className="text-xl sm:text-2xl font-extrabold">{t.power}</h2>
      <p className="text-sm mt-1 opacity-80">{t.powerBody}</p>
      <label className="flex items-center gap-3 mt-4 font-bold">
        <input type="range" min={1} max={10} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="winter-range" />
        <span className="tabular-nums whitespace-nowrap">{t.hours(hours)}</span>
      </label>
      <ul className="mt-4 space-y-3">
        {WINTER_WATTS.map(({ key, watts }) => (
          <li key={key} className="winter-bar-row">
            <img src={art(key)} alt="" width={40} height={40} loading="lazy" className="rounded-lg" />
            <span className="text-sm font-semibold">{t.names[key]} <span className="opacity-70 font-normal" dir="ltr">{watts} W</span></span>
            <span className="winter-track">
              <span className="winter-fill" style={{ transform: `scaleX(${Math.max(0.006, (watts * hours) / (max * 10))})` }} />
            </span>
            <span className="text-sm font-bold tabular-nums text-end" dir="ltr">{kwh(watts, hours).toFixed(2)} kWh</span>
          </li>
        ))}
      </ul>
      <p className="text-xs mt-3 opacity-70">{t.typical}</p>
    </section>
  );
}

export default function WinterPage({ region, config, sections }: any) {
  const t = winterCopy(config.lang);
  const rtl = config.direction === 'rtl';
  const pageUrl = `${SITE_URL}/${region}/winter`;
  const all = sections.flatMap((s: any) => s.products);
  const guides = isWinterGearRegion(region) ? winterGearCopy(config.lang) : null;
  const guideFor = (slot: string) => WINTER_GEAR_KINDS.find((k) => WINTER_GEAR_SLOT[k] === slot);

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/winter"
        title={`${t.title} | ${rtl ? 'שופלי' : 'Shopli'}`}
        description={t.metaDesc}
        image={`${SITE_URL}/winter/hero.webp`}
        noindex={all.length === 0}
        jsonLd={[
          breadcrumbJsonLd([
            { name: t.home, url: `${SITE_URL}/${region}` },
            { name: t.nav, url: pageUrl },
          ]),
          ...(all.length
            ? [itemListJsonLd(t.title, pageUrl, all.slice(0, 24).map((p: any, i: number) => ({
                name: p.title,
                url: `${SITE_URL}/${region}/product/${encodeURIComponent(p.id)}`,
                image: p.imageUrl,
                position: i + 1,
              })))]
            : []),
        ]}
      />
      <Header currentRegion={region} dir={config.direction} />
      <main style={{ fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}>
        <section className="winter-hero">
          <picture>
            <source media="(max-width: 767px)" srcSet="/winter/hero-mobile.webp" />
            <img src="/winter/hero.webp" alt="" width={1920} height={1086} className="winter-hero-art" fetchPriority="high" />
          </picture>
          <div className="winter-snow" aria-hidden="true" />
          <div className="winter-hero-copy max-w-7xl mx-auto px-4 sm:px-6">
            <div className="max-w-xl">
              <h1 className="text-4xl sm:text-6xl font-extrabold leading-tight">{t.h1}</h1>
              <p className="mt-3 text-base sm:text-lg">{t.intro}</p>
              {dutyFreeLine(region) && <p className="gift-cap">{dutyFreeLine(region)}</p>}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <a href="#hands" className="btn-primary">{t.cta}</a>
                <ShareButtons title={t.title} url={pageUrl} pageType="collection" region={region} locale={config.lang} />
              </div>
              <nav aria-label={t.pick} className="winter-picker">
                {sections.map((s: any) => (
                  <a key={s.key} href={`#${s.key}`} className="winter-chip">
                    <img src={art(s.key)} alt="" width={72} height={72} />
                    <span>{t.names[s.key as keyof typeof t.names]}</span>
                  </a>
                ))}
              </nav>
              {guides && (
                <nav aria-label={guides.guides} className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold">{guides.guides}:</span>
                  {WINTER_GEAR_KINDS.map((k) => (
                    <a key={k} href={winterGearPath(region, k)} className="rounded-full bg-white/90 px-3 py-1 font-semibold text-[color:var(--shopli-ink)] underline-offset-2 hover:underline">
                      {guides.kinds[k].name}
                    </a>
                  ))}
                </nav>
              )}
            </div>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
          {sections.map((s: any, i: number) => {
            const key = s.key as keyof typeof t.names;
            return (
              <div key={key}>
                <section id={key} className="winter-section" aria-labelledby={`${key}-h`}>
                  <div className={`winter-tile winter-reveal ${i % 2 ? 'lg:order-2' : ''}`}>
                    <img src={art(key)} alt="" width={520} height={520} loading="lazy" />
                    <div className="p-4 sm:p-5">
                      <h2 id={`${key}-h`} className="text-2xl font-extrabold">{t.names[key]}</h2>
                      <p className="text-sm mt-1">{t.lines[key]}</p>
                      <p className="winter-tip"><strong>{t.check}:</strong> {t.tips[key]}</p>
                      {guides && guideFor(key) && (
                        <a href={winterGearPath(region, guideFor(key)!)} className="mt-2 inline-block text-sm font-bold underline">
                          {guides.readGuide(guides.kinds[guideFor(key)!].name)}
                        </a>
                      )}
                    </div>
                  </div>
                  {s.products.length ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-3 content-start">
                      {s.products.map((p: any) => (
                        <ProductCard
                          key={p.id}
                          product={p}
                          currencySymbol={config.currencySymbol}
                          rtl={rtl}
                          locale={config.lang}
                          fallbackUrl={pageUrl}
                          region={region}
                          category={`winter_${key}`}
                          compact
                          dealButton
                          dutyOnPage
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm self-center">{t.empty} <a href={`/${region}/winter`} data-reload className="underline font-semibold">{t.retry}</a></p>
                  )}
                </section>
                {i === 2 && <PowerMeter t={t} />}
              </div>
            );
          })}

          <MallGlance region={region} placement="winter" shop="hearth" className="mt-8" />

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-8">
            <a href={`/${region}/collection/heated-gear`} className="font-bold underline underline-offset-4">{t.more}</a>
          </div>
          <DealAlertsForm source="collection" rtl={rtl} />
        </div>
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = tagged('winter', async ({ params, res }) => {
  const region = params?.region as string;
  if (!isValidRegion(region)) return { notFound: true };
  const { searchMoodSlots } = await import('../../../lib/aliexpress');
  const found = await searchMoodSlots(region, WINTER_SLOTS, 10).catch(() => WINTER_SLOTS.map(() => []));
  const sections = WINTER_SLOTS.map((slot, i) => ({ key: slot.key, products: distinct(found[i] || []) }));
  cacheIfNotEmpty(
    res,
    sections.every((s) => s.products.length > 0) && offersChecked(sections.flatMap((s) => s.products)),
    PRICE_PAGE_CACHE
  );
  return { props: { region, config: getRegion(region), sections: JSON.parse(JSON.stringify(sections)) } };
});
