/** Live products for a guide page that has none of its own to recommend. Server only. */
import { getProductsByIds, searchAliExpress, type SearchProduct } from './aliexpress';
import { capped } from './api-cache';
import type { ClosestMode } from './closest-copy';
import { DESK_ROBOT_KINDS, KIND_RULES as ROBOT_RULES, REPORTED_PRIVACY, dedupeListings, hasSalesRecord, matchesKind, MIN_RATE, type DeskRobotKind } from './desk-robots';
import type { HomeCard } from './home-markdown';
import { isPopcornPen } from './popcorn';
import { localCurrency, type RegionCode } from './regions';
import { fetchProductReviews } from './reviews';
import { loadStarter } from './starter-load';
import { lowShare, MAX_LOW_SHARE, type Rated } from './trend-pick';

export type GuideKey = 'popcorn' | DeskRobotKind;

export interface Closest {
  mode: ClosestMode;
  cards: HomeCard[];
}

interface Nearby {
  /** The guide's own searches, then wider ones, in English. */
  own: string[];
  wider: string[];
  /** Is what the guide is about. */
  same: (title: string) => boolean;
  /** Serves the same purpose. */
  related: (title: string) => boolean;
}

const test = (all: RegExp[], none: RegExp) => (title: string) => all.every((re) => re.test(title)) && !none.test(title);

const EXTRA = /\b(with|without|includ\w*|and|plus|wearing)\b|[&+]/i;

/** Is the listing for the add-on (a hat, a refill) rather than for the main thing with the add-on in the box? */
const sellsAddOn = (title: string, main: RegExp, addOn: RegExp): boolean => {
  const at = title.search(addOn);
  if (at < 0) return false;
  const start = title.search(main);
  if (start < 0 || /^\W*(for|compatible with|fits)\b/i.test(title)) return true;
  return !EXTRA.test(title.slice(start, at)) && !/^(\S+\s+){1,2}\(?includ/i.test(title.slice(at));
};
const ROBOT = /\brobot|\bbot\b|stackchan|eilik/i;
const ROBOT_ADD_ON = /accessor|\bchargers?\b|\bcables?\b|\bhats?\b|\bglasses\b|\bpcba?\b|cloth(es|ing)|outfit|costume|sticker|\bcase\b|\bcovers?\b|\bshells?\b|\bstation\b|\bholder\b|\bstand\b/i;
const PEN = /\bpens?\b|\bmarkers?\b/i;
const PEN_ADD_ON = /\brefills?\b|\bracks?\b|(?<!\bfor (?:\w+ ){0,4})\bcolou?ring books?\b/i;

// Parts, boards, clothes and house machines carry "robot" in their titles too.
const NOT_A_WHOLE_ROBOT = new RegExp(
  [
    /vacuum|clean|window|mower|security|monitor|\bptz\b|\barm\b|\bcars?\b/,
    /motor\b|servo|\bgear|chassis|board|esp32|module|\blcd\b|arduino|\bkits?\b|\bdiy\b|assembl|welding|\bparts?\b|spare|replacement/,
    /remote only|toys only|not included|control panel|\bfor (eilik|emo)\b/,
    /figure|mannequin|building block|puzzle|\bfish\b|\bduck\b|infant|\bbab(y|ies)\b|\bbag\b|keychain|pendant/,
  ].map((re) => re.source).join('|'),
  'i'
);
const TOY_TO_DRIVE_OR_WALK = /\brc\b|remote|stunt|2\.4 ?g|\bdogs?\b|puppy|walking|crawl|dinosaur/i;
const OFFICE_OR_OTHER_PEN = /\bnail|\bbody\b|stylus|print(er|ing)|tattoo|touch ?screen|sponge|\bcar\b|\bt[iy]res?\b|wheel|furniture|repair|highlight|not(e|ing)[- ]?taking|office|ballpoint|permanent|deep hole|miniature|\bmodel\b|black and white/i;

const paintPen = test([/\bmarkers?\b|\bpens\b|\bpen set\b/i, /paint|acrylic|glitter|puffy/i, /draw|paint|craft|scrapbook|colou?ring/i], OFFICE_OR_OTHER_PEN);

export function nearby(guide: GuideKey): Nearby {
  if (guide === 'popcorn') {
    return {
      own: ['popcorn pen', 'puffy popcorn pens'],
      wider: ['3d paint marker pens', 'acrylic paint marker set', 'glitter gel pens set'],
      same: (title) => isPopcornPen(title) && !sellsAddOn(title, PEN, PEN_ADD_ON),
      related: (title) => paintPen(title) && !sellsAddOn(title, PEN, PEN_ADD_ON),
    };
  }
  const whole = (title: string) => !NOT_A_WHOLE_ROBOT.test(title) && !sellsAddOn(title, ROBOT, ROBOT_ADD_ON) && (guide === 'kids' || !TOY_TO_DRIVE_OR_WALK.test(title));
  return {
    own: ROBOT_RULES[guide].queries,
    wider: ['robot dog toy', 'smart robot toy', 'robot pet'],
    same: (title) => matchesKind(guide, title) && whole(title),
    related: (title) => DESK_ROBOT_KINDS.some((k) => matchesKind(k, title)) && whole(title) && (guide !== 'voice-chat' || /voice|dialog|chat|talk/i.test(title)),
  };
}

interface Deps {
  search?: (q: string, region: string) => Promise<SearchProduct[]>;
  priced?: (ids: string[], region: string) => Promise<SearchProduct[]>;
  reviews?: (id: string, region: string) => Promise<Rated>;
  starter?: (region: RegionCode, size: number) => Promise<{ cards: HomeCard[] }>;
}

const SEARCH_CAP_MS = 2500;
const REVIEWS_CAP_MS = 1500;
const NEAR_CAP_MS = 5000;

async function byIds(ids: string[], region: string): Promise<SearchProduct[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 4) chunks.push(ids.slice(i, i + 4));
  return (await Promise.all(chunks.map((c) => getProductsByIds(c, region, { asOnPage: true }).catch(() => [] as SearchProduct[])))).flat();
}

async function nearCards(guide: GuideKey, region: string, size: number, d: Required<Deps>): Promise<HomeCard[]> {
  const { own, wider, same, related } = nearby(guide);
  const found = (await Promise.all([...own, ...wider].map((q) => capped(d.search(q, region), [] as SearchProduct[], SEARCH_CAP_MS)))).flat()
    .filter((p) => !REPORTED_PRIVACY.test(p.title));
  // Of the guide's own kind, a well rated listing with few orders is still nearer than a popular one of another kind.
  const kind = found.filter((p) => same(p.title) && p.rating >= MIN_RATE && p.volume > 0);
  const others = found.filter((p) => !same(p.title) && related(p.title) && hasSalesRecord(p));
  const near = dedupeListings(kind).concat(dedupeListings(others)).slice(0, size * 2);
  const [offers, reviews] = await Promise.all([
    d.priced(near.map((p) => p.id), region),
    Promise.all(near.map((p) => capped(d.reviews(p.id, region), null, REVIEWS_CAP_MS))),
  ]);
  const live = new Map(offers.map((p) => [p.id, p]));
  return near
    .flatMap((p, i): HomeCard[] => {
      const offer = live.get(p.id);
      const r = reviews[i];
      if (!offer || !(offer.price > 0) || !offer.imageUrl || (r && r.ratingCount > 0 && lowShare(r) > MAX_LOW_SHARE)) return [];
      return [{ productId: p.id, title: localCurrency(offer.title, region), imageUrl: offer.imageUrl, price: offer.price, why: '', badge: '', tone: 'hot', stars: 0 }];
    })
    .slice(0, size);
}

/** The closest live products to a guide; when none can be read, today's picks; null only when those fail too. */
export async function loadClosest(guide: GuideKey, region: string, size = 4, deps: Deps = {}): Promise<Closest | null> {
  const d: Required<Deps> = {
    search: (q, r) => searchAliExpress(q, r, 30, 'EN'),
    priced: byIds,
    reviews: (id, r) => fetchProductReviews(id, r, { pageSize: 20, timeoutMs: REVIEWS_CAP_MS }),
    starter: loadStarter,
    ...deps,
  };
  // Read side by side: a guide lands here after its own slow lookups, and the visitor is still waiting.
  const picks = d.starter(region as RegionCode, size).catch(() => null);
  const cards = await capped(nearCards(guide, region, size, d), [], NEAR_CAP_MS);
  if (cards.length) return { mode: 'closest', cards };
  const starter = await picks;
  return starter?.cards.length ? { mode: 'picks', cards: starter.cards } : null;
}
