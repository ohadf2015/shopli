/**
 * Human hair wigs and bundles: what shoppers from AI assistants look at and
 * buy, and what the collection sweep barely holds. The daily job saves a page
 * for more of them. Listings are chosen on buyer rating and orders alone; what
 * a listing pays Shopli is never read.
 */
import { dedupeListings, hasSalesRecord, REPORTED_PRIVACY } from './desk-robots';
import { titleTokenOverlap, tokenizeTitle } from './similar';
import type { RegionCode } from './regions';
import { matchesWinterKind } from './winter-gear';

/** The two regions where assistants open newly stocked pages; hair pages stocked in five others got no visit. */
export const SEED_REGIONS: RegionCode[] = ['eu', 'us'];

/** Searches, in English, whose results are then matched on the English title. */
export const HAIR_QUERIES = [
  'human hair wig',
  '13x4 lace front human hair wig',
  '13x6 lace front human hair wig',
  'glueless human hair wig',
  'bob human hair wig',
  'curly human hair wig',
  'human hair wig with bangs',
  'human hair bundles with closure',
  'human hair extensions',
  'deep wave human hair wig',
  'body wave human hair wig',
  'bone straight human hair wig',
  'water wave human hair wig',
  '613 blonde human hair wig',
  'highlight human hair wig',
  'chocolate brown human hair wig',
  'burgundy human hair wig',
  '40 inch human hair wig',
];

/** New hair listings per region and day. */
export const SEEDS_PER_REGION = 70;
/** Result pages read per hair search, stopping at the first that fills the day. */
export const HAIR_SEARCH_PAGES = 3;

const HUMAN_HAIR = /\bhuman[- ]hair\b|\bremy hair\b/i;
const HAIR_PIECE = /\bwigs?\b|\bbundles?\b|\bclosures?\b|\bfrontals?\b|\bextensions?\b|\bweaves?\b|\bponytail\b|\btoupee\b/i;
/** Tools and supplies, dolls, and hair that is not, or only partly, human. */
const NOT_HAIR = /synthetic|\bblend|\bmix(ed)? (hair|fib)|heat[- ]resistant|fib(er|re)|\byak\b|\bdoll|\bbjd\b|mannequin|training head|\b(beads?|rings?|glue|adhesive|remover|tape roll|needles?|thread|pliers?|comb|brush|stand|holder|hanger|storage|bag|grip|dye)\b|wig caps?\b|\bfor (human )?hair extensions?\b/i;

export const isHumanHair = (title: string): boolean => HUMAN_HAIR.test(title) && HAIR_PIECE.test(title) && !NOT_HAIR.test(title);

/** The listings to add next: human hair, with a sales record, one copy of each, best selling first, not held yet. */
export function chooseSeeds<T extends { id: string; title: string; volume: number; rating: number }>(
  found: T[],
  held: ReadonlySet<string>,
  max = SEEDS_PER_REGION
): T[] {
  return dedupeListings(found.filter((p) => isHumanHair(p.title) && hasSalesRecord(p)))
    .filter((p) => !held.has(p.id))
    .slice(0, max);
}

/** Group seeds: more of the product types assistants send people to, beyond hair. */
export type SeedGroup = 'electronics' | 'computer' | 'heated' | 'grooming' | 'lights' | 'kitchen';
/** New listings per group, region and day. */
export const GROUP_SEEDS_PER_REGION = 20;

interface SeedTopic {
  /** Search, in English. */
  query: string;
  /** The English title has to name the product itself. */
  is: (title: string) => boolean;
}

const names = (all: RegExp[], none?: RegExp) => (title: string) => all.every((re) => re.test(title)) && !none?.test(title);
/** A heated garment has a power source; a "self-heating" one is only warm cloth. */
const POWERED = /electric|battery|recharg|\busb\b|\d ?v\b/i;
/** Parts and add-ons sold for a product, which a search for the product also returns. */
const PART = /replacement|\bspare\b|\brepair|\bparts?\b|sticker|\bdecal|\bskins?\b|\bcase (for|cover)\b|\bcases\b|(protective|silicone|carrying|storage|hard|travel|eva) (case|cover|bag|box|pouch)|(?<!wind |windproof |privacy )\bcovers?\b|ear ?(tips?|pads?|hooks? for|muffs?|cushions?)\b|keycaps?|\bpuller\b|screen protector|remote control for|lens cap|dust plug|\bdiy kit\b|\btesla\b/i;

export const SEED_TOPICS: Record<SeedGroup, SeedTopic[]> = {
  electronics: [
    { query: 'bluetooth earbuds', is: names([/\bearbuds?\b|\bear(phone|piece)s?\b/i]) },
    { query: 'noise cancelling headphones', is: names([/\bheadphones?\b|\bheadsets?\b/i]) },
    { query: 'wireless lavalier microphone', is: names([/\bmicrophones?\b/i]) },
    { query: 'mini projector', is: names([/\bprojectors?\b/i, /android|\bwifi|bluetooth|\d{3,4}p\b|\b[48]k\b|lumen|\d ?ansi\b/i], /star projector|night light|\bcable\b|adapter/i) },
    { query: 'ai voice chat robot', is: names([/\brobot/i, /\bai\b|voice|chat/i], REPORTED_PRIVACY) },
    { query: 'photo studio softbox light', is: names([/softbox|ring light|fill light|studio light/i], /(light|lighting|tripod) stand|boom arm|sandbag|\bdiffuser\b/i) },
    { query: 'phone tripod', is: names([/\btripods?\b|selfie stick/i], /adapter|carabiner|light stand|\bclamp\b/i) },
    { query: 'digital camera', is: names([/\bdigital camera\b|camcorder/i], /\bdash|\bdvr\b|cleaning|battery for|charger for/i) },
  ],
  computer: [
    { query: 'large mouse pad desk mat', is: names([/mouse ?pads?\b|desk (mat|pad)/i]) },
    { query: 'monitor arm desk mount', is: names([/monitor/i, /\barm\b|mount|stand|bracket/i], /baby monitor/i) },
    { query: 'laptop stand', is: names([/laptop|notebook/i, /\bstand\b|holder|riser/i]) },
    { query: 'desk cable organizer', is: names([/\bcables?\b|\bcords?\b|\bwires?\b/i, /organi[sz]er|management|winder|\bclips?\b/i]) },
    { query: 'mechanical keyboard', is: names([/\bkeyboards?\b/i], /\bswitches\b|\bcables?\b|key(chain|ring)|stabilizer|lubricant|wrist rest/i) },
    { query: 'webcam', is: names([/\bweb ?cam(era)?\b/i, /\d{3,4}p\b|\b[248]k\b|auto ?focus/i]) },
    { query: 'usb c hub', is: names([/\bhub\b|dock(ing)? station/i, /usb|type[- ]?c/i]) },
    { query: 'esp32 development board', is: names([/\besp32|\barduino\b/i]) },
  ],
  heated: [
    { query: 'heated vest', is: (t) => matchesWinterKind('heated-vests', t) },
    { query: 'heated jacket', is: (t) => matchesWinterKind('heated-vests', t) },
    { query: 'heated gloves', is: names([/\bheat(ed|ing)\b/i, /\bgloves?\b|\bmittens?\b/i, POWERED], /oven|massag|battery for/i) },
    { query: 'heated socks', is: names([/\bheat(ed|ing)\b/i, /\bsocks?\b/i, POWERED], /insole|\bpad\b|\bmat\b|battery for/i) },
  ],
  grooming: [
    { query: 'electric hair clipper', is: names([/\bhair (clippers?|trimmers?)\b/i, /electric|cordless|recharg|\busb\b/i], /eyebrow|\brazor|\bnose\b|\bpets?\b|\bdogs?\b|\bcats?\b|guide comb|\boil\b/i) },
    { query: 'electric nail drill machine', is: names([/\bnail (drills?|grinder|sander|polisher)\b/i, /electric|recharg|cordless|\d ?rpm\b|machine/i], /dust collector|\bvacuum\b|\bpets?\b|\bdogs?\b|^\d+ ?pcs? (?:.* )?bits?\b/i) },
    { query: 'eyelash extension', is: names([/\b(eye)?lash(es)? extensions?\b/i], /glue|adhesive|\bbond\b|remover|tweezers?|practice|mannequin|\bpatch(es)?\b|\bbrush|sealant|\bplugs?\b/i) },
    { query: 'makeup brush set', is: names([/\bmake ?up brush(es)?\b/i, /\bset\b|\d ?pcs\b/i], /cleaner|cleaning|holder|organi[sz]er|\bbag\b|drying/i) },
  ],
  lights: [
    { query: 'led strip lights', is: names([/\bled\b/i, /\bstrip\b/i], /connector|power supply|\bchannel\b|\bprofile\b|\bclips?\b|\bwire\b|\bcars?\b/i) },
    { query: 'curtain string lights', is: names([/\b(curtain|string|fairy) lights?\b/i], /\bhooks?\b|\bclips?\b|power supply|extension/i) },
    { query: 'galaxy star projector', is: names([/\bgalaxy\b|\bstars?\b/i, /\bprojector\b/i], /\bcars?\b|\bfilm\b|\bdiscs?\b/i) },
    { query: 'tuya temperature humidity sensor', is: names([/\bhumidity\b/i, /tuya|zigbee|wi-?fi/i], /smoke|\bgas\b|thermostat|\bsoil\b/i) },
  ],
  kitchen: [
    { query: 'coffee grinder', is: names([/\bcoffee\b/i, /\bgrinder\b/i], /\bbrush\b|dosing|\bcup\b|\bburrs? for\b|cleaning/i) },
    { query: 'cordless vacuum cleaner', is: names([/\bvacuum cleaner\b/i, /cordless|wireless|handheld|robot/i], /\bfilters?\b|\bhose\b|\bnail\b|roller brush|\bbags?\b|\bbattery for\b|\bcars?\b/i) },
    { query: 'cutting board', is: names([/\b(cutting|chopping) boards?\b/i], /\brack\b|holder|\bstand\b|\boil\b|\bscraper\b|\btable\b/i) },
    { query: 'manual food chopper', is: names([/\bchopper\b|\bmincer\b|vegetable (cutter|slicer)/i], /\bblades? for\b|meat shredder/i) },
  ],
};
export const SEED_GROUPS = Object.keys(SEED_TOPICS) as SeedGroup[];

/**
 * The listings a group adds next. `found` holds one search result per topic, in
 * the order of SEED_TOPICS. Topics take turns, best selling first within each,
 * so cheap high-volume types cannot fill the day.
 */
export function chooseGroupSeeds<T extends { id: string; title: string; volume: number; rating: number }>(
  group: SeedGroup,
  found: T[][],
  held: ReadonlySet<string>,
  max = GROUP_SEEDS_PER_REGION
): T[] {
  const queues = SEED_TOPICS[group].map((topic, i) =>
    (found[i] ?? []).filter((p) => topic.is(p.title) && !PART.test(p.title) && hasSalesRecord(p))
  );
  // Reposts are dropped before the held check, so the copy of a held listing is not new either.
  const unique = new Set(dedupeListings(queues.flat()).map((p) => p.id));
  const turns = queues.map((q) => q.filter((p) => unique.has(p.id) && !held.has(p.id)).sort((a, b) => b.volume - a.volume));
  const out = new Map<string, T>();
  for (let i = 0; i < Math.max(0, ...turns.map((q) => q.length)); i++) {
    for (const q of turns) if (q[i] && out.size < max) out.set(q[i].id, q[i]);
  }
  return [...out.values()];
}

/**
 * Neighbour seeds: more listings like the ones real visitors clicked through to
 * AliExpress. A page click is the step that earns, so the products that drew
 * clicks in a region say what its next pages should be. Israel is included:
 * a click there earned the most per click in December.
 */
export const NEIGHBOUR_REGIONS: RegionCode[] = ['us', 'uk', 'eu', 'fr', 'de', 'es', 'it', 'il'];
/** Days of page clicks the job reads. */
export const NEIGHBOUR_WINDOW_DAYS = 14;
/** Most-clicked products per region that each get a search. */
export const NEIGHBOUR_SOURCES = 6;
/** New listings per clicked product and day. */
export const NEIGHBOURS_PER_SOURCE = 4;
/** How much of a clicked product's title a listing has to share to count as like it. */
export const NEIGHBOUR_MIN_OVERLAP = 0.2;
const QUERY_WORDS = 5;

/** A search for listings like a clicked product: the first words of its title that carry meaning. */
export function neighbourQuery(title: string): string | null {
  const words = tokenizeTitle(title).filter((w) => !/\d/.test(w)).slice(0, QUERY_WORDS);
  return words.length >= 2 ? words.join(' ') : null;
}

/** Listings like `source` to add next: same kind of product, a sales record, one copy each, best selling first, not held yet. */
export function chooseNeighbours<T extends { id: string; title: string; volume: number; rating: number }>(
  found: T[],
  source: { id: string; title: string },
  held: ReadonlySet<string>,
  max = NEIGHBOURS_PER_SOURCE
): T[] {
  return dedupeListings(
    found.filter((p) => p.id !== source.id && hasSalesRecord(p) && titleTokenOverlap(p.title, source.title) >= NEIGHBOUR_MIN_OVERLAP)
  )
    .filter((p) => !held.has(p.id))
    .slice(0, max);
}

export interface ClickedSource {
  region: string;
  id: string;
  title: string;
  clicks: number;
}

/** Each region's most-clicked product pages, most clicks first, for the regions the job seeds. */
export function topClickedSources(rows: ClickedSource[], perRegion = NEIGHBOUR_SOURCES): Map<string, ClickedSource[]> {
  const out = new Map<string, ClickedSource[]>();
  for (const r of [...rows].sort((a, b) => b.clicks - a.clicks)) {
    if (!(NEIGHBOUR_REGIONS as string[]).includes(r.region) || !r.title) continue;
    const list = out.get(r.region) ?? [];
    if (list.length < perRegion && !list.some((s) => s.id === r.id)) list.push(r);
    out.set(r.region, list);
  }
  return out;
}
