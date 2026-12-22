/**
 * Winter gear guides: one page per kind of winter product Shopli visitors click
 * and buy, at /{region}/winter/{kind}, under the /winter page. Each lists live
 * AliExpress listings of its kind, matched on their English titles, picks one
 * with the trend pages' rule (lib/trend-pick.ts) and sums up what buyers say.
 *
 * Pure, so the matching can be tested. Live lookups are in lib/winter-gear-build.ts.
 */
import { dedupeListings, hasSalesRecord } from './desk-robots';

export type WinterGearKind = 'heated-vests' | 'heated-blankets' | 'hand-warmers' | 'balaclavas';
export const WINTER_GEAR_KINDS: WinterGearKind[] = ['heated-vests', 'heated-blankets', 'hand-warmers', 'balaclavas'];

/** Regions with copy: Hebrew for Israel, English for the rest. */
export const WINTER_GEAR_REGIONS = ['il', 'us', 'uk', 'eu'];
export const isWinterGearRegion = (region: string) => WINTER_GEAR_REGIONS.includes(region);
export const isWinterGearKind = (kind: string): kind is WinterGearKind => (WINTER_GEAR_KINDS as string[]).includes(kind);

export const winterGearPath = (region: string, kind: WinterGearKind) => `/${region}/winter/${kind}`;

/** The /winter section each guide belongs to, so that page can link to it. */
export const WINTER_GEAR_SLOT: Record<WinterGearKind, string> = {
  'heated-vests': 'body',
  'heated-blankets': 'bed',
  'hand-warmers': 'hands',
  balaclavas: 'head',
};

/** Listings shown on a page, the pick included. */
export const MAX_PER_KIND = 6;

interface KindRule {
  /** Searches, in English, that find the kind on AliExpress. */
  queries: string[];
  /** Every pattern must match the English title. */
  all: RegExp[];
  /** No pattern may match. */
  none: RegExp[];
}

/** Things sold for animals, cars and spare parts turn up in every winter search. */
export const NOT_FOR_PEOPLE = /\b(dog|dogs|cat|cats|pet|pets|puppy|car|cars|truck|rv|12v|24v)\b|replacement|spare part|sticker|repair/i;

export const KIND_RULES: Record<WinterGearKind, KindRule> = {
  'heated-vests': {
    queries: ['heated vest', 'heated jacket usb', 'heated vest women'],
    // A heated vest has a power source; thermal underwear sold as a "heating fiber vest" does not.
    all: [/\bheat(ed|ing)\b|\bheater\b/i, /\bvest|jacket|coat|waistcoat|gilet|bodywarmer/i, /\busb\b|electric|battery|power bank|zones?\b|graphene|smart|intelligent/i],
    none: [NOT_FOR_PEOPLE, /cooling|\bfan\b|battery only|power bank only|\bpad only|\bglove|\bsock|insole|blanket|seat cushion|underwear|bottoming|seamless|heating fib(er|re)|self[- ]heating|\bdiy\b|cloth heater/i],
  },
  'heated-blankets': {
    queries: ['electric heated blanket', 'electric heating pad', 'heated throw blanket'],
    all: [/\belectric|\bheat(ed|ing)\b/i, /blanket|heating pad|heated pad|heat pad|\bthrow\b|mattress (pad|topper)|bed warmer/i],
    none: [NOT_FOR_PEOPLE, /seat|cushion for (the )?car|sauna|\bmat for (seedlings|plants)|seedling|reptile|incubator|3d print|\bbelt|waist|uterus|menstrual|knee|\bfoot\b|\bfeet\b|hand warmer|hot water|massag|controller only|cable only|thermostat only|\beyes?\b|\bmask|goggle/i],
  },
  'hand-warmers': {
    queries: ['rechargeable hand warmer', 'electric hand warmer usb', 'hand warmer power bank'],
    all: [/hand ?warmers?|pocket warmer/i, /recharg|\busb\b|electric|power bank|\bmah\b|battery/i],
    none: [NOT_FOR_PEOPLE, /hot water|water bag|water bottle|\b220 ?v\b|\b500 ?w\b|disposable|\bgel\b|\bglove|mitten|\bbelt|waist|uterus|cover only|case only/i],
  },
  balaclavas: {
    queries: ['winter balaclava', 'fleece ski mask', 'winter neck warmer'],
    all: [/balaclava|ski mask|face mask|neck (warmer|gaiter)|face cover/i, /winter|warm|fleece|thermal|\bski\b|windproof|cold|plush|knit/i],
    none: [NOT_FOR_PEOPLE, /halloween|costume|cosplay|horror|clown|surgical|medical|disposable|sleep|\beye mask|facial|sheet mask|skin ?care|collagen|beauty|cooling|uv protection|sun protection|summer|ice silk|\bfunny\b|realistic|old man|3d print|\bfur\b|foulard|fluffy|ear ?loops?/i],
  },
};

export function matchesWinterKind(kind: WinterGearKind, title: string): boolean {
  const r = KIND_RULES[kind];
  return r.all.every((re) => re.test(title)) && !r.none.some((re) => re.test(title));
}

/** Candidates for a page, best selling first: of the kind, with a sales record, one copy of each listing. */
export function chooseWinterListings<T extends { id: string; title: string; volume: number; rating: number }>(
  kind: WinterGearKind,
  found: T[],
  max = MAX_PER_KIND
): T[] {
  return dedupeListings(found.filter((p) => matchesWinterKind(kind, p.title) && hasSalesRecord(p))).slice(0, max);
}
