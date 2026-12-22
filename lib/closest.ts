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
import { KIND_RULES as WINTER_RULES, matchesWinterKind, NOT_FOR_PEOPLE, WINTER_GEAR_KINDS, type WinterGearKind } from './winter-gear';

export type GuideKey = 'popcorn' | DeskRobotKind | WinterGearKind;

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

const NOT_A_TOY_ROBOT = /vacuum|clean|window|mower|\barm\b|board|esp32|module|\bcase\b|cover|sticker|accessor|brush|filter|chassis|\bdiy\b|\bparts?\b|spare|replacement|remote only|costume|holder|\bfish\b|figure|mannequin|building block|\bpuzzle/i;
const HOUSE_ROBOT = /vacuum|clean|window|mower/i;
const relatedRobot = (title: string) =>
  (DESK_ROBOT_KINDS.some((k) => matchesKind(k, title)) && !HOUSE_ROBOT.test(title)) || test([/\brobot/i, /\bai\b|smart|intelligent|interactive|voice|companion|programmable/i], NOT_A_TOY_ROBOT)(title);

const WINTER_WIDER: Record<WinterGearKind, { wider: string[]; all: RegExp[] }> = {
  'heated-vests': { wider: ['heated scarf', 'heated gloves', 'fleece vest'], all: [/heat(ed|ing)|thermal|fleece/i, /\bvest|jacket|\bcoat|scarf|shawl|\bglove/i] },
  'heated-blankets': { wider: ['heated shawl', 'flannel fleece blanket'], all: [/heat(ed|ing)|electric|flannel|fleece/i, /blanket|shawl|\bthrow\b/i] },
  'hand-warmers': { wider: ['heated gloves', 'winter touchscreen gloves'], all: [/heat(ed|ing)|winter|warm|thermal/i, /\bglove|mitten|hand ?warmer/i] },
  balaclavas: { wider: ['fleece neck gaiter', 'winter beanie scarf set'], all: [/winter|warm|fleece|thermal|knit/i, /beanie|scarf|gaiter|neck ?warmer|balaclava/i] },
};

export function nearby(guide: GuideKey): Nearby {
  if (guide === 'popcorn') {
    return {
      own: ['popcorn pen', 'puffy popcorn pens'],
      wider: ['3d paint marker pens', 'acrylic paint marker set', 'glitter gel pens set'],
      same: isPopcornPen,
      related: test([/marker|\bpens\b|\bpen set\b/i, /paint|acrylic|\bgel\b|glitter|\b3d\b|puffy/i], /\bnail|\bbody\b|stylus|print(er|ing)|refill|tattoo|touch ?screen|sponge|\bcar\b|\btires?\b|\btyres?\b|wheel|furniture|repair/i),
    };
  }
  if (guide in ROBOT_RULES) {
    const kind = guide as DeskRobotKind;
    return { own: ROBOT_RULES[kind].queries, wider: ['robot dog toy', 'smart robot toy', 'robot pet'], same: (x) => matchesKind(kind, x) && !HOUSE_ROBOT.test(x), related: relatedRobot };
  }
  const kind = guide as WinterGearKind;
  const { wider, all } = WINTER_WIDER[kind];
  return {
    own: WINTER_RULES[kind].queries,
    wider,
    same: (x) => matchesWinterKind(kind, x),
    related: (x) => WINTER_GEAR_KINDS.includes(kind) && test(all, NOT_FOR_PEOPLE)(x),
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
  return (await Promise.all(chunks.map((c) => getProductsByIds(c, region).catch(() => [] as SearchProduct[])))).flat();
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
