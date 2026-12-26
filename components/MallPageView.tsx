import Header from './Header';
import SeoHead from './SeoHead';
import { trackConversion } from '../lib/analytics';
import { productImage } from '../lib/img';
import { MALL_PAGE_REGIONS, MALL_PICTURES_TAKEN, OPEN_SHOPS, PICTURED_SHOPS, mallHref, mallPageCopy, mallPagePath, shopSign, type PicturedShop } from '../lib/mall-page';
import type { MallTable } from '../lib/mall-tables';
import { getRegion, type RegionCode } from '../lib/regions';
import { SITE_URL, breadcrumbJsonLd, faqJsonLd, itemListJsonLd } from '../lib/seo';
import css from './MallPageView.module.css';

export interface MallPageProps {
  region: RegionCode;
  /** Today's best seller in each open shop. Empty when the shelves could not be read. */
  tables: MallTable[];
}

export default function MallPageView({ region, tables }: MallPageProps) {
  const { lang, direction, locale, currencySymbol } = getRegion(region);
  const t = mallPageCopy(lang);
  const url = `${SITE_URL}${mallPagePath(region)}`;
  const price = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const taken = new Intl.DateTimeFormat(locale === 'en-EU' ? 'en-GB' : locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(MALL_PICTURES_TAKEN),
  );
  const onTable = new Map(tables.map((x) => [x.shop, x]));
  // Which shops are open changes daily. When the shelves could not be read, the first six stand in.
  const shops = tables.length ? PICTURED_SHOPS.filter((id) => onTable.has(id)) : PICTURED_SHOPS.slice(0, OPEN_SHOPS);
  const closed = tables.length ? PICTURED_SHOPS.filter((id) => !onTable.has(id)) : [];
  const listed = shops.map((id) => onTable.get(id)).filter((x): x is MallTable => !!x);

  const Enter = ({ place, shop, label = t.enter }: { place: string; shop?: PicturedShop; label?: string }) => (
    <a
      href={mallHref(region, shop)}
      className={shop ? css.door : css.enter}
      data-cta={`mall_${place}`}
      onClick={() => trackConversion('mall_enter_click', { region, placement: place, shop: shop ?? 'hall' })}
    >
      {label}
    </a>
  );

  return (
    <>
      <SeoHead
        region={region}
        path="/mall"
        hreflang={MALL_PAGE_REGIONS}
        title={t.title}
        description={t.description}
        image={`${SITE_URL}/mall/share.jpg`}
        jsonLd={[
          breadcrumbJsonLd([{ name: 'Shopli', url: `${SITE_URL}/${region}` }, { name: t.crumb, url }]),
          ...(listed.length
            ? [itemListJsonLd(t.shopsTitle, url, listed.map((x, i) => ({ name: x.name, url: `${SITE_URL}/${region}/product/${x.id}`, image: x.image, position: i + 1 })))]
            : []),
          faqJsonLd(t.faq)!,
        ]}
      />
      <Header currentRegion={region} dir={direction} />
      <main dir={direction} lang={lang} className={css.page} style={{ fontFamily: direction === 'rtl' ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}>
        <section className={css.hero}>
          <picture>
            <source media="(max-width: 700px)" srcSet="/mall/hall-tall.webp" width={900} height={1125} />
            <img src="/mall/hall-night.webp" width={1600} height={900} alt={t.heroAlt} fetchPriority="high" />
          </picture>
          <div className={css.over}>
            <h1>{t.h1}</h1>
            <p>{t.intro(tables.length)}</p>
            <Enter place="hero" />
            <small>{t.free}</small>
          </div>
        </section>

        <section className={css.wide}>
          <h2>{t.shopsTitle}</h2>
          <p className={css.lead}>{t.shopsIntro}</p>
          <ul className={css.shops}>
            {shops.map((id) => {
              const d = onTable.get(id);
              return (
                <li key={id}>
                  <img src={`/mall/shop-${id}.webp`} width={960} height={640} alt={t.shopAlt(shopSign(id), t.what[id])} loading="lazy" decoding="async" />
                  <div className={css.sign}>
                    <h3>{shopSign(id)}</h3>
                    <span>{t.what[id]}</span>
                  </div>
                  {d && (
                    <a className={css.item} href={`/${region}/product/${d.id}`}>
                      <img {...productImage(d.image, 72)} alt="" />
                      <span>
                        <small>{t.onTable}</small>
                        <b dir="auto">{d.name}</b>
                        <span>
                          <strong>{price(d.price)}</strong> {t.aDay(d.day.toLocaleString(locale))}
                        </span>
                      </span>
                    </a>
                  )}
                  <Enter place="shop" shop={id} label={t.visit(shopSign(id))} />
                </li>
              );
            })}
          </ul>
          <p className={css.note}>{[...closed.map((id) => t.closed(shopSign(id), t.what[id])), t.taken(taken)].join(' ')}</p>
        </section>

        <section className={css.wide}>
          <h2>{t.howTitle}</h2>
          <ol className={css.steps}>
            {t.steps.map((s) => (
              <li key={s.img}>
                <img src={`/mall/phone-${s.img}.webp`} width={585} height={1266} alt="" loading="lazy" decoding="async" />
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={css.wide}>
          <h2>{t.nightTitle}</h2>
          <p className={css.lead}>{t.nightBody}</p>
          <div className={css.pair}>
            {([['day', t.day], ['night', t.dark]] as const).map(([k, label]) => (
              <figure key={k}>
                <img src={`/mall/hall-${k}.webp`} width={1600} height={900} alt="" loading="lazy" decoding="async" />
                <figcaption>{label}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className={css.faq}>
          <h2>{t.faqTitle}</h2>
          {t.faq.map((f) => (
            <div key={f.question}>
              <h3>{f.question}</h3>
              <p>{f.answer}</p>
            </div>
          ))}
        </section>

        <section className={css.last}>
          <img src="/mall/row.webp" width={1800} height={622} alt="" loading="lazy" decoding="async" />
          <div>
            <h2>{t.again}</h2>
            <Enter place="end" />
          </div>
        </section>
      </main>
    </>
  );
}
