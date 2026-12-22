import type { GetStaticPaths, GetStaticProps } from 'next';
import Header from '../../../components/Header';
import SeoHead from '../../../components/SeoHead';
import { ALL_REGIONS, getRegion, isValidRegion, localCurrency, RegionCode, type RegionConfig } from '../../../lib/regions';
import { getBlogPostsForRegionLive } from '../../../lib/blog';
import Link from 'next/link';
import { breadcrumbJsonLd, SITE_URL } from '../../../lib/seo';
import { isWeeklyRegion, todayUtc } from '../../../lib/weekly';
import { saleReportPromoVisible } from '../../../lib/sale-report';
import SaleReportPromo from '../../../components/SaleReportPromo';

const HEAD: Record<string, { title: string; description: string; h1: string; sub: string }> = {
  en: {
    title: 'Shopli Blog — Buying Guides & Comparisons',
    description: 'Expert buying guides, product comparisons, and money-saving tips for AliExpress shopping',
    h1: 'Shopli Blog',
    sub: 'Expert buying guides, deep-dive comparisons, and money-saving tips — so you shop smarter',
  },
  he: {
    title: 'בלוג שופלי — מדריכי קנייה והשוואות',
    description: 'מדריכי קנייה מומחים, השוואות מוצרים, וטיפים לחיסכון בקניות מאליאקספרס',
    h1: 'בלוג שופלי',
    sub: 'מדריכי קנייה מומחים, השוואות מעמיקות, וטיפים לחיסכון — הכל כדי שתקנו חכם יותר',
  },
  fr: {
    title: 'Blog Shopli : guides d’achat et comparatifs',
    description: 'Guides d’achat et comparatifs de produits pour acheter sur AliExpress, avec des conseils pour payer moins cher.',
    h1: 'Blog Shopli',
    sub: 'Guides d’achat, comparatifs détaillés et conseils pour payer moins cher sur AliExpress.',
  },
  de: {
    title: 'Shopli Blog: Kaufberatung und Vergleiche',
    description: 'Kaufberatung und Produktvergleiche für den Einkauf bei AliExpress, mit Tipps, wie Sie weniger bezahlen.',
    h1: 'Shopli Blog',
    sub: 'Kaufberatung, ausführliche Vergleiche und Tipps, wie Sie bei AliExpress weniger bezahlen.',
  },
  es: {
    title: 'Blog de Shopli: guías de compra y comparativas',
    description: 'Guías de compra y comparativas de productos para comprar en AliExpress, con consejos para pagar menos.',
    h1: 'Blog de Shopli',
    sub: 'Guías de compra, comparativas a fondo y consejos para pagar menos en AliExpress.',
  },
  it: {
    title: 'Blog di Shopli: guide all’acquisto e confronti',
    description: 'Guide all’acquisto e confronti tra prodotti per comprare su AliExpress, con consigli per spendere meno.',
    h1: 'Blog di Shopli',
    sub: 'Guide all’acquisto, confronti approfonditi e consigli per spendere meno su AliExpress.',
  },
  ru: {
    title: 'Блог Shopli: гиды по покупкам и сравнения',
    description: 'Гиды по покупкам и сравнения товаров для покупок на AliExpress, с советами, как заплатить меньше.',
    h1: 'Блог Shopli',
    sub: 'Гиды по покупкам, подробные сравнения и советы, как заплатить меньше на AliExpress.',
  },
};

const LIST: Record<RegionConfig['lang'], { kinds: Record<string, string>; more: string; none: string }> = {
  en: { kinds: { 'buying-guide': 'Buying Guide', comparison: 'Comparison', seasonal: 'Seasonal', tips: 'Tips' }, more: 'Read more', none: 'No posts yet' },
  he: { kinds: { 'buying-guide': 'מדריך קנייה', comparison: 'השוואה', seasonal: 'עונתי', tips: 'טיפים' }, more: 'קראו עוד', none: 'אין כתבות עדיין' },
  fr: { kinds: { 'buying-guide': 'Guide d’achat', comparison: 'Comparatif', seasonal: 'De saison', tips: 'Conseils' }, more: 'Lire la suite', none: 'Pas encore d’article' },
  de: { kinds: { 'buying-guide': 'Kaufratgeber', comparison: 'Vergleich', seasonal: 'Saisonales', tips: 'Tipps' }, more: 'Weiterlesen', none: 'Noch keine Beiträge' },
  es: { kinds: { 'buying-guide': 'Guía de compra', comparison: 'Comparativa', seasonal: 'De temporada', tips: 'Consejos' }, more: 'Seguir leyendo', none: 'Aún no hay artículos' },
  it: { kinds: { 'buying-guide': 'Guida all’acquisto', comparison: 'Confronto', seasonal: 'Di stagione', tips: 'Consigli' }, more: 'Continua a leggere', none: 'Ancora nessun articolo' },
  ru: { kinds: { 'buying-guide': 'Гид по покупкам', comparison: 'Сравнение', seasonal: 'К сезону', tips: 'Советы' }, more: 'Читать дальше', none: 'Статей пока нет' },
};

export default function BlogIndexPage({ region, config, posts, rtl, hasWeekly, saleReport }: any) {
  const lang = config?.lang || 'en';

  const head = HEAD[lang] || HEAD.en;
  const { title, description } = head;
  const t = LIST[lang];

  const pageUrl = `${SITE_URL}/${region}/blog`;
  const structuredData = breadcrumbJsonLd([
    { name: rtl ? 'דף הבית' : 'Home', url: `${SITE_URL}/${region}` },
    { name: rtl ? 'בלוג' : 'Blog', url: pageUrl },
  ]);

  return (
    <>
      <SeoHead
        region={region as RegionCode}
        path="/blog"
        title={title}
        description={description}
        ogType="website"
        jsonLd={structuredData}
      />
      <Header currentRegion={region} dir={config?.direction} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16">
        <div className="mb-12">
          <h1 className="text-3xl md:text-5xl font-extrabold mb-4" style={{ color: 'var(--shopli-navy)' }}>
            {head.h1}
          </h1>
          <p className="text-lg max-w-2xl" style={{ color: 'var(--shopli-warm-gray)' }}>
            {head.sub}
          </p>
        </div>

        {saleReport && <SaleReportPromo region={region} lang={lang} rtl={rtl} className="mb-8" />}

        {hasWeekly && (
          <Link
            href={`/${region}/weekly`}
            className="block mb-8 rounded-2xl border border-[#141414] bg-orange-50 hover:shadow-lg transition-all p-6 md:p-8"
          >
            <span className="text-xs font-semibold uppercase tracking-wider px-2 py-1 rounded-full bg-[#141414] text-white">
              {rtl ? 'כל יום ראשון' : 'Every Sunday'}
            </span>
            <h2 className="text-xl md:text-2xl font-bold mt-3 mb-2" style={{ color: 'var(--shopli-navy)' }}>
              {rtl ? 'שופלי השבועי: מה נמכר, ומה באמת ירד במחיר' : "The Shopli Weekly: what's selling, and what really got cheaper"}
            </h2>
            <p className="text-base" style={{ color: 'var(--shopli-warm-gray)' }}>
              {rtl
                ? 'הנמכרים הכי מהר השבוע וירידות המחיר האמיתיות, מהמחירים וההזמנות שאנחנו רושמים כל יום.'
                : "This week's fastest sellers and the real price drops, from the prices and orders we record every day."}
            </p>
          </Link>
        )}

        <div className="grid gap-6">
          {posts.map((post: any) => (
            <article key={post.slug} className="bg-white rounded-2xl border border-[#141414] hover:shadow-lg hover:border-orange-200 transition-all p-6 md:p-8">
              <div className="flex flex-col md:flex-row md:items-start gap-6">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider px-2 py-1 rounded-full bg-orange-100 text-orange-700">
                      {t.kinds[post.category] || t.kinds.tips}
                    </span>
                    <time className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }} dateTime={post.publishDate}>
                      {new Date(post.publishDate).toLocaleDateString(lang === 'he' ? 'he-IL' : lang === 'en' ? 'en-US' : lang, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })}
                    </time>
                  </div>
                  <Link href={`/${region}/blog/${post.slug}`}>
                    <h2 className="text-xl md:text-2xl font-bold mb-3 hover:text-orange-600 transition-colors" style={{ color: 'var(--shopli-navy)' }}>
                      {post.title}
                    </h2>
                  </Link>
                  <p className="text-base leading-relaxed mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>
                    {post.excerpt}...
                  </p>
                  <Link href={`/${region}/blog/${post.slug}`} className="text-sm font-semibold text-orange-700 hover:underline inline-flex items-center gap-1">
                    {t.more}
                    {/* "Read more" alone tells search engines and screen readers
                        nothing about the target; the title does. */}
                    <span className="sr-only">: {post.title}</span>
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {posts.length === 0 && (
          <div className="text-center py-12" style={{ color: 'var(--shopli-warm-gray)' }}>
            {t.none}
          </div>
        )}
      </main>

    </>
  );
}

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: ALL_REGIONS.map(({ code }) => ({ params: { region: code } })),
  fallback: 'blocking',
});

export const getStaticProps: GetStaticProps = async ({ params }) => {
  const region = params?.region as string;
  if (!isValidRegion(region)) return { notFound: true, revalidate: 3600 };
  const config = getRegion(region);
  const lang = config.lang || 'en';
  const own = (o: Record<string, string>) => o?.[lang] || o?.en || '';

  const posts = (await getBlogPostsForRegionLive(region)).map((p) => ({
    slug: p.slug,
    category: p.category,
    publishDate: p.publishDate,
    title: localCurrency(own(p.title), region),
    excerpt: localCurrency(own(p.intro).substring(0, 180), region),
  }));

  return {
    props: { region, config, posts, rtl: config.direction === 'rtl', hasWeekly: isWeeklyRegion(region), saleReport: saleReportPromoVisible(todayUtc(), region) },
    // Guides change on deploy, and when the trend engine publishes one.
    revalidate: 3600,
  };
};
