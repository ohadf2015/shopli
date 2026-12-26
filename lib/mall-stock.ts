import { goByIdPath } from './out-link';
import { BESTSELLER_MIN_PER_DAY, DROP_MIN_PCT, DROP_MIN_PER_DAY, dedupePicks, type Pick } from './picks';
import { headlineTitle } from './titles';
import { MIN_READINGS } from './verdict';

/**
 * What stands on the shelves of the 3D mall: today's best sellers and trending
 * products, each in the one shop it belongs to. Pure, so the rules can be tested
 * without a database; lib/mall-load.ts reads the data and asks for the links.
 *
 * A product comes in only when our daily records say something about it: it is
 * trending, it sells at least a best seller's orders a day, or it is under its
 * own usual price. The shop is read from the seller's own title, never from the
 * list we found it on: a "Pet" list also carries party favours. A title that
 * names no shop's goods is left out rather than guessed.
 */
export type MallTag = 'drop' | 'trending' | 'best';

export interface MallItem {
  id: string;
  shop: string;
  name: string;
  price: number;
  /** Where its buy button goes: our redirect, which leaves on this product's promotion link. */
  buy: string;
  tag: MallTag;
  /** Its usual price, only on a real drop. */
  usual?: number;
  /** Orders a day lately. */
  day: number;
  /** How many times its usual orders it sells now, only while trending. */
  surge?: number;
  /** Daily prices we recorded, oldest first. */
  line?: number[];
  /** Something for cold days. */
  warm?: true;
}
export interface MallShop { id: string; name: string; what: string }
export interface MallStock { shops: MallShop[]; items: MallItem[] }

/** Rooms with their own goods. One more room repeats the best sellers of all of them. */
export const MALL_ROOMS = 6;
export const SHELF_MAX = 7;
/** A shop with fewer good products than this stays closed. */
export const SHELF_MIN = 3;
/** Two titles this alike are the same thing to a shopper looking at one shelf. */
const SAME_THING = 0.4;

const WARM = /\b(hand warmers?|heated|heating|electric blanket|gloves?|mittens|beanies?|balaclava|earflap|ear flap|scarf|scarves|(knit|knitted|winter|fleece|thermal|wool)\b.*\b(hat|cap|hats|caps|vest|jacket|socks))\b/i;

/** In the order they are asked. The first shop whose goods the title names gets it. */
const SHOPS: Array<MallShop & { sells: RegExp; not?: RegExp }> = [
  { id: 'companion', name: 'Companion', what: 'For pets', sells: /\b(pets?|dogs?|cats?|kittens?|pupp(y|ies)|matatabi)\b/i, not: /cat[- ]?eye|stickers?|keychain|figurine/i },
  { id: 'hearth', name: 'Hearth', what: 'Warm things', sells: WARM, not: /lash|cup warmer|hair|nail/i },
  { id: 'vanity', name: 'Vanity', what: 'Hair, skin and make-up', sells: /\b(makeup|make-up|cosmetics?|lipsticks?|lip (balm|gloss|oil)|gloss|eyelash(es)?|lash(es)?|eyebrows?|eyeliners?|eye ?shadow|nails?|gel polish|scalp|hair|wigs?|shaver|trimmer|razors?|skin ?care|skin|serum|sunscreen|toner|collagen|face mask|sleep mask|foot cream|body brush|bath|perfume|ipl)\b/i, not: /phone case|anti[- ]?skid/i },
  { id: 'attic', name: 'Attic', what: 'Toys and small surprises', sells: /\b(toys?|dolls?|puzzles?|prank|advent calendar|squish(y|ies)|stickers?|drawing (board|tablet)|building blocks|board game|flying disc|plush)\b/i },
  { id: 'galley', name: 'Galley', what: 'Kitchen', sells: /\b(kitchen|garlic|chopper|slicer|grater|measuring (cups?|spoons?)|baking|cookware|spatula|coffee|bag sealer|sealing machine|can opener|bottle opener|lunch box)\b/i, not: /desk|lamp|light/i },
  { id: 'lumen', name: 'Lumen', what: 'Light and desk', sells: /\b(lamps?|lights?|lighting|led strip|lantern|tree topper|humidifier|diffuser|desk)\b/i, not: /earphones?|earbuds|headphones?|phone case/i },
  { id: 'current', name: 'Current', what: 'Sound and power', sells: /\b(earbuds?|earphones?|headphones?|headset|speakers?|microphone|usb[- ]?c?|type[- ]?c|charger|charging|power ?bank|phone (case|holder|stand|mount)|smart (plug|socket)|plug|adapter)\b/i },
  { id: 'attic', name: 'Attic', what: 'Toys and small surprises', sells: /\b(gifts?|christmas|party favou?rs?|ornaments?|banner|pillow cover)\b/i },
];

export const SHOP_IDS = [...new Set(SHOPS.map((s) => s.id))];

/** The one shop a product belongs to, by what its title says it is. */
export function shopFor(title: string): string | null {
  return SHOPS.find((s) => s.sells.test(title) && !s.not?.test(title))?.id ?? null;
}

/** Words that say what a thing is. A shelf name ends at one, because sellers pile more words on after it. */
const THING =
  /^(cables?|cords?|ties|winders?|earbuds?|earphones?|headphones?|headset|speakers?|microphone|plugs?|sockets?|chargers?|adapters?|stands?|holders?|mounts?|cases?|hats?|caps?|beanies?|balaclava|gloves|scarf|socks|slippers|blankets?|jackets?|vests?|heaters?|toys?|balls?|dolls?|puzzles?|sticks?|beds?|leash(es)?|collars?|bowls?|combs?|brush(es)?|masks?|bags?|pouch(es)?|wigs?|lotion|cream|serum|lipsticks?|gloss|eyelash(es)?|lash(es)?|trimmer|shaver|razors?|lamps?|lights?|strips?|lanterns?|humidifiers?|diffusers?|mats?|slicer|chopper|cutter|mandoline|grater|grinder|press|spatulas?|openers?|sealer|cups?|spoons?|set|box(es)?|stickers?|ornaments?|banner)$/i;
const NAME_MAX = 56;

/** What stands under a product in the mall: the seller's own words, up to the one that names the thing. */
export function shelfName(listing: string): string {
  // "1Foldable Stand" and "3/6/10pcsbrow Razor" open with a pack size the seller ran into the name.
  const title = listing.trim().replace(/^(?:1(?=[A-Z][a-z]{3})|\d+(?:\/\d+)+ ?pcs\s*)(\S)/, (_, c: string) => c.toUpperCase());
  const short = headlineTitle(title, 44);
  const from = title.indexOf(short.split(' ')[0]);
  const words = title.slice(Math.max(0, from)).split(/\s+/);
  const bare = (w = '') => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const names = (w?: string) => THING.test(bare(w));
  for (let i = 1; i < words.length; i++) {
    if (!names(words[i])) continue;
    const after = words[i + 1] === '&' ? words[i + 2] : words[i + 1];
    if (names(after) && !/[,;]$/.test(words[i])) continue;
    const name = words.slice(0, i + 1).join(' ').replace(/[\s,;:•|-]+$/, '');
    return name.length <= NAME_MAX ? name : short;
  }
  return short;
}

const readings = (p: Pick) => (p.priceSeries ?? []).filter((n) => n > 0);

/** What our records let us say about a product, or null when there is nothing to say. */
export function mallTag(p: Pick): MallTag | null {
  // Measured again here: the price on the shelf can be newer than the one the pick was scored with.
  const under = p.priceMedian ? (1 - p.price / p.priceMedian) * 100 : 0;
  if (under >= DROP_MIN_PCT && p.recentPerDay >= DROP_MIN_PER_DAY && readings(p).length >= MIN_READINGS) return 'drop';
  if (p.reason === 'surging') return 'trending';
  return p.recentPerDay >= BESTSELLER_MIN_PER_DAY ? 'best' : null;
}

/** Drops and trending first, then by orders a day. */
const RANK: Record<MallTag, number> = { drop: 0, trending: 1, best: 2 };

/**
 * `picks` carry the sellers' own titles, which the rules above read. `linked` holds the
 * ids AliExpress gave us a promotion link for: a product without one never gets a shelf,
 * so nothing in the mall can send a shopper out untracked.
 */
export function buildMallStock(picks: Pick[], linked: ReadonlySet<string>, region: string): MallStock {
  const good = picks
    .filter((p) => linked.has(p.productId) && p.price > 0 && p.imageUrl && mallTag(p) && shopFor(p.title))
    .sort((a, b) => RANK[mallTag(a)!] - RANK[mallTag(b)!] || b.recentPerDay - a.recentPerDay || a.productId.localeCompare(b.productId));
  // The same product from another seller would fill two places on one shelf.
  const unique = dedupePicks(good, { maxPerCategory: Infinity, overlap: SAME_THING });

  const shelves = new Map<string, Pick[]>();
  for (const p of unique) {
    const id = shopFor(p.title)!;
    const shelf = shelves.get(id) ?? [];
    if (shelf.length < SHELF_MAX) shelves.set(id, [...shelf, p]);
  }
  const perDay = (id: string) => shelves.get(id)!.reduce((n, p) => n + p.recentPerDay, 0);
  const shops = SHOPS.filter((s, i) => SHOPS.findIndex((x) => x.id === s.id) === i && (shelves.get(s.id)?.length ?? 0) >= SHELF_MIN)
    .sort((a, b) => perDay(b.id) - perDay(a.id) || a.id.localeCompare(b.id))
    .slice(0, MALL_ROOMS)
    .map(({ id, name, what }) => ({ id, name, what }));

  const items = shops.flatMap((s) =>
    shelves.get(s.id)!.map((p): MallItem => {
      const tag = mallTag(p)!;
      const line = readings(p);
      return {
        id: p.productId,
        shop: s.id,
        name: shelfName(p.title),
        price: p.price,
        buy: goByIdPath(p.productId, 'mall', region)!,
        tag,
        day: Math.round(p.recentPerDay),
        ...(tag === 'drop' ? { usual: p.priceMedian! } : {}),
        ...(tag === 'trending' ? { surge: Math.round(p.surge * 10) / 10 } : {}),
        ...(line.length >= MIN_READINGS ? { line } : {}),
        ...(WARM.test(p.title) ? { warm: true as const } : {}),
      };
    })
  );
  return { shops, items };
}
