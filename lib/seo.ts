import { REGIONS, RegionCode, type RegionConfig } from './regions';
import { SHARE_COPY, SHARE_SIZE, shareImageAlt, shareImageFile } from './share-image';
import { googleName } from './titles';

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.tryshopli.com';
export const SITE_NAME = 'Shopli';
/** Pinterest's domain-claim code. */
export const PINTEREST_VERIFY: string = '86d2b48cfbfa2ccfe25f0ced2034157d';
export const BRAND_PROFILES = [
  { name: 'X', url: 'https://x.com/tryshopli' },
  { name: 'Pinterest', url: 'https://www.pinterest.com/tryshopli/' },
  { name: 'Bluesky', url: 'https://bsky.app/profile/tryshopli.bsky.social' },
];
export const SITE_TAGLINE = 'AI-curated AliExpress deals';
export const defaultShareImage = (lang: RegionConfig['lang'] = 'en'): string => `${SITE_URL}/${shareImageFile(lang)}`;
export const OG_IMAGE_URL = defaultShareImage();

export function getPageUrl(region: RegionCode, path = '') {
  return `${SITE_URL}/${region}${path}`;
}

export function getCanonical(region: RegionCode, path = '') {
  return getPageUrl(region, path);
}

export function getHreflangTags(region: RegionCode, path: string, only?: string[]) {
  const tags: Array<{ rel: string; hrefLang: string; href: string }> = [];

  for (const [code, config] of Object.entries(REGIONS)) {
    if (only && !only.includes(code)) continue;
    tags.push({
      rel: 'alternate',
      hrefLang: config.hreflang,
      href: `${SITE_URL}/${code}${path}`,
    });
  }

  // x-default = English (Europe)
  if (!only || only.includes('eu')) tags.push({
    rel: 'alternate',
    hrefLang: 'x-default',
    href: `${SITE_URL}/eu${path}`,
  });

  tags.push({ rel: 'canonical', hrefLang: '', href: `${SITE_URL}/${region}${path}` });

  return tags;
}

export function renderHreflangLinks(region: RegionCode, path: string): string {
  return getHreflangTags(region, path)
    .map(t => t.rel === 'canonical'
      ? `<link rel="canonical" href="${t.href}" />`
      : `<link rel="${t.rel}" hrefLang="${t.hrefLang}" href="${t.href}" />`
    )
    .join('\n');
}

/**
 * Search results cut a description at roughly 160 characters, mid-word.
 * Product descriptions are built from raw AliExpress titles and ran 163–177
 * characters, so end them on a word boundary instead.
 */
export function clampDescription(text: string, max = 160): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:·–—-]+$/, '')}…`;
}

interface SeoProps {
  region: RegionCode;
  path?: string;
  title?: string;
  description?: string;
  image?: string;
  ogType?: 'website' | 'article' | 'product';
  canonical?: string;
  noindex?: boolean;
  /** Out of Google only; other search engines and AI assistants still index the page. */
  hideFromGoogle?: boolean;
  articlePublishedTime?: string;
  articleModifiedTime?: string;
  /** false: no alternates (non-regional pages); a region list: alternates for those regions only */
  hreflang?: boolean | string[];
}

/**
 * The US and UK pages repeat the /eu text with other prices, so Google is shown /eu only. The two
 * home pages stay, and so do trend pages and the sale report, which differ per region.
 */
export const isEnglishCopy = (pathname: string): boolean =>
  /^\/(us|uk)\/(?!trend\/|product\/|aliexpress-)./.test(pathname);

export function getSeoHead(props: SeoProps) {
  const {
    region,
    path = '',
    title,
    description,
    image,
    ogType = 'website',
    canonical,
    noindex = false,
    articlePublishedTime,
    articleModifiedTime,
    hreflang = true,
  } = props;

  const config = REGIONS[region];
  const url = canonical || getCanonical(region, path);
  const hideFromGoogle = props.hideFromGoogle ?? isEnglishCopy(new URL(url).pathname);
  const finalTitle = title || config?.meta?.title || SITE_NAME;
  const finalDesc = clampDescription(description || config?.meta?.description || SITE_TAGLINE);
  const finalImage = image || defaultShareImage(config?.lang);
  const shareLang = (Object.keys(SHARE_COPY) as Array<keyof typeof SHARE_COPY>).find((l) => defaultShareImage(l) === finalImage);

  const meta: Array<{
    tag: 'meta' | 'link';
    name?: string;
    property?: string;
    rel?: string;
    hrefLang?: string;
    href?: string;
    content?: string;
  }> = [
    { tag: 'meta', name: 'description', content: finalDesc },
    { tag: 'meta', property: 'og:site_name', content: SITE_NAME },
    { tag: 'meta', property: 'og:title', content: finalTitle },
    { tag: 'meta', property: 'og:description', content: finalDesc },
    { tag: 'meta', property: 'og:url', content: url },
    { tag: 'meta', property: 'og:type', content: ogType },
    { tag: 'meta', property: 'og:image', content: finalImage },
    ...(shareLang
      ? [
          { tag: 'meta' as const, property: 'og:image:width', content: String(SHARE_SIZE.width) },
          { tag: 'meta' as const, property: 'og:image:height', content: String(SHARE_SIZE.height) },
          { tag: 'meta' as const, property: 'og:image:alt', content: shareImageAlt(shareLang) },
          { tag: 'meta' as const, name: 'twitter:image:alt', content: shareImageAlt(shareLang) },
        ]
      : []),
    { tag: 'meta', property: 'og:locale', content: (config?.locale || 'en').replace('-', '_').replace('_EU', '_GB') },
    { tag: 'meta', name: 'twitter:card', content: 'summary_large_image' },
    { tag: 'meta', name: 'twitter:title', content: finalTitle },
    { tag: 'meta', name: 'twitter:description', content: finalDesc },
    { tag: 'meta', name: 'twitter:image', content: finalImage },
  ];

  // Without max-image-preview:large, Google Discover shows a thumbnail at most.
  meta.push({ tag: 'meta', name: 'robots', content: noindex ? 'noindex, follow' : 'max-image-preview:large' });
  if (hideFromGoogle) meta.push({ tag: 'meta', name: 'googlebot', content: 'noindex, follow' });

  if (articlePublishedTime) {
    meta.push({ tag: 'meta', property: 'article:published_time', content: articlePublishedTime });
  }
  if (articleModifiedTime) {
    meta.push({ tag: 'meta', property: 'article:modified_time', content: articleModifiedTime });
  }

  // hreflang + canonical (prefer explicit canonical when provided, e.g. share URLs with query params)
  // Non-regional pages (e.g. /deals) pass hreflang: false — canonical only, no alternates.
  if (!hreflang) {
    meta.push({ tag: 'link', rel: 'canonical', href: url });
  }
  for (const t of hreflang ? getHreflangTags(region, path, Array.isArray(hreflang) ? hreflang : undefined) : []) {
    if (t.rel === 'canonical') {
      meta.push({ tag: 'link', rel: 'canonical', href: canonical || t.href });
    } else {
      meta.push({ tag: 'link', rel: t.rel, hrefLang: t.hrefLang, href: t.href });
    }
  }

  return {
    title: finalTitle,
    meta,
  };
}

// ------------------------------------------------------------------
// Structured data (JSON-LD) helpers
// ------------------------------------------------------------------

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/logo.svg`,
    sameAs: [
      // Only channels verified to exist (t.me/s/<name> -> HTTP 200).
      'https://t.me/shoppingisraelnew',
      'https://t.me/shopli_es',
      'https://t.me/shopli_it',
      ...BRAND_PROFILES.map((p) => p.url),
    ],
  };
}

export function websiteJsonLd(searchTargetUrl?: string, region: RegionCode = 'eu') {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: REGIONS[region]?.locale || 'en',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate:
          searchTargetUrl ||
          `${SITE_URL}/${region}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/** Absolute OG image URL for a collection/category (dynamic 1200×630). */
export function getCollectionOgImage(
  slug: string,
  title?: string,
  lang?: string
): string {
  const params = new URLSearchParams();
  if (title) params.set('title', title);
  if (lang) params.set('lang', lang);
  const qs = params.toString();
  return `${SITE_URL}/api/og/${encodeURIComponent(slug)}${qs ? `?${qs}` : ''}`;
}

/** Absolute OG image URL for a product PDP (dynamic 1200×630). */
export function getProductOgImage({
  title,
  price,
  currencySymbol,
  drop,
  image,
  lang,
}: {
  title: string;
  price?: number;
  currencySymbol?: string;
  /** A drop proven by our own readings. The seller's list price never goes on the card. */
  drop?: { wasPrice: number; pct: number } | null;
  image?: string;
  lang?: string;
}): string {
  const params = new URLSearchParams();
  params.set('title', title);
  if (price != null) params.set('price', String(price));
  if (currencySymbol) params.set('currencySymbol', currencySymbol);
  if (drop) {
    params.set('was', drop.wasPrice.toFixed(2));
    params.set('drop', String(drop.pct));
  }
  if (image) params.set('image', image);
  if (lang) params.set('lang', lang);
  return `${SITE_URL}/api/og/product?${params.toString()}`;
}

/** ItemList schema for product grids (collection / home sections). */
export function itemListJsonLd(
  name: string,
  url: string,
  items: Array<{ name: string; url: string; image?: string; position?: number }>
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    url,
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: item.position ?? i + 1,
      name: item.name,
      url: item.url,
      ...(item.image ? { image: item.image } : {}),
    })),
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function articleJsonLd({
  headline,
  description,
  url,
  image,
  datePublished,
  dateModified,
}: {
  headline: string;
  description: string;
  url: string;
  image?: string;
  datePublished?: string;
  dateModified?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description,
    image: image || OG_IMAGE_URL,
    datePublished,
    dateModified: dateModified || datePublished,
    author: { '@type': 'Organization', name: SITE_NAME },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.svg` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
  };
}

export function blogPostingJsonLd({
  headline,
  description,
  url,
  image,
  datePublished,
  dateModified,
  citations,
}: {
  headline: string;
  description: string;
  url: string;
  image?: string;
  datePublished?: string;
  dateModified?: string;
  citations?: Array<{ name: string; url: string }>;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline,
    description,
    image: image || OG_IMAGE_URL,
    datePublished,
    dateModified: dateModified || datePublished,
    author: { '@type': 'Organization', name: SITE_NAME },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.svg` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    ...(citations?.length ? { citation: citations.map((c) => ({ '@type': 'CreativeWork', ...c })) } : {}),
  };
}

/**
 * FAQPage for the Q&A already written into each buying guide. Answering
 * questions in structured form is what gets a page quoted in AI Overviews and
 * assistant answers, which is the traffic this site is chasing.
 *
 * Returns null for an empty list — an FAQPage with no mainEntity is invalid
 * structured data, so callers should drop it rather than emit an empty shell.
 */
export function faqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  const entries = faqs.filter((f) => f.question?.trim() && f.answer?.trim());
  if (entries.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

/** Thirty days from when the price was read. */
export const priceValidUntil = (readAt: number) => new Date(readAt + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

export function productJsonLd({
  title,
  description,
  image,
  url,
  brand,
  seller,
  price,
  currency,
  availability = 'https://schema.org/InStock',
  sku,
  region,
  priceValidUntil: priceValidUntilDate,
}: {
  title: string;
  description?: string;
  image?: string | string[];
  url: string;
  brand?: string;
  /** Store name; not the product's brand. */
  seller?: string;
  price?: number;
  currency?: string;
  availability?: string;
  sku?: string;
  /** Region code for localized shipping/seller hints (e.g. 'il') */
  region?: string;
  /** ISO date YYYY-MM-DD; defaults to +30 days for deal freshness */
  priceValidUntil?: string;
}) {
  const validUntil = priceValidUntilDate || priceValidUntil(Date.now());

  const shipCountry =
    region && REGIONS[region as RegionCode]
      ? REGIONS[region as RegionCode].defaultShipTo
      : undefined;

  const offer =
    price !== undefined && currency
      ? {
          '@type': 'Offer',
          url,
          priceCurrency: currency,
          price: Number(price).toFixed(2),
          availability,
          priceValidUntil: validUntil,
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: seller || 'AliExpress' },
          ...(shipCountry
            ? {
                shippingDetails: {
                  '@type': 'OfferShippingDetails',
                  shippingDestination: {
                    '@type': 'DefinedRegion',
                    addressCountry: shipCountry,
                  },
                },
              }
            : {}),
        }
      : undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: googleName(title),
    description: description || title,
    image: image || OG_IMAGE_URL,
    brand: brand ? { '@type': 'Brand', name: brand } : undefined,
    sku: sku ? String(sku) : undefined,
    offers: offer,
    url,
  };
}

export function productListJsonLd(products: ReturnType<typeof productJsonLd>[]) {
  return products;
}

/**
 * ProductGroup schema for multi-product comparison pages.
 * @see https://schema.org/ProductGroup
 */
export function productGroupJsonLd({
  name,
  description,
  url,
  products,
}: {
  name: string;
  description: string;
  url: string;
  products: Array<{
    title: string;
    description?: string;
    image?: string;
    url: string;
    brand?: string;
    price?: number;
    currency?: string;
  }>;
}) {
  const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];

  const hasVariant = products.map((p) => {
    const offer =
      p.price !== undefined && p.currency
        ? {
            '@type': 'Offer',
            url: p.url,
            priceCurrency: p.currency,
            price: Number(p.price).toFixed(2),
            availability: 'https://schema.org/InStock',
            priceValidUntil: validUntil,
            itemCondition: 'https://schema.org/NewCondition',
            seller: { '@type': 'Organization', name: p.brand || 'AliExpress' },
          }
        : undefined;

    return {
      '@type': 'Product',
      name: googleName(p.title),
      description: p.description || p.title,
      image: p.image || OG_IMAGE_URL,
      brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
      offers: offer,
      url: p.url,
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'ProductGroup',
    name,
    description,
    url,
    productGroupID: `compare-${products.length}`,
    variesBy: ['https://schema.org/price'],
    hasVariant,
  };
}

/** ItemList plus one Product per card for a listing page; no ratings on listings (docs/PDP-V1-SPEC.md). */
export function listingProductsJsonLd(
  name: string,
  pageUrl: string,
  region: string,
  currency: string,
  items: Array<{ id: string; title: string; imageUrl: string; price: number }>
): Record<string, unknown>[] {
  if (items.length === 0) return [];
  const pdp = (id: string) => `${SITE_URL}/${region}/product/${encodeURIComponent(id)}`;
  return [
    itemListJsonLd(
      name,
      pageUrl,
      items.map((p) => ({ name: p.title, url: pdp(p.id), image: p.imageUrl || undefined }))
    ),
    ...items.map((p) =>
      productJsonLd({
        title: p.title,
        description: p.title,
        image: p.imageUrl || undefined,
        url: pdp(p.id),
        price: p.price,
        currency,
        region,
        sku: p.id,
      })
    ),
  ];
}

const TITLE_BUDGET = 60;

export function productPageTitle(productTitle: string): string {
  const suffix = ` | ${SITE_NAME}`;
  const max = TITLE_BUDGET - suffix.length;
  const t = productTitle.trim().replace(/\s+/g, ' ');
  if (t.length <= max) return t + suffix;
  const cut = t.slice(0, max - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(' '));
  return (atWord.length >= max * 0.6 ? atWord : cut).trimEnd() + '…' + suffix;
}
