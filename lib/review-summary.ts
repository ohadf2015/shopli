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

export interface Downside {
  /** The buyer's own sentence, with only its spacing and first letter tidied. */
  text: string;
  review: BuyerReview;
}

export interface ReviewSummary {
  /** Tags buyers picked that praise the product, most picked first. */
  praise: Mention[];
  /** Tags AliExpress marks as complaints, most picked first. */
  concerns: Mention[];
  /**
   * Sentences where buyers name a drawback ("the only issue is…", "…but the case
   * is small"), from different reviews, strongest first. Empty when no review on
   * the page names one: the page then says nothing rather than quote praise.
   */
  downsides: Downside[];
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

/**
 * Words buyers use when they name a drawback, in the languages the pages read
 * reviews in. A strong cue names a problem outright. "But" alone is too often
 * praise ("cheap but good"), so it counts only with a mild cue ("a bit",
 * "smaller than expected").
 */
const STRONG =
  /\b(only (issue|problem|thing|downside|con|complaint)|(the )?(issue|problem|downside|drawback|complaint|con) is|however|unfortunately|disappoint\w*|wish (it|they|there)|would be better|could be better|not (very |that |so )?(good|great|comfortable|loud|clear|strong|sturdy|accurate|bright)|(doesn'?t|does not|didn'?t|did not|stopped) work(ing)?|broke|cheap(ly)? made|flimsy|uncomfortable)\b|seul (problème|bémol|défaut)|malheureusement|dommage|déçu|einziger? (nachteil|kritikpunkt|minuspunkt)|leider|enttäusch|único (problema|inconveniente|defecto)|lamentablemente|desafortunadamente|decepcion|unico (problema|difetto)|purtroppo|delus|единственн\w* (минус|недостат|проблем)|к сожалению|разочаров|минус|הבעיה (היחידה )?היא|החיסרון|לצערי|חבל ש|מאכזב/i;
// \b only knows Latin letters, so the word edges here are spelled out for Cyrillic and Hebrew.
const BUT = /(?<!\p{L})(but|though|although|mais|aber|pero|però|ma|но|אבל)(?!\p{L})/iu;
const MILD =
  /\b(a (bit|little)|slightly|smaller than|bigger than|larger than|thinner than|shorter than|longer than|takes (a while|time)|confusing|tricky|loose|tight)\b|un peu|etwas|ein bisschen|un poco|un po|немного|קצת/i;

function downsideScore(sentence: string): number {
  if (ABOUT_DELIVERY.test(sentence)) return 0;
  return (STRONG.test(sentence) ? 3 : 0) + (BUT.test(sentence) ? 2 : 0) + (MILD.test(sentence) ? 1 : 0);
}

/** A buyer's sentences, each long enough to say something and short enough to quote whole. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。])\s+|\n+/)
    .map((x) => x.trim())
    // A review written as one run-on line is quoted by its clauses instead.
    .flatMap((x) => (x.length > 260 ? x.split(/[,;]\s+/) : [x]))
    .map((x) => x.replace(/\s+/g, ' ').trim())
    .map((x) => x.charAt(0).toLocaleUpperCase() + x.slice(1))
    .filter((x) => x.length >= 25 && x.length <= 260);
}

export function findDownsides(reviews: BuyerReview[], max = 2): Downside[] {
  const found: Array<Downside & { score: number }> = [];
  for (const review of reviews) {
    let best: { text: string; score: number } | null = null;
    for (const text of sentences(review.text)) {
      const score = downsideScore(text);
      if (score >= 3 && (!best || score > best.score)) best = { text, score };
    }
    if (best) found.push({ ...best, review });
  }
  return found
    .sort((a, b) => b.score - a.score || a.review.stars - b.review.stars || b.review.helpful - a.review.helpful)
    .slice(0, max)
    .map(({ text, review }) => ({ text, review }));
}

export function summarizeReviews(r: ProductReviews, { maxPraise = 5, maxConcerns = 3 } = {}): ReviewSummary {
  const tags = r.tags || [];
  const concerns = mentions(tags, false, maxConcerns);

  const downsides = findDownsides(r.reviews, concerns.length ? 1 : 2);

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
    downsides,
    topVariant,
    fit: r.fit && r.fit.count > 0 ? r.fit : null,
    withPhotos: r.reviews.filter((x) => x.photos.length > 0).length,
  };
}
