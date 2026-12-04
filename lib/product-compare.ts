import type { SearchProduct } from './aliexpress';

export const MAX_COMPARE_PRODUCTS = 4;
export const MIN_COMPARE_PRODUCTS = 2;

export type CompareSpecKey =
  | 'price'
  | 'originalPrice'
  | 'discount'
  | 'rating'
  | 'volume'
  | 'reviewCount'
  | 'category'
  | 'shopName'
  | 'freeShipping';

export interface CompareSpecRow {
  key: CompareSpecKey;
  label: { en: string; he: string; fr: string; de: string; es: string; it: string };
  /** Raw values per product (for difference detection) */
  values: (string | number | boolean | null)[];
  /** Display strings per product */
  display: string[];
  /** True when at least two products differ on this row */
  differs: boolean;
  /** Index of the "best" value when applicable (lower price, higher rating, etc.) */
  bestIndex: number | null;
}

// Pasted product links: /item/123.html, /i/123.html, ?productIds=123
const PRODUCT_URL_ID = /\/item\/(\d{5,20})|\/(\d{5,20})\.html|[?&]productIds?=(\d{5,20})/;

export function parseCompareIds(idsParam: string | string[] | undefined): string[] {
  if (!idsParam) return [];
  const raw = Array.isArray(idsParam) ? idsParam.join(',') : idsParam;
  return [
    ...new Set(
      raw
        .split(/[,|+\s]+/)
        .map((s) => s.trim())
        .map((s) => s.match(PRODUCT_URL_ID)?.slice(1).find(Boolean) ?? s)
        .filter((s) => /^\d{5,20}$/.test(s))
    ),
  ].slice(0, MAX_COMPARE_PRODUCTS);
}

export function buildCompareShareUrl(
  siteUrl: string,
  region: string,
  productIds: string[]
): string {
  const ids = productIds.filter(Boolean).slice(0, MAX_COMPARE_PRODUCTS).join(',');
  if (!ids) return `${siteUrl}/${region}/compare`;
  return `${siteUrl}/${region}/compare?ids=${encodeURIComponent(ids)}`;
}

function differsValues(values: (string | number | boolean | null)[]): boolean {
  if (values.length < 2) return false;
  const normalized = values.map((v) =>
    v === null || v === undefined || v === '' ? '__empty__' : String(v)
  );
  return new Set(normalized).size > 1;
}

function bestNumericIndex(
  values: (string | number | boolean | null)[],
  prefer: 'min' | 'max'
): number | null {
  let best: number | null = null;
  let bestVal: number | null = null;
  for (let i = 0; i < values.length; i++) {
    const n = typeof values[i] === 'number' ? (values[i] as number) : Number(values[i]);
    if (!Number.isFinite(n) || n <= 0) continue;
    if (
      bestVal === null ||
      (prefer === 'min' && n < bestVal) ||
      (prefer === 'max' && n > bestVal)
    ) {
      bestVal = n;
      best = i;
    }
  }
  return best;
}

function formatPrice(price: number, currency: string, symbol: string): string {
  if (!price || price <= 0) return '—';
  return `${symbol}${price.toFixed(2)}`;
}

/**
 * Build comparison rows with difference highlighting metadata.
 */
export function buildCompareRows(
  products: SearchProduct[],
  currencySymbol: string
): CompareSpecRow[] {
  if (products.length === 0) return [];

  const rows: Omit<CompareSpecRow, 'differs' | 'bestIndex'>[] = [
    {
      key: 'price',
      label: {
        en: 'Price',
        he: 'מחיר',
        fr: 'Prix',
        de: 'Preis',
        es: 'Precio',
        it: 'Prezzo',
      },
      values: products.map((p) => p.price),
      display: products.map((p) => formatPrice(p.price, p.currency, currencySymbol)),
    },
    {
      key: 'originalPrice',
      label: {
        en: "Seller's list price",
        he: 'מחיר מחירון של המוכר',
        fr: 'Prix catalogue du vendeur',
        de: 'Listenpreis des Verkäufers',
        es: 'Precio de lista del vendedor',
        it: 'Prezzo di listino del venditore',
      },
      values: products.map((p) => p.originalPrice),
      display: products.map((p) =>
        p.originalPrice
          ? formatPrice(p.originalPrice, p.currency, currencySymbol)
          : '—'
      ),
    },
    {
      key: 'discount',
      label: {
        en: "Seller's discount",
        he: 'הנחה לפי המוכר',
        fr: 'Réduction du vendeur',
        de: 'Rabatt laut Verkäufer',
        es: 'Descuento del vendedor',
        it: 'Sconto del venditore',
      },
      values: products.map((p) => p.discount || null),
      display: products.map((p) => (p.discount ? `-${p.discount}` : '—')),
    },
    {
      key: 'rating',
      label: {
        en: 'Rating',
        he: 'דירוג',
        fr: 'Note',
        de: 'Bewertung',
        es: 'Valoración',
        it: 'Valutazione',
      },
      values: products.map((p) => p.rating),
      display: products.map((p) =>
        p.rating > 0 ? `${(p.rating / 20).toFixed(1)} / 5` : '—'
      ),
    },
    {
      key: 'volume',
      label: {
        en: 'Orders (sold)',
        he: 'הזמנות (נמכר)',
        fr: 'Commandes',
        de: 'Verkäufe',
        es: 'Pedidos',
        it: 'Ordini',
      },
      values: products.map((p) => p.volume),
      display: products.map((p) =>
        p.volume > 0
          ? p.volume > 999
            ? `${(p.volume / 1000).toFixed(1)}k`
            : String(p.volume)
          : '—'
      ),
    },
    {
      key: 'reviewCount',
      label: {
        en: 'Recent trades',
        he: 'עסקאות אחרונות',
        fr: 'Ventes récentes',
        de: 'Kürzliche Käufe',
        es: 'Ventas recientes',
        it: 'Vendite recenti',
      },
      values: products.map((p) => p.reviewCount),
      display: products.map((p) =>
        p.reviewCount > 0
          ? p.reviewCount > 999
            ? `${(p.reviewCount / 1000).toFixed(1)}k`
            : String(p.reviewCount)
          : '—'
      ),
    },
    {
      key: 'category',
      label: {
        en: 'Category',
        he: 'קטגוריה',
        fr: 'Catégorie',
        de: 'Kategorie',
        es: 'Categoría',
        it: 'Categoria',
      },
      values: products.map((p) => p.categoryPath || p.category || null),
      display: products.map((p) => p.categoryPath || p.category || '—'),
    },
    {
      key: 'shopName',
      label: {
        en: 'Shop',
        he: 'חנות',
        fr: 'Boutique',
        de: 'Shop',
        es: 'Tienda',
        it: 'Negozio',
      },
      values: products.map((p) => p.shopName || null),
      display: products.map((p) => p.shopName || '—'),
    },
    {
      key: 'freeShipping',
      label: {
        en: 'Free shipping',
        he: 'משלוח חינם',
        fr: 'Livraison gratuite',
        de: 'Kostenloser Versand',
        es: 'Envío gratis',
        it: 'Spedizione gratuita',
      },
      values: products.map((p) => p.freeShipping),
      display: products.map((p) => (p.freeShipping ? '✓' : '—')),
    },
  ];

  return rows.map((row) => {
    let bestIndex: number | null = null;
    if (row.key === 'price') bestIndex = bestNumericIndex(row.values, 'min');
    else if (row.key === 'rating' || row.key === 'volume' || row.key === 'reviewCount') {
      bestIndex = bestNumericIndex(row.values, 'max');
    } else if (row.key === 'discount') {
      // Higher discount percentage is better
      const nums = row.values.map((v) => {
        if (v == null) return null;
        const n = parseFloat(String(v).replace('%', ''));
        return Number.isFinite(n) ? n : null;
      });
      bestIndex = bestNumericIndex(nums, 'max');
    }

    return {
      ...row,
      differs: differsValues(row.values),
      bestIndex,
    };
  });
}

export function comparePageTitle(
  products: SearchProduct[],
  lang: string
): string {
  if (products.length === 0) {
    return lang === 'he' ? 'השוואת מוצרים | Shopli' : 'Compare Products | Shopli';
  }
  const names = products.map((p) => {
    const t = p.title;
    return t.length > 40 ? t.slice(0, 37) + '…' : t;
  });
  if (lang === 'he') {
    return `השוואה: ${names.join(' vs ')} | Shopli`;
  }
  return `Compare: ${names.join(' vs ')} | Shopli`;
}

export function comparePageDescription(
  products: SearchProduct[],
  currencySymbol: string,
  lang: string
): string {
  if (products.length === 0) {
    return lang === 'he'
      ? 'השוו מוצרים מאליאקספרס זה לצד זה — מחיר, דירוג, הנחות ועוד. קבלו החלטת קנייה חכמה.'
      : 'Compare AliExpress products side by side — price, rating, discounts and more. Make a smarter purchase decision.';
  }
  const price = (p: SearchProduct) => `${currencySymbol}${p.price.toFixed(2)}`;
  const short = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
  const clamp = (s: string) => (s.length > 160 ? s.slice(0, 159).trimEnd() + '…' : s);
  if (products.length === 1) {
    const [p] = products;
    return clamp(
      lang === 'he'
        ? `${short(p.title, 70)} ב-${price(p)}. הוסיפו מוצר נוסף כדי להשוות מחיר, דירוג, מכירות וחנות.`
        : `${short(p.title, 70)} at ${price(p)}. Add another product to compare price, rating, sales and shop side by side.`
    );
  }
  const n = Math.floor(90 / products.length);
  const items = products.map((p) => `${short(p.title, n)} (${price(p)})`).join(' vs ');
  return clamp(
    lang === 'he'
      ? `השוואה: ${items}. מחיר, דירוג, מכירות וחנות זה לצד זה.`
      : `Compare ${items}. Price, rating, sales and shop side by side.`
  );
}

export function compareNoindex(products: SearchProduct[]): boolean {
  return products.length < MIN_COMPARE_PRODUCTS;
}

/**
 * Pick the "Our pick" winner: most differing-spec wins, price tie-break.
 * Used above-fold so bounce visitors see a primary exit before the table.
 */
export function pickBestCompareProduct(
  products: SearchProduct[],
  rows: CompareSpecRow[]
): { product: SearchProduct; wins: number; index: number } | null {
  if (products.length < MIN_COMPARE_PRODUCTS) return null;
  const wins = products.map(
    (_, i) => rows.filter((r) => r.differs && r.bestIndex === i).length
  );
  let best = 0;
  for (let i = 1; i < products.length; i++) {
    if (
      wins[i] > wins[best] ||
      (wins[i] === wins[best] && products[i].price < products[best].price)
    ) {
      best = i;
    }
  }
  return { product: products[best], wins: wins[best], index: best };
}
