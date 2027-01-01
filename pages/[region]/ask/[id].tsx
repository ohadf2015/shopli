import type { GetServerSideProps, InferGetServerSidePropsType } from 'next';
import { waitUntil } from '@vercel/functions';
import AskVote from '../../../components/AskVote';
import Header from '../../../components/Header';
import SeoHead from '../../../components/SeoHead';
import { getProductsByIds } from '../../../lib/aliexpress';
import { capped } from '../../../lib/api-cache';
import { askPath } from '../../../lib/ask';
import { askCopy } from '../../../lib/ask-copy';
import { isAskToken } from '../../../lib/ask-store';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from '../../../lib/cache';
import { tagged } from '../../../lib/call-source';
import { getDemoProductById } from '../../../lib/demo-products';
import { cdnImage } from '../../../lib/img';
import { signedPrice } from '../../../lib/page-format';
import { resolvePdpProduct } from '../../../lib/pdp';
import { getProductCopy, saveProductCopy } from '../../../lib/product-copy';
import { getRegion, isValidRegion, type RegionCode, type RegionConfig } from '../../../lib/regions';
import { getProductOgImage } from '../../../lib/seo';
import { oldPriceDay, priceCheckedLine, storedPage } from '../../../lib/stored-page';
import { headlineTitle } from '../../../lib/titles';
import { getPriceHistory } from '../../../lib/trend-velocity';
import { computeVerdict, verdictLabel, verdictReason } from '../../../lib/verdict';

interface AskPageProps {
  region: RegionCode;
  config: RegionConfig;
  productId: string;
  token: string;
  title: string;
  image: string;
  price: string;
  ogImage: string;
  /** Null when the price was read too long ago to judge it. */
  verdict: { label: string; reason: string } | null;
  checkedOn: string | null;
}

/** One product and one question, opened from a friend's message. */
export default function AskPage({ region, config, productId, token, title, image, price, ogImage, verdict, checkedOn }: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const rtl = config.direction === 'rtl';
  const copy = askCopy(config.lang);
  return (
    <>
      <SeoHead
        region={region}
        path={askPath(region, productId, token).replace(`/${region}`, '')}
        title={`${copy.question} ${title}`}
        description={[price, verdict?.reason].filter(Boolean).join(' ')}
        image={ogImage}
        hreflang={false}
        noindex
      />
      <Header currentRegion={region} dir={config.direction} hideSearch />
      <main
        dir={config.direction}
        className="mx-auto max-w-md px-4 pt-4 pb-16"
        style={{ fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined, color: 'var(--shopli-navy)' }}
      >
        <h1 className="m-0 text-3xl font-bold leading-tight tracking-tight">{copy.question}</h1>
        <p className="mt-1 mb-4 text-[15px]" style={{ color: 'var(--shopli-warm-gray)' }}>{copy.intro}</p>

        <div className="ask-product">
          {image && <img src={image} alt="" width={480} height={480} className="ask-photo" />}
          <div className="p-4">
            <p className="m-0 text-base font-semibold leading-snug line-clamp-2">{title}</p>
            <p className="price-mono mt-1 mb-0 text-3xl font-bold" style={{ color: 'var(--shopli-ink)' }}><bdi>{price}</bdi></p>
            {verdict && <p className="mt-2 mb-0 text-sm leading-snug"><strong>{verdict.label}.</strong> {verdict.reason}</p>}
            {checkedOn && <p className="mt-1 mb-0 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{checkedOn}</p>}
          </div>
        </div>

        <div className="mt-4">
          <AskVote key={token} region={region} lang={config.lang} productId={productId} token={token} />
        </div>
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps<AskPageProps> = tagged('pdp', async (context) => {
  const region = String(context.params?.region) as RegionCode;
  const productId = String(context.params?.id || '');
  if (!isValidRegion(region) || !productId) return { notFound: true };
  const token = context.query.a;
  // Without its question the link is only a product.
  if (!isAskToken(token)) return { redirect: { destination: `/${region}/product/${encodeURIComponent(productId)}`, permanent: false } };

  const config = getRegion(region);
  const product = (await storedPage(productId, region)) ?? (await resolvePdpProduct(productId, region, config.currency, {
    getProductsByIds: async (ids, r) => {
      const found = await getProductsByIds(ids, r);
      if (found[0]) waitUntil(saveProductCopy(r, found[0]));
      return found;
    },
    getStoredProduct: getProductCopy,
    getDemoProductById,
    liveBudgetMs: 3000,
  }));
  if (!product) return { notFound: true };

  const history = await capped(getPriceHistory(productId, region), [], 1500);
  cacheIfNotEmpty(context.res, true, PRICE_PAGE_CACHE);
  const { lang, currencySymbol } = config;
  const currency = product.currency || config.currency;
  const money = (n: number) => signedPrice(n, currency, currencySymbol, lang);
  const verdict = computeVerdict({ priceNow: product.price, rating: product.rating, history });
  return {
    props: {
      region,
      config: JSON.parse(JSON.stringify(config)),
      productId,
      token,
      title: config.direction === 'rtl' ? product.title : headlineTitle(product.title),
      image: product.imageUrl ? cdnImage(product.imageUrl, 480) : '',
      price: money(product.price),
      ogImage: getProductOgImage({ title: product.title, price: product.price, currencySymbol, image: product.imageUrl || undefined, lang }),
      // A product too new to our records has nothing to say about its price.
      verdict: oldPriceDay(product.pricedAt) || verdict.kind === 'new' ? null : { label: verdictLabel(verdict.kind, lang), reason: verdictReason(verdict, lang, money) },
      checkedOn: priceCheckedLine(product.pricedAt, lang),
    },
  };
});
