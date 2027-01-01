import { purimNote } from '../../../lib/purim';
import { GetServerSideProps } from 'next';
import Header from '../../../components/Header';
import SeoHead from '../../../components/SeoHead';
import { GoogleFavoriteLink, ShareButtons } from '../../../components/ShareBar';
import DealAlertsForm from '../../../components/DealAlertsForm';
import KitAddBar from '../../../components/KitAddBar';
import PageHero from '../../../components/PageHero';
import Fold, { FaqFolds } from '../../../components/Fold';
import ProductCard from '../../../components/ProductCard';
import RelatedReads, { type RelatedLink } from '../../../components/RelatedReads';
import { getRegion, isValidRegion, RegionCode, type RegionConfig } from '../../../lib/regions';
import { getMoodBoard, getMoodBoardsByTag, slotRules } from '../../../lib/moodboards';
import { formatOrders, kitFacts, kitSummary, moodTitle, pickReason, type PickReasonKind } from '../../../lib/mood-facts';
import { collectionByline } from '../../../lib/collection-content';
import { relatedForMood } from '../../../lib/related-content';
import { collectionLinks } from '../../../lib/related-links';
import { getBlogPost, isBlogPostInRegion } from '../../../lib/blog';
import { comparisonServes, getComparison } from '../../../lib/comparisons';
import { articleJsonLd, breadcrumbJsonLd, itemListJsonLd, productJsonLd, SITE_URL } from '../../../lib/seo';
import { kitUi } from '../../../lib/mood-i18n/ui';
import { landingCopy } from '../../../lib/landing-copy';
import { leadAndRest } from '../../../lib/lead';
import { tileBg } from '../../../lib/tile';
import { priceNote } from '../../../lib/price-note';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE, offersChecked } from '../../../lib/cache';
import { tagged } from '../../../lib/call-source';

interface Product { id: string; title: string; price: number; originalPrice: number | null; currency: string; imageUrl: string; affiliateLink: string; rating: number; reviewCount: number; volume: number; shopName: string; discount: string; category?: string; }
interface ItemGroup { caption: string; note: string; products: Product[]; }

/** Which true claim about a slot's first card goes on its sticker, when there are several. */
const STICKER_ORDER: PickReasonKind[] = ['top-rated', 'most-ordered', 'cheapest'];

const PURIM: Record<RegionConfig['lang'], [string, string]> = {
  en: ['For Purim:', 'Every item in this board combines into one complete costume.'],
  he: ['לפורים:', 'כל הפריטים בערכה הזו יחד יוצרים תחפושת שלמה.'],
  fr: ['Pour Pourim :', 'réunies, toutes les pièces de ce kit forment un costume complet.'],
  de: ['Für Purim:', 'Alle Teile dieses Sets ergeben zusammen ein komplettes Kostüm.'],
  es: ['Para Purim:', 'todas las piezas de este kit juntas forman un disfraz completo.'],
  it: ['Per Purim:', 'tutti i pezzi di questo kit insieme formano un costume completo.'],
  ru: ['На Пурим:', 'все вещи из этого набора вместе составляют полный костюм.'],
};

export default function MoodPage({ region, config, board, itemGroups, related, links, purim, rtl, error }: any) {
  if (error) return <div className="p-20 text-center" style={{ color: 'var(--shopli-warm-gray)' }}>Error: {error}</div>;
  const lang = config?.lang || 'en';
  const get = (o: any) => o?.[lang] || o?.en || '';
  // Numbers and labels are worded in the language of the board copy around them.
  const textLang = board?.h1?.[lang] ? lang : 'en';
  const ui = kitUi(textLang);
  const sym = config?.currencySymbol || '€';
  const money = (n: number) => `${sym}${n.toFixed(2)}`;

  const relatedBoards = related?.filter((r: any) => r.slug !== board?.slug)?.slice(0, 3) || [];
  const pageUrl = `${SITE_URL}/${region}/mood/${board.slug}`;
  const name = get(board.h1);
  const byline = collectionByline(board.published, lang);
  const facts = kitFacts(itemGroups || []);
  const words = landingCopy(textLang);
  const [introLead, introRest] = leadAndRest(get(board.intro));
  const title = `${facts ? moodTitle(name, textLang, facts, money) : get(board.metaTitle)} | ${rtl ? 'שופלי' : 'Shopli'}`;
  const pdpUrl = (p: Product) => `${SITE_URL}/${region}/product/${encodeURIComponent(p.id)}`;
  // Default kit = first SKU in each slot, the same set the summary prices.
  const kitSkus = (itemGroups || [])
    .map((group: ItemGroup) => group.products?.[0])
    .filter((p: Product | undefined): p is Product => {
      if (!p || !p.id) return false;
      const price = Number(p.price);
      return Number.isFinite(price) && price > 0;
    })
    .map((p: Product) => ({ ...p, currency: p.currency || config?.currency || 'ILS' }));

  const leads: Product[] = (itemGroups || []).map((g: ItemGroup) => g.products?.[0]).filter((p: Product | undefined) => p?.id && p?.title);
  const structuredData: Record<string, unknown>[] = [
    breadcrumbJsonLd([
      { name: ui.home, url: `${SITE_URL}/${region}` },
      { name, url: pageUrl },
    ]),
    articleJsonLd({ headline: name, description: get(board.metaDesc), url: pageUrl, datePublished: board.published }),
  ];
  if (leads.length > 0) {
    structuredData.push(
      itemListJsonLd(
        name,
        pageUrl,
        leads.map((p, i) => ({ name: p.title, url: pdpUrl(p), image: p.imageUrl, position: i + 1 }))
      )
    );
  }
  for (const p of leads) {
    structuredData.push(
      productJsonLd({
        title: p.title,
        description: p.title,
        image: p.imageUrl,
        url: pdpUrl(p),
        seller: p.shopName,
        price: p.price,
        currency: config?.currency,
        sku: p.id,
        region,
      })
    );
  }

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path={`/mood/${board.slug}`}
        title={title}
        description={get(board.metaDesc)}
        ogType="article"
        jsonLd={structuredData}
      />
      <Header currentRegion={region} dir={config?.direction} />

      <main className="pb-16" style={{ fontFamily: rtl ? "var(--font-assistant), system-ui, sans-serif" : undefined }}>
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-6">
          <PageHero
            region={region}
            tone={board.slug}
            crumbs={
              <nav className="flex items-center gap-2 text-xs mb-3 flex-wrap" aria-label="Breadcrumb">
                <a href={`/${region}`} className="hover:underline">{ui.home}</a>
                <span>/</span>
                <span>{name}</span>
              </nav>
            }
            title={name}
            share={<ShareButtons title={name} url={pageUrl} pageType="mood" region={region} locale={lang} />}
            line={introLead}
            chips={facts ? [
              words.pieces(facts.pieces),
              words.setFrom(money(facts.cheapestTotal)),
              facts.totalOrders > 0 && words.orders(formatOrders(facts.totalOrders)),
            ] : []}
            note={words.commission}
            photos={leads}
            money={money}
          >
          <KitAddBar
            region={region}
            rtl={rtl}
            lang={textLang}
            currency={config?.currency || 'ILS'}
            skus={kitSkus}
          />
            <p className="mt-3 text-xs font-semibold"><time dateTime={byline.iso}>{byline.text}</time></p>
          </PageHero>
        </section>

        {board.tags?.includes('purim') && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-6">
            <div className="rounded-xl p-4 text-sm" style={{ background: 'oklch(90% 0.08 25)', color: 'oklch(30% 0.1 25)' }}>
              <strong>{PURIM[textLang][0]}</strong> {PURIM[textLang][1]}{purim && ` ${purim}`}
            </div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {itemGroups.map((group: ItemGroup, i: number) => {
            const reason = pickReason(group.products);
            const kind = reason && STICKER_ORDER.find((k) => reason.kinds.includes(k));
            return (
              <section key={i} className="mb-10">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center"
                    style={{ background: 'oklch(90% 0.06 45)', color: 'var(--shopli-orange-text)' }}>
                    {i + 1}
                  </span>
                  <h2 className="text-lg font-bold" style={{ color: 'var(--shopli-navy)' }}>{group.caption}</h2>
                </div>
                {group.note && (
                  <p className="text-sm mb-3" style={{ color: 'var(--shopli-warm-gray)' }}>{group.note}</p>
                )}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {group.products.slice(0, 4).map((p: Product, n: number) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      currencySymbol={sym}
                      rtl={rtl}
                      locale={lang}
                      fallbackUrl={pageUrl}
                      region={region}
                      category={group.caption}
                      compact
                      dealButton
                      dutyOnPage
                      stamp={n === 0 && kind ? { label: words.stickers[kind], tone: 'pick' } : null}
                    />
                  ))}
                </div>
              </section>
            );
          })}
          {facts && (
            <Fold label={words.about}>
              {introRest && <p>{introRest}</p>}
              <p>{kitSummary(textLang, facts, money)}</p>
              <p>{words.method}</p>
              <p>{priceNote(textLang)}</p>
            </Fold>
          )}
          <div className="mt-6 flex justify-center">
            <GoogleFavoriteLink pageType="mood" region={region} locale={lang} />
          </div>
        </div>

        {board.faq?.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
            <h2 className="text-lg font-bold mb-4" style={{ color: 'var(--shopli-navy)' }}>
              {ui.faq}
            </h2>
            <FaqFolds items={board.faq.map((item: any) => ({ question: get(item.q), answer: get(item.a) }))} />
          </section>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <RelatedReads links={links || []} region={region} lang={lang} />
        </div>

        {relatedBoards.length > 0 && (
          <section className="py-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-6">
              <h2 className="text-xl font-bold mb-4" style={{ color: 'var(--shopli-navy)' }}>
                {ui.more}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {relatedBoards.map((b: any) => (
                  <a key={b.slug} href={`/${region}/mood/${b.slug}`} className="tile-link" style={{ background: tileBg(b.slug) }}>{get(b.h1)}</a>
                ))}
              </div>
            </div>
          </section>
        )}

        <DealAlertsForm source="mood" rtl={rtl} />
      </main>
    </>
  );
}

/** Collections, guides and comparisons on the same subject as a board. */
function buildMoodLinks(slug: string, region: string, lang: string): RelatedLink[] {
  const pick = (obj: any) => obj?.[lang] || obj?.en || '';
  const { collections, blog, compare } = relatedForMood(slug);
  const links: RelatedLink[] = [];
  for (const b of blog) {
    const post = getBlogPost(b);
    if (post && isBlogPostInRegion(b, region)) links.push({ href: `/${region}/blog/${b}`, title: pick(post.title), kind: 'guide' });
  }
  for (const c of compare) {
    const cmp = getComparison(c);
    if (cmp && comparisonServes(cmp, region)) links.push({ href: `/${region}/compare/${c}`, title: pick(cmp.title), kind: 'compare' });
  }
  // Collections first: they sell the same kind of thing as the board.
  return [...collectionLinks(collections, region, lang), ...links].slice(0, 6);
}

export const getServerSideProps: GetServerSideProps = tagged('mood', async ({ params, query, res }) => {
  try {
    const region = (query?.region as string) || (params?.region as string) || 'eu';
    if (!isValidRegion(region)) return { notFound: true };
    const slug = params?.mood as string;
    const config = getRegion(region);
    const rtl = config?.direction === 'rtl';
    const board = getMoodBoard(slug);
    if (!board) return { notFound: true };

    const { searchMoodSlots } = await import('../../../lib/aliexpress');
    const itemGroups: ItemGroup[] = [];

    // Every slot searches at once; each keeps only listings its rule allows.
    const results = await searchMoodSlots(region, slotRules(board), 4).catch(() => board.items.map(() => []));

    board.items.forEach((item, i) => {
      const products = results[i] || [];
      // A slot with nothing that fits is left out rather than filled with something else.
      if (products.length === 0) return;
      itemGroups.push({
        caption: item.caption?.[config.lang] || item.caption?.en || '',
        note: item.note?.[config.lang] || item.note?.en || '',
        products: products.map((p: any) => ({
          id: p.id, title: p.title, originalTitle: p.originalTitle ?? null, price: p.price, originalPrice: p.originalPrice,
          currency: p.currency, imageUrl: p.imageUrl, affiliateLink: p.affiliateLink,
          rating: p.rating, reviewCount: p.reviewCount, volume: p.volume,
          shopName: p.shopName, discount: p.discount,
        })),
      });
    });

    const tag = board.tags[0];
    const relatedBoards = tag ? getMoodBoardsByTag(tag) : [];

    // Mood boards are curated + slow to build (several AliExpress searches each).
    // Without this every crawl and every visitor pays a 5-8s uncached SSR.
    cacheIfNotEmpty(res, itemGroups.length > 0 && offersChecked(results.flat()), PRICE_PAGE_CACHE); // stale window keeps crawler visits off the cold 2-9 s path

    return {
      props: {
        region, config,
        board: JSON.parse(JSON.stringify(board)),
        itemGroups, related: JSON.parse(JSON.stringify(relatedBoards)),
        links: buildMoodLinks(slug, region, config.lang),
        purim: config.lang === 'he' && board.tags.includes('purim') ? purimNote() : null,
        rtl, error: null,
      },
    };
  } catch (e: any) {
    return { props: { error: e?.message || String(e), region: 'eu', config: null, board: { slug: 'error', h1: { en: 'Error' }, metaTitle: { en: 'Error' }, metaDesc: { en: '' }, intro: { en: '' }, items: [], tags: [] }, itemGroups: [], related: [], links: [], rtl: false } };
  }
});
