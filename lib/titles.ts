/**
 * Cleanup for non-Hebrew AliExpress titles.
 *
 * Hebrew titles have their own pipeline (sanitizeHebrewTitle in
 * lib/aliexpress.ts + the LLM override table in lib/hebrew-titles.ts). The
 * English/French/German/etc. titles the affiliate API returns carry a
 * different set of machine-translation artifacts and SEO filler: misspelled
 * words ("Dislpaly"), keyword-soup duplication ("coffee press press"),
 * drop-ship boilerplate ("Hot Sale", "Free Shipping", "Dropshipping") glued
 * onto the front and back of every listing.
 *
 * This is deliberately a small, conservative, PURE function: it fixes what
 * is unambiguously broken and leaves everything else alone. A title we do
 * not recognise comes out unchanged — an over-eager rewriter would invent
 * product claims, which is worse than an ugly title.
 */

/** Known machine-translation misspellings seen on live listings. */
const MISSPELLINGS: Record<string, string> = {
  dislpaly: 'Display',
  dispaly: 'Display',
  displai: 'Display',
  earphonee: 'Earphones',
  bluetoot: 'Bluetooth',
  wireles: 'Wireless',
  rechargable: 'Rechargeable',
  silcone: 'Silicone',
  stainles: 'Stainless',
  portble: 'Portable',
  waterprof: 'Waterproof',
  foldible: 'Foldable',
  adjustible: 'Adjustable',
};

/**
 * Drop-ship boilerplate the sellers glue onto titles. Matched case-
 * insensitively as whole phrases, anywhere in the title.
 */
const FILLER_PHRASES = [
  'hot sale',
  'hot selling',
  'free shipping',
  'drop shipping',
  'dropshipping',
  'new arrival',
  'new fashion',
  'factory price',
  'wholesale price',
  'high quality',
  'best quality',
  'fast delivery',
  'in stock',
  'promotion',
];

/** Turn "press press" / "LED LED" into one word. Repeated 3+ letter words only. */
function collapseRepeatedWords(title: string): string {
  return title.replace(/\b(\w{3,})(\s+\1\b)+/gi, '$1');
}

function fixMisspellings(title: string): string {
  return title.replace(/\b\w+\b/g, (word) => MISSPELLINGS[word.toLowerCase()] ?? word);
}

function stripFiller(title: string): string {
  let out = title;
  for (const phrase of FILLER_PHRASES) {
    out = out.replace(new RegExp(`\\b${phrase.replace(/ /g, '\\s+')}\\b`, 'gi'), ' ');
  }
  return out;
}

/**
 * Clean one API title. Idempotent: cleaning a clean title changes nothing.
 * Never returns an empty string — if stripping everything would leave
 * nothing, the original title is the better answer.
 */
export function cleanTitle(title: string): string {
  const raw = String(title || '').trim();
  if (!raw) return raw;

  let out = raw;
  out = fixMisspellings(out);
  out = stripFiller(out);
  out = collapseRepeatedWords(out);
  // Boilerplate removal leaves orphaned separators and doubled spaces.
  out = out
    .replace(/\s*[,;|]\s*[,;|]+/g, ',')
    .replace(/^[\s,;|]+|[\s,;|]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return out.length >= 3 ? out : raw;
}

/** Separators after which a seller title turns into a feature list. */
const HEAD_BREAKS = [/\s*[,|;]\s*/, /\s+[-–]\s+/, /\s*\(/, /\s+(?:for|para|pour|für|per|для)\s+/i, /\s+(?:with|con|avec|mit|с)\s+/i, /\s+(?:compatible|compatibles?|kompatibel)\s+/i];

/**
 * A short name for the product page headline. Seller titles run to 20 words
 * of keywords; the headline keeps the part before the first list separator
 * ("for", "with", a comma), drops a leading pack count ("10/100pcs"), and
 * stops at a word boundary near `max` characters. It only ever cuts the
 * seller's own words, never adds any, and the full title stays on the page.
 */
export function headlineTitle(title: string, max = 60): string {
  let out = cleanTitle(title);
  if (!out) return out;
  const original = out;
  out = out.replace(/^\s*\d+(?:\s*[\/x-]\s*\d+)*\s*(?:pcs|pc|pieces|pairs|pack|set|sets|unidades|uds|piezas|pares|pièces|pcs\.|stück|stk|paar|pezzi|pz|paia|шт\.?|штук)(?=[\s,.:;-]|$)[\s,.:-]*/i, '');
  for (const re of HEAD_BREAKS) {
    const m = re.exec(out);
    if (m && m.index >= 18 && out.slice(0, m.index).split(/\s+/).length >= 3) out = out.slice(0, m.index);
  }
  if (out.length > max) {
    const cut = out.slice(0, max);
    const sp = cut.lastIndexOf(' ');
    out = sp > max * 0.5 ? cut.slice(0, sp) : cut;
  }
  out = out.replace(/[\s,;:&\-–/]+$/, '').trim();
  out = out.charAt(0).toLocaleUpperCase() + out.slice(1);
  return out.length >= 8 ? out : original;
}

/** AliExpress titles are keyword soup; cut at a word so the post stays readable. */
export function shortTitle(title: string, max = 70): string {
  const t = String(title).trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trim() + '…';
}

/** Google's limit for a product name, in Merchant Center and in page markup. */
export const GOOGLE_NAME_MAX = 150;

/**
 * The product name as Google reads it. A name within the limit is only tidied
 * of stray spaces. A longer one ends at the last full phrase (a comma, a
 * semicolon or a full stop) when that keeps most of the room, otherwise at the
 * last whole word. It only cuts the seller's words, never adds any, not even
 * an ellipsis.
 */
export function googleName(title: string, max = GOOGLE_NAME_MAX): string {
  const t = String(title ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  // One character past the limit shows whether it falls between two words.
  const room = t.slice(0, max + 1);
  const phrase = Math.max(...[', ', '; ', '. '].map((mark) => room.lastIndexOf(mark)));
  const word = room.lastIndexOf(' ');
  const keep = max * 0.6;
  const end = phrase >= keep ? phrase : word >= keep ? word : max;
  // A name with no space to cut at must not end on half an emoji.
  let out = t.slice(0, end).replace(/[\uD800-\uDBFF]$/, '');
  // A bracket opened but not closed before the cut goes with what it held.
  const open = out.lastIndexOf('(');
  if (open >= keep && open > out.lastIndexOf(')')) out = out.slice(0, open);
  return out.replace(/[\s,;:.&+\-–—/]+$/, '');
}
