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

/**
 * AliExpress machine-translates its buyer tags into Hebrew, and some come back
 * garbled: vowel marks (niqqud) dropped onto the wrong word ("שָׁחוֹר", "black",
 * where buyers wrote "oily"), or an Arabic word left inside ("מרطب היטב").
 * Each garbled tag seen on the Israeli pages is matched here, by the tag id
 * AliExpress gives it, to the English tag it stands for, and written as that
 * meaning in plain Hebrew. Tags that only carry stray vowel marks on the right
 * word ("יָפֶה") lose the marks.
 */
const GARBLED_HEBREW_TAGS: Record<string, string> = {
  "אֵפוֹק": "יעיל", // effective
  "יָפֶה": "יפה", // beautiful
  "מְרַגִיע": "משביע רצון", // satisfied
  "מִעֲלִיָה": "שימושי", // useful
  "טוֹב": "טוב", // good
  "מְסִירָה": "משביע רצון", // satisfactory
  "מָחוֹזֶה": "מרווח", // spacious
  "רוּחַ שָׁלוֹם": "משביע רצון", // satisfied
  "נוֹחַ": "נוח", // comfortable
  "בְּחִינָת": "מושלם", // perfect
  "מְרוּצָה": "משביע רצון", // satisfied
  "מְקַבֵּל": "משביע רצון", // satisfactory
  "עָמִיד": "עמיד", // durable
  "חַם": "חם", // warm
  "אוֹרִגִינָל": "מקורי", // authentic
  "קַומְפָקִיט": "קומפקטי", // compact
  "מְשׂוֹעֵן": "משביע רצון", // satisfying
  "הַצָרִיך": "סביר", // decent
  "מִלְפָּנִים": "מומלץ", // recommended
  "תוֹרֵם": "מושלם", // perfect
  "מְשׂוֹך": "מהנה", // enjoyable
  "מְעוּלֶה": "מעולה", // excellent
  "מְקַיֵם": "משביע רצון", // satisfactory
  "מְאוֹרֵג": "מרווח", // spacious
  "לְעוֹלָה": "שמיש", // usable
  "רוּחַמָה": "משביע רצון", // satisfied
  "חָדִי": "חד", // sharp
  "מְאוּתָר": "שימושי", // useful
  "מְעוּצָב": "משביע רצון", // satisfied
  "לְחוּלָל": "רך", // soft
  "מְסִיר": "משביע רצון", // satisfying
  "אֵיכוּת": "מסוגנן", // stylish
  "סוּפֶּר": "סופר", // (no id match)
  "מַצָבָה טובה": "במצב טוב", // good condition
  "חָרוּם": "בהיר", // bright
  "מְשׂוֹבֵע": "משביע רצון", // satisfying
  "מַעֲשִׂי": "מעשי", // practical
  "קַומְפָּקט": "קומפקטי", // compact
  "מְשַׂבֵּח": "משביע רצון", // satisfactory
  "אַהוֹב": "אהוב", // (no id match)
  "לְהִשׁתַמֵשׁ": "שמיש", // usable
  "מְעִיל": "שימושי", // useful
  "אֵיכָה": "יעיל", // effective
  "כָּלִי": "קטן", // small
  "מִלְחָכָה": "מומלץ", // recommended
  "מְלַאֵיָה": "מומלץ", // recommended
  "חָתָר": "יפה", // pretty
  "בָּקַשׁ": "אהוב", // love
  "בָּהִיר": "בהיר", // bright
  "יָחָשׁ": "חד", // sharp
  "מרطب היטב": "מעניק לחות", // hydrates well
  "מְסִיחָט": "משביע רצון", // satisfying
  "נַעֲשֶׂה": "נעים", // pleasing
  "נִהַב": "אהוב", // loved
  "מְחוֹלָט": "מומלץ", // recommend
  "אָכִיל": "בסדר", // ok
  "מְנַעֲלָה": "מגניב", // cool
  "רַב תַאֲוִית": "רב-תכליתי", // versatile
  "חָסוֹן": "יציב", // sturdy
  "מִעֲשִׂי": "שימושי", // useful
  "גָדוֹל": "נהדר", // great
  "רַדִידָה": "דק מאוד", // very thin
  "אֲטִימוּת": "עמיד למים", // waterproof
  "מְעַצֵב": "שימושי", // useful
  "שָׁחוֹר": "שומני", // oily
  "קַפְטָק": "קומפקטי", // compact
  "מְשַׁבֵּח": "משביע רצון", // satisfactory
  "רַב תַפָנִים": "רב-תכליתי", // versatile
  "מְרחָק": "מרווח", // spacious
  "לְלַאֲפִילָה": "ללא כאב", // painless
  "חָסִיד": "יציב", // sturdy
  "נְעִיל": "מהנה", // enjoyable
  "מְסַגִּי": "מרתק", // engaging
  "מְלוּבָד": "משביע רצון", // satisfied
  "יְלָנִי": "חמוד", // cute
  "מְנוֹצָח": "מומלץ", // recommendable
  "קַל מִשׁקָל": "קל משקל", // lightweight
  "נָשִׂיא": "נייד", // portable
  "מְעַלִית": "שימושי", // useful
  "לְחוּט": "רך", // soft
  "נָהֲרָג": "מקסים", // adorable
  "מְחוֹלֵט": "מומלץ", // recommend
  "נַכְפִי": "סביר", // adequate
  "אָתְרוֹקִי": "אטרקטיבי", // attractive
  "נָשִׂי": "נייד", // portable
  "נַעֲמִית": "נעים", // pleasing
  "מַשׂפָּט": "אטרקטיבי", // attractive
  "אָטִירָה": "אטרקטיבי", // attractive
  "אַחַט": "יפה", // pretty
  "אִינְטֶראַקטִיבִי": "אינטראקטיבי", // interactive
  "רוּחָנִי": "משביע רצון", // satisfied
  "חָדָשׁ": "חמוד", // cute
  "יַחַד": "עוצמתי", // powerful
  "יָפוּחַ": "יקר", // expensive
  "מְאוּשָׁר": "סביר", // adequate
  "זַעֲיר": "זעיר", // tiny
};

const NIQQUD = /[\u0591-\u05C7]/;
const ARABIC = /[\u0600-\u06FF]/;

/**
 * A buyer tag as it should be shown, or null when it carries vowel marks or
 * Arabic letters and is not a known garbled tag. Such a tag may be the right
 * word with stray marks, but it may as well be the wrong word ("שָׁחוֹר" for
 * "oily"), so an unknown one is left out rather than shown as gibberish.
 */
export function readableTag(text: string): string | null {
  const t = text.trim();
  const fixed = GARBLED_HEBREW_TAGS[t];
  if (fixed) return fixed;
  return NIQQUD.test(t) || ARABIC.test(t) ? null : t;
}

function mentions(tags: BuyerTag[], positive: boolean, max: number): Mention[] {
  const seen = new Set<string>();
  const out: Mention[] = [];
  for (const t of [...tags].sort((a, b) => b.count - a.count)) {
    const text = readableTag(t.text);
    if (text === null || t.positive !== positive || isGenericTag(text)) continue;
    const key = tagKey(text);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text: text.replace(/[.!]+$/, ''), count: t.count });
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
  /\b(only (issue|problem|thing|downside|con|complaint)|(the )?(issue|problem|downside|drawback|complaint|con) is|however|unfortunately|disappoint\w*|wish (it|they|there)|would be better|could be better|not (very |that |so )?(good|great|comfortable|loud|clear|strong|sturdy|accurate|bright)|(doesn'?t|does not|didn'?t|did not|stopped) work(ing)?|broke|cheap(ly)? made|feels? (cheap|flimsy|fragile)|flimsy|(?<!not )uncomfortable|(didn'?t|did not|don'?t|do not) like|(doesn'?t|does not|don'?t|do not) (have|feel)|lacks?|missing|poor|low[- ]quality|weak|be careful|disconnects?)\b|seul (problème|bémol|défaut)|malheureusement|dommage|déçu|einziger? (nachteil|kritikpunkt|minuspunkt)|leider|enttäusch|único (problema|inconveniente|defecto)|lamentablemente|desafortunadamente|decepcion|unico (problema|difetto)|purtroppo|delus|единственн\w* (минус|недостат|проблем)|к сожалению|разочаров|минус|הבעיה (היחידה )?היא|החיסרון|לצערי|חבל ש|מאכזב/i;
// \b only knows Latin letters, so the word edges here are spelled out for Cyrillic and Hebrew.
const BUT = /(?<!\p{L})(but|though|although|mais|aber|pero|però|ma|но|אבל)(?!\p{L})/iu;
const MILD =
  /\b(a (bit|little)|slightly|hard to|quieter|smaller than|bigger than|larger than|thinner than|shorter than|longer than|takes (a while|time)|confusing|tricky|loose|tight)\b|un peu|etwas|ein bisschen|un poco|un po|немного|קצת/i;

/**
 * Parts and qualities of an item a buyer can judge: sound, battery, fit, fabric,
 * size, smell. A sentence that names none ("my cat lost them", "I bought it as a
 * gift") says nothing a shopper can weigh. Whole words for short ones, stems
 * (any ending) for the rest, in the seven page languages.
 */
const ASPECT_WORDS = [
  // en
  'sound', 'audio', 'bass', 'volume', 'mic', 'microphone', 'calls?', 'battery', 'case', 'cable', 'buttons?', 'touch', 'bluetooth',
  'signal', 'noise', 'ears?', 'fits?', 'fitting', 'size', 'sizes', 'small', 'big', 'large', 'tight', 'loose', 'comfortable',
  'uncomfortable', 'comfort', 'material', 'plastic', 'metal', 'fabric', 'cloth', 'leather', 'zip', 'zipper', 'straps?', 'soles?',
  'colou?rs?', 'light', 'bright', 'screen', 'display', 'app', 'manual', 'instructions', 'smell', 'weight', 'heavy', 'thick', 'thin',
  'soft', 'warm', 'sturdy', 'durable', 'flimsy', 'waterproof', 'lid', 'handle', 'motor', 'power', 'heats?', 'cuts?', 'lens',
  'camera', 'texture', 'taste', 'length', 'sleeves?', 'waist', 'sensor', 'led', 'buds', 'earbuds', 'charges?', 'charging',
  'pairing', 'connects?', 'connection', 'stitching', 'seams?', 'grip',
  // fr, de, es, it, ru, he: whole words
  'son', 'basses', 'micro', 'appels', 'boîtier', 'câble', 'taille', 'odeur', 'poids', 'ton', 'klang', 'bass', 'akku', 'kabel',
  'ohr', 'größe', 'stoff', 'farbe', 'licht', 'geruch', 'luz', 'olor', 'peso', 'talla', 'luce', 'peso', 'звук', 'бас', 'вес',
  'цвет', 'свет', 'запах', 'ухе', 'уши', 'ушах',
];
const ASPECT_STEMS = [
  'batter', 'autonom', 'chargement', 'recharg', 'connexion', 'oreill', 'confort', 'matière', 'plastique', 'tissu', 'couleur',
  'écran', 'épais', 'solide', 'fragile', 'lautstärk', 'mikrofon', 'lade', 'gehäuse', 'verbindung', 'bequem', 'material', 'kunststoff',
  'bildschirm', 'gewicht', 'sonido', 'grave', 'volumen', 'micrófono', 'llamada', 'carga', 'estuche', 'conexi', 'oído', 'oreja',
  'tamaño', 'cómod', 'plástico', 'tela', 'pantalla', 'suono', 'microfono', 'chiamat', 'ricaric', 'custodia', 'connession',
  'orecchi', 'misura', 'comod', 'materiale', 'plastica', 'tessuto', 'colore', 'schermo', 'odore', 'громкост', 'микрофон',
  'звонк', 'батаре', 'аккумулятор', 'заряд', 'кейс', 'футляр', 'кабел', 'подключ', 'размер', 'удобн', 'материал', 'пластик',
  'ткан', 'экран', 'мягк', 'тепл', 'прочн',
];
/** Hebrew joins prefixes (ה, ו, ב, ל, מ, ש, כ) to the word, so these may follow up to two of them. */
const ASPECT_HE = [
  'צליל', 'סאונד', 'באס', 'רוכסן', 'ריח', 'צבע', 'מסך', 'אוזן', 'אוזניים', 'בד', 'סוללה', 'טעינה', 'נרתיק', 'קופסה', 'כבל',
  'מיקרופון', 'שיחות', 'חיבור', 'מידה', 'גודל', 'נוח', 'נוחה', 'נוחות', 'חומר', 'פלסטיק', 'משקל', 'רצועה',
];
const ASPECT = new RegExp(
  `(?<!\\p{L})(?:(?:${ASPECT_WORDS.join('|')})(?!\\p{L})|(?:${ASPECT_STEMS.join('|')})|[הובלמשכ]{0,2}(?:${ASPECT_HE.join('|')})(?!\\p{L}))`,
  'iu'
);

export const namesAspect = (sentence: string) => ASPECT.test(sentence);

function downsideScore(sentence: string): number {
  if (ABOUT_DELIVERY.test(sentence) || !namesAspect(sentence)) return 0;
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

export type ReviewGroup = 'good' | 'bad' | 'real';

export interface PickedReview {
  review: BuyerReview;
  /**
   * Where it goes on the page. "bad" names a drawback (or rates 3 stars or
   * less), "good" says what is good about a part of the item, "real" is a
   * review whose main gift is the buyer's photos.
   */
  group: ReviewGroup;
  /** The buyer's sentence that says it, shown first and marked. Null when no single sentence does. */
  key: string | null;
}

/**
 * The reviews worth a shopper's time, sorted into the good, the bad and the
 * ones with buyer photos, most telling first within each. A review that says
 * nothing a shopper can weigh ("bought it as a gift", "good seller") and has
 * no photos is left out.
 *
 * A review that names a drawback goes to "bad" even when it also praises,
 * because a downside is the rarer, more useful thing to find. Photo reviews
 * that praise go to "real" until it holds `photoSlots`, so the photos group is
 * not left with only the reviews that say nothing else.
 */
export function pickReviews(reviews: BuyerReview[], { photoSlots = 2 } = {}): PickedReview[] {
  const scored = reviews
    .map((review, order) => {
      const said = sentences(review.text).filter((x) => !ABOUT_DELIVERY.test(x) && namesAspect(x));
      const worst = said.map((x) => ({ x, d: downsideScore(x) })).sort((p, q) => q.d - p.d)[0];
      const drawback = review.stars <= 3 || (worst?.d ?? 0) >= 3;
      // Plain praise first: a sentence with a "but" in it is a weaker way to say what is good.
      const praise = said
        .map((x) => ({ x, d: downsideScore(x) }))
        .filter((p) => p.d < 3)
        .sort((p, q) => p.d - q.d)
        .map((p) => p.x);
      const photos = review.photos.length;
      if (!drawback && !said.length && !photos) return null;
      const score =
        (drawback ? 3 : 0) +
        (said.length ? 2 + Math.min(said.length - 1, 3) * 0.4 : 0) +
        (photos ? 2.5 + (photos > 1 ? 0.5 : 0) : 0) +
        Math.min(review.helpful, 3) * 0.5;
      const badKey = worst && worst.d >= 3 ? worst.x : null;
      return { review, drawback, praise, photos, score, order, badKey };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score || a.order - b.order);

  let real = 0;
  return scored.map(({ review, drawback, praise, photos, badKey }): PickedReview => {
    if (drawback) return { review, group: 'bad', key: badKey };
    if (photos && (real < photoSlots || !praise.length)) {
      real++;
      return { review, group: 'real', key: praise[0] || null };
    }
    return { review, group: 'good', key: praise[0] || null };
  });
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
