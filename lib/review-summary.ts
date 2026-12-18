/**
 * What a shopper needs from a product's buyer reviews before deciding, worked
 * out from the reviews themselves. Pure, so it can be tested.
 *
 * Every line it returns is a count or a quote from AliExpress buyers. Nothing
 * here scores, ranks or rewrites a review, and none of it is structured data:
 * the page labels each part with where it came from.
 */
import type { BuyerReview, BuyerTag, FitSplit, ProductReviews } from './reviews';
import { tagKey } from './buyer-voice';

export interface Mention {
  text: string;
  count: number;
}

export interface ReviewSummary {
  /** Tags buyers picked that praise the product, most picked first. */
  praise: Mention[];
  /** Tags AliExpress marks as complaints, most picked first. */
  concerns: Mention[];
  /** The lowest-rated written review below five stars, shown when no complaint tag says it. */
  critical: BuyerReview | null;
  /** The version most of these reviews were for, when it is a real majority of at least two. */
  topVariant: { label: string; count: number; of: number } | null;
  fit: FitSplit | null;
  /** Reviews that have at least one photo. */
  withPhotos: number;
}

/** Praise of the parcel, the seller or nothing in particular, in the languages the pages use. */
const GENERIC = new Set([
  'excellent', 'satisfactory', 'highly recommended', 'recommended', 'as described', 'matches description',
  'very good', 'good', 'nice', 'great', 'beautiful', 'perfect', 'good product',
]);
const ABOUT_DELIVERY =
  /deliver|shipping|shipped|arriv|seller|packag|parcel|courier|livrais|vendeu|colis|emball|liefer|versand|verkäufer|verpack|envío|envio|entrega|vendedor|paquete|embal|spedizion|consegna|vendit|pacco|imball|доставк|продав|упаков|посылк|משלוח|מוכר|אריזה|חבילה|הגיע/i;

export function isGenericTag(text: string): boolean {
  const key = tagKey(text);
  return !key || GENERIC.has(key) || ABOUT_DELIVERY.test(key);
}

function mentions(tags: BuyerTag[], positive: boolean, max: number): Mention[] {
  const seen = new Set<string>();
  const out: Mention[] = [];
  for (const t of [...tags].sort((a, b) => b.count - a.count)) {
    if (t.positive !== positive || isGenericTag(t.text)) continue;
    const key = tagKey(t.text);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text: t.text.trim().replace(/[.!]+$/, ''), count: t.count });
    if (out.length >= max) break;
  }
  return out;
}

/** "Color:LP40 white Ships From:spain" -> "Color: LP40 white". Where it ships from says nothing about the item. */
export function variantLabel(raw: string): string {
  return raw
    .replace(/\s*(Ships From|Envío desde|Expédition depuis|Versand aus|Spedizione da|Место отправки|נשלח מ)\s*:.*$/i, '')
    .replace(/\s*:\s*/g, ': ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function summarizeReviews(r: ProductReviews, { maxPraise = 5, maxConcerns = 3 } = {}): ReviewSummary {
  const tags = r.tags || [];
  const concerns = mentions(tags, false, maxConcerns);

  const below = r.reviews.filter((x) => x.stars < 5 && x.text.length >= 40);
  const critical = concerns.length ? null : below.sort((a, b) => a.stars - b.stars)[0] || null;

  const variants = new Map<string, number>();
  for (const x of r.reviews) {
    const v = variantLabel(x.variant || '');
    if (v) variants.set(v, (variants.get(v) || 0) + 1);
  }
  const counted = [...variants.values()].reduce((a, b) => a + b, 0);
  const [best] = [...variants.entries()].sort((a, b) => b[1] - a[1]);
  const topVariant =
    best && best[1] >= 2 && best[1] * 2 > counted ? { label: best[0], count: best[1], of: counted } : null;

  return {
    praise: mentions(tags, true, maxPraise),
    concerns,
    critical,
    topVariant,
    fit: r.fit && r.fit.count > 0 ? r.fit : null,
    withPhotos: r.reviews.filter((x) => x.photos.length > 0).length,
  };
}
