import type { SearchProduct } from './aliexpress';
import { buyCopy } from './buy-copy';
import { euDutyNote, EU_DUTY_SOURCE } from './eu-duty';
import { galleryPhotos } from './img';
import { DUTY_FREE_THRESHOLD_USD, estimateLandedCost, IL_VAT_RATE, TAX_AUTHORITY_CALC_URL } from './landed-cost';
import { signedPrice } from './page-format';
import { promoTerms } from './promo-code';
import { pickReviews, summarizeReviews } from './review-summary';
import type { ProductReviews } from './reviews';
import { priceCheckedLine } from './stored-page';
import { computeVerdict, shownListPrice, verdictLabel, verdictReason, type PricePoint, type VerdictKind } from './verdict';

/** The mall is one page for every region, written in English. */
const LANG = 'en';
const PHOTOS_MAX = 6;
const QUOTES_MAX = 3;

/** What the product page says about a product, for the sheet it opens on in the 3D mall. */
export interface MallProductInfo {
  id: string;
  /** The seller's full title. */
  title: string;
  photos: string[];
  /** Share of buyers who rated it positively, 0 to 100, as AliExpress reports it. Null when it gives none. */
  positive: number | null;
  /** Orders in total. */
  orders: number;
  seller: string;
  freeShipping: boolean;
  /** The seller's own list price, never a price we saw. */
  listPrice: number | null;
  /** When the price was read. */
  checked: string | null;
  coupon: { code: string; terms: string | null } | null;
  check: { kind: VerdictKind; label: string; reason: string; days: number; perDay: number | null };
  /** Import tax for this region, with its official source. */
  tax: { text: string; source: string } | null;
  /** From AliExpress buyers. Null while Shopli does not show their reviews. */
  buyers: {
    average: number;
    ratings: number;
    likes: Array<{ text: string; count: number }>;
    dislikes: Array<{ text: string; count: number }>;
    quotes: Array<{ stars: number; text: string; country: string }>;
  } | null;
}

/** A product's photos, the main one first. */
export const mallGallery = (p: SearchProduct): string[] => galleryPhotos(p.imageUrl, p.images).slice(0, PHOTOS_MAX);

function importTax(region: string, p: SearchProduct): MallProductInfo['tax'] {
  if (region === 'il') {
    const cost = estimateLandedCost({ price: p.price, currency: p.currency, freeShipping: p.freeShipping });
    if (!cost) return null;
    const vat = `${Math.round(IL_VAT_RATE * 100)}% VAT`;
    return {
      text: cost.dutyFree
        ? `An order under $${DUTY_FREE_THRESHOLD_USD} comes into Israel without VAT or customs. This one is under it by itself.`
        : `An order over $${DUTY_FREE_THRESHOLD_USD} pays ${vat} on the way into Israel, and this one is over it by itself.`,
      source: TAX_AUTHORITY_CALC_URL,
    };
  }
  const duty = euDutyNote(region, LANG, p.price);
  return duty && { text: duty.note, source: EU_DUTY_SOURCE };
}

export function mallProductInfo(
  p: SearchProduct,
  { region, symbol, title, history, reviews }: { region: string; symbol: string; title?: string; history: PricePoint[]; reviews: ProductReviews | null },
): MallProductInfo {
  const verdict = computeVerdict({ priceNow: p.price, rating: p.rating, history });
  const said = reviews && reviews.reviews.length ? summarizeReviews(reviews) : null;
  return {
    id: p.id,
    title: title ?? p.originalTitle ?? p.title,
    photos: mallGallery(p),
    positive: p.rating > 0 ? Math.round(p.rating) : null,
    orders: p.volume,
    seller: p.shopName,
    freeShipping: p.freeShipping,
    listPrice: shownListPrice(p),
    checked: priceCheckedLine(p.pricedAt, LANG) ?? buyCopy(LANG).checkedToday,
    coupon: p.promoCode ? { code: p.promoCode.code, terms: promoTerms(p.promoCode, LANG) } : null,
    check: {
      kind: verdict.kind,
      label: verdictLabel(verdict.kind, LANG),
      reason: verdictReason(verdict, LANG, (n) => signedPrice(n, p.currency, symbol, LANG)),
      days: verdict.spanDays,
      perDay: verdict.perDay,
    },
    tax: importTax(region, p),
    buyers: said && {
      average: reviews!.averageStars,
      ratings: reviews!.ratingCount,
      likes: said.praise,
      dislikes: said.concerns,
      quotes: pickReviews(reviews!.reviews).slice(0, QUOTES_MAX).map(({ review }) => ({ stars: review.stars, text: review.text, country: review.country })),
    },
  };
}
