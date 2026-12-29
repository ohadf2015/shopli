import { GetServerSideProps } from 'next';
import Header from '../../../components/Header';
import ProductCard from '../../../components/ProductCard';
import JumpPill from '../../../components/JumpPill';
import { ShareButtons } from '../../../components/ShareBar';
import DealAlertsForm from '../../../components/DealAlertsForm';
import SeoHead from '../../../components/SeoHead';
import { getRegion, isValidRegion, RegionCode } from '../../../lib/regions';
import { distinct } from '../../../lib/winter';
import { cacheIfNotEmpty, offersChecked, PRICE_PAGE_CACHE } from '../../../lib/cache';
import { breadcrumbJsonLd, itemListJsonLd, SITE_URL } from '../../../lib/seo';
import {
  GIFT_REGIONS, giftCopy, giftThemeBySlug, giftThemeOpen, giftThemesBySlugs, gt, isGiftLang, liveGiftThemes, mostOrdered, priceCapFor, recordedFirst, withinCap,
} from '../../../lib/gifts';
import { dutyFreeLine } from '../../../lib/landing-copy';
import { tagged } from '../../../lib/call-source';

export default function GiftThemePage({ region, config, slug, sections, cap, top, openThemes }: any) {
  const theme = giftThemeBySlug(slug)!;
  const lang = config.lang;
  const t = giftCopy(lang);
  const rtl = config.direction === 'rtl';
  const sym = config.currencySymbol;
  const pageUrl = `${SITE_URL}/${region}/gifts/${slug}`;
  const all = [...(top ? [top] : []), ...sections.flatMap((s: any) => s.products)];
  const brand = rtl ? 'שופלי' : 'Shopli';
  const others = giftThemesBySlugs(openThemes).filter((o) => o.slug !== slug);
  const style = { '--gift-a': theme.tones[0], '--gift-b': theme.tones[1] } as React.CSSProperties;

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/gifts/${slug}`}
        title={`${gt(theme.metaTitle, lang)} | ${brand}`}
        description={gt(theme.metaDesc, lang)}
        image={top?.imageUrl || all[0]?.imageUrl || undefined}
        hreflang={[...GIFT_REGIONS]}
        jsonLd={[
          breadcrumbJsonLd([
            { name: t.home, url: `${SITE_URL}/${region}` },
            { name: t.nav, url: `${SITE_URL}/${region}/gifts` },
            { name: gt(theme.title, lang), url: pageUrl },
          ]),
          ...(all.length
            ? [itemListJsonLd(gt(theme.title, lang), pageUrl, all.slice(0, 24).map((p: any, i: number) => ({
                name: p.title,
                url: `${SITE_URL}/${region}/product/${encodeURIComponent(p.id)}`,
                image: p.imageUrl,
                position: i + 1,
              })))]
            : []),
        ]}
      />
      <Header currentRegion={region} dir={config.direction} />
      <main style={{ ...style, fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}>
        <section className="gift-hero">
          <div className="gift-orbs" aria-hidden="true"><span /><span /><span /></div>
          <div className="gift-hero-inner max-w-7xl mx-auto px-4 sm:px-6">
            <div className="gift-hero-copy">
              <div className="hero-top">
                <nav aria-label="breadcrumb" className="gift-crumbs">
                  <a href={`/${region}/gifts`}>{t.nav}</a>
                </nav>
                <ShareButtons title={gt(theme.title, lang)} url={pageUrl} pageType="collection" region={region} locale={lang} />
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight">{gt(theme.h1, lang)}</h1>
              <p className="mt-3 text-base sm:text-lg">{gt(theme.intro, lang)}</p>
              {cap != null && <p className="gift-cap">{t.capNote(`\u2066${sym}${cap}\u2069`)}</p>}
              {dutyFreeLine(region) && <p className="gift-cap">{dutyFreeLine(region)}</p>}
              {sections.some((s: any) => s.products.length > 0) && (
                <nav aria-label={t.sections} className="gift-jump">
                  {sections.filter((s: any) => s.products.length > 0).map((s: any) => (
                    <JumpPill key={s.key} to={s.key} photo={s.products[0]?.imageUrl} label={s.caption} />
                  ))}
                </nav>
              )}
            </div>
            {top && (
              <div className="gift-hero-pick" aria-label={t.start}>
                <p className="gift-pick-label">{t.start}</p>
                <ProductCard
                  product={top}
                  currencySymbol={sym}
                  rtl={rtl}
                  locale={lang}
                  fallbackUrl={pageUrl}
                  region={region}
                  category={`gift_${slug}`}
                  dealButton
                  dutyOnPage
                />
                <p className="gift-pick-note">{t.mostOrdered((top.volume || 0).toLocaleString('en-US'))}</p>
              </div>
            )}
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
          {all.length === 0 && (
            <p className="text-sm pt-8">{t.empty} <a href={`/${region}/gifts/${slug}`} data-reload className="underline font-semibold">{t.retry}</a></p>
          )}
          {sections.filter((s: any) => s.products.length > 0).map((s: any) => (
            <section key={s.key} id={s.key} className="gift-section gift-reveal" aria-labelledby={`${s.key}-h`}>
              <div className="gift-section-head">
                <h2 id={`${s.key}-h`} className="text-2xl font-extrabold">{s.caption}</h2>
                <p className="text-sm mt-1">{s.line}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 content-start">
                {s.products.map((p: any) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    currencySymbol={sym}
                    rtl={rtl}
                    locale={lang}
                    fallbackUrl={pageUrl}
                    region={region}
                    category={`gift_${slug}`}
                    compact
                    dealButton
                    dutyOnPage
                  />
                ))}
              </div>
              <p className="gift-tip"><strong>{t.check}:</strong> {s.tip}</p>
            </section>
          ))}

          <p className="gift-note">{t.note}</p>

          <section className="gift-more" aria-labelledby="gift-more-h">
            <h2 id="gift-more-h" className="text-xl font-extrabold">{t.more}</h2>
            <div className="gift-more-grid">
              {others.map((o) => (
                <a key={o.slug} href={`/${region}/gifts/${o.slug}`} className="gift-mini" style={{ '--gift-a': o.tones[0], '--gift-b': o.tones[1] } as React.CSSProperties}>
                  <span aria-hidden="true" className="gift-mini-glyph">{o.glyph}</span>
                  <span>{gt(o.title, lang)}</span>
                </a>
              ))}
            </div>
          </section>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-8">
            <span className="flex gap-4 font-bold">
              <a href={`/${region}/winter`} className="underline underline-offset-4">{t.winter}</a>
              <a href={`/${region}/collections`} className="underline underline-offset-4">{t.collections}</a>
            </span>
          </div>
          <DealAlertsForm source="collection" rtl={rtl} />
        </div>
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = tagged('gifts', async ({ params, res }) => {
  const region = params?.region as string;
  const slug = params?.theme as string;
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const theme = giftThemeBySlug(slug);
  if (!theme || !giftThemeOpen(theme) || !isGiftLang(config.lang)) return { notFound: true };
  const lang = config.lang;
  const cap = priceCapFor(theme, region);
  const { searchMoodSlots } = await import('../../../lib/aliexpress');
  // A capped theme searches wider, because the cap removes cards after the search; a recorded-first one, to have more to pick from.
  let found = await searchMoodSlots(region, theme.slots, cap === undefined && !theme.recordedFirst ? 8 : 16).catch(() => theme.slots.map(() => []));
  if (theme.recordedFirst) {
    const { ratesFor } = await import('../../../lib/trending-pages');
    const rates = await ratesFor(region, found.flat().map((p) => p.id));
    found = found.map((list) => recordedFirst(list, rates).slice(0, 8));
  }
  const built = theme.slots.map((slot, i) => ({
    key: slot.key,
    caption: gt(slot.caption, lang),
    line: gt(slot.line, lang),
    tip: gt(slot.tip, lang),
    products: distinct(withinCap(found[i] || [], cap)).map((p: any) => ({
      id: p.id, title: p.title, originalTitle: p.originalTitle ?? null, price: p.price, originalPrice: p.originalPrice ?? null,
      currency: p.currency ?? null, imageUrl: p.imageUrl ?? null, affiliateLink: p.affiliateLink ?? null,
      rating: p.rating ?? null, reviewCount: p.reviewCount ?? 0, volume: p.volume ?? 0,
      shopName: p.shopName ?? null, discount: p.discount ?? null, freeShipping: !!p.freeShipping,
      promoCode: p.promoCode ?? null,
    })),
  }));
  // The most-ordered pick gets the spotlight at the top, so its card is not repeated below.
  const top = mostOrdered(built.flatMap((s) => s.products)) ?? null;
  const sections = built.map((s) => ({ ...s, products: s.products.filter((p) => p.id !== top?.id) }));
  cacheIfNotEmpty(res, built.some((s) => s.products.length > 0) && offersChecked(built.flatMap((s) => s.products)), PRICE_PAGE_CACHE);
  return { props: { region, config, slug, sections, cap: cap ?? null, top, openThemes: liveGiftThemes().map((o) => o.slug) } };
});
