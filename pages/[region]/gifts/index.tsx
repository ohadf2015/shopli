import { GetServerSideProps } from 'next';
import Header from '../../../components/Header';
import ShareBar from '../../../components/ShareBar';
import DealAlertsForm from '../../../components/DealAlertsForm';
import SeoHead from '../../../components/SeoHead';
import { getRegion, isValidRegion, RegionCode } from '../../../lib/regions';
import { breadcrumbJsonLd, itemListJsonLd, SITE_URL } from '../../../lib/seo';
import { GIFT_REGIONS, giftCopy, giftThemesBySlugs, gt, isGiftLang, liveGiftThemes } from '../../../lib/gifts';
import { productImage } from '../../../lib/img';
import { catalogueThumbs } from '../../../lib/gift-thumbs';

export default function GiftsHub({ region, config, openThemes, thumbs = {} }: any) {
  const lang = config.lang;
  const t = giftCopy(lang);
  const rtl = config.direction === 'rtl';
  const pageUrl = `${SITE_URL}/${region}/gifts`;
  const themes = giftThemesBySlugs(openThemes);
  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/gifts"
        title={t.hubTitle}
        description={t.hubMeta}
        hreflang={[...GIFT_REGIONS]}
        jsonLd={[
          breadcrumbJsonLd([
            { name: t.home, url: `${SITE_URL}/${region}` },
            { name: t.nav, url: pageUrl },
          ]),
          itemListJsonLd(t.hubH1, pageUrl, themes.map((th, i) => ({
            name: gt(th.title, lang),
            url: `${pageUrl}/${th.slug}`,
            position: i + 1,
          }))),
        ]}
      />
      <Header currentRegion={region} dir={config.direction} />
      <main style={{ fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}>
        <section className="gift-hero gift-hero-hub" style={{ '--gift-a': '#241a33', '--gift-b': '#7a3b52' } as React.CSSProperties}>
          <div className="gift-orbs" aria-hidden="true"><span /><span /><span /></div>
          <div className="gift-hero-inner max-w-7xl mx-auto px-4 sm:px-6">
            <div className="gift-hero-copy">
              <h1 className="text-4xl sm:text-6xl font-extrabold leading-tight">{t.hubH1}</h1>
              <p className="mt-3 text-base sm:text-lg">{t.hubIntro}</p>
            </div>
          </div>
        </section>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
          <ul className="gift-hub-grid">
            {themes.map((th) => (
              <li key={th.slug} className="gift-reveal">
                <a href={`/${region}/gifts/${th.slug}`} className="gift-card" style={{ '--gift-a': th.tones[0], '--gift-b': th.tones[1] } as React.CSSProperties}>
                  <span aria-hidden="true" className="gift-card-glyph">{th.glyph}</span>
                  {thumbs[th.slug]?.length ? (
                    <span aria-hidden="true" className="gift-card-thumbs">
                      {thumbs[th.slug].map((src: string) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={src} {...productImage(src, 120)} alt="" />
                      ))}
                    </span>
                  ) : null}
                  <span className="gift-card-title">{gt(th.title, lang)}</span>
                  <span className="gift-card-line">{gt(th.hub, lang)}</span>
                  <span className="gift-card-cta">{t.open} <span aria-hidden="true">{rtl ? '←' : '→'}</span></span>
                </a>
              </li>
            ))}
          </ul>
          <p className="gift-note">{t.note}</p>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-8">
            <span className="flex gap-4 font-bold">
              <a href={`/${region}/winter`} className="underline underline-offset-4">{t.winter}</a>
              <a href={`/${region}/collections`} className="underline underline-offset-4">{t.collections}</a>
            </span>
            <ShareBar title={t.hubH1} url={pageUrl} description={t.hubMeta} pageType="collection" region={region} locale={lang} rtl={rtl} size="md" />
          </div>
          <DealAlertsForm source="collection" rtl={rtl} />
        </div>
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async ({ params, res }) => {
  const region = params?.region as string;
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  if (!isGiftLang(config.lang)) return { notFound: true };
  // Thumbnails from our own cached catalogue: no live search, and the hub renders without them if the read is slow or fails.
  const thumbs = await Promise.race([
    import('../../../lib/feed-store').then((m) => m.getRecommendationCatalogue(region, { capMs: 600 })).then((rows) => catalogueThumbs(rows, region)).catch(() => ({})),
    new Promise<Record<string, string[]>>((resolve) => setTimeout(() => resolve({}), 700)),
  ]);
  res.setHeader('Cache-Control', Object.keys(thumbs).length ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=300, stale-while-revalidate=3600');
  return { props: { region, config, thumbs, openThemes: liveGiftThemes().map((th) => th.slug) } };
};
