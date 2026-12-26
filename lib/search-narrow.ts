import { foldWords, queryWords, stem } from './search-text';

/**
 * What the results page works out from the products it already holds: words to narrow them by, and which
 * of them are something else that only mentions the search. Runs in the browser, asks nobody anything.
 */

interface Named {
  title: string;
  category?: string;
  categoryPath?: string;
}

/** Words that split no list usefully: how it is sold, for whom in general, and seller padding. */
const PLAIN = new Set(
  foldWords(`new hot sale free shipping high quality style fashion original official brand store set pack pcs pc piece pieces kit lot
    for with and the of in to by from on at up all use your home gift gifts product products best good super multi type model version
    compatible suitable support function multifunctional universal available random size sizes color colors colour
    für mit und der die das von zum zur auf bei neu stück geeignet hochwertige
    pour avec et de du des la le les un une sur en au aux nouveau pièces compatible haute qualité
    para con y el los las un una en por nuevo piezas compatible alta calidad
    per e il lo gli i di da del della nuovo pezzi compatibile alta qualità
    для с и в на от из под новый шт штук набор
    עם של או גם כל חדש חדשה חבילה סט יחידות איכות גבוהה מתאים מתאימה`)
);

export interface NarrowWord {
  /** What titles are compared on. */
  key: string;
  /** As the titles write it. */
  label: string;
  count: number;
}

const MAX_WORDS = 8;
/** A word on fewer cards than this narrows to nearly nothing. */
const MIN_HITS = 3;
/** A word on more than this share of the cards leaves the list much as it was; a size splits it even at more. */
const MAX_SHARE = 0.4;
const MAX_MEASURE_SHARE = 0.6;

const keysOf = (title: string) => new Set(foldWords(title).map(stem));

/** Words several of the titles share and others do not, sizes and wattages first, for "power bank": 20000mAh, magnetic, mini. */
export function narrowWords(products: Named[], q: string): NarrowWord[] {
  if (products.length < MIN_HITS * 2) return [];
  const asked = new Set(queryWords(q).map(stem));
  const found = new Map<string, { count: number; spelled: Map<string, number> }>();
  for (const p of products) {
    const seen = new Set<string>();
    for (const raw of p.title.split(/[^\p{L}\p{M}\p{N}.'’׳״"-]+/u)) {
      const folded = foldWords(raw);
      if (folded.length !== 1) continue;
      const key = stem(folded[0]);
      if (key.length < 3 || /^\p{N}+$/u.test(key) || PLAIN.has(folded[0]) || asked.has(key) || seen.has(key)) continue;
      seen.add(key);
      const label = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      let f = found.get(key);
      if (!f) found.set(key, (f = { count: 0, spelled: new Map() }));
      f.count++;
      f.spelled.set(label, (f.spelled.get(label) || 0) + 1);
    }
  }
  const measure = (key: string) => Number(/^\d+(\p{L}{1,4})$/u.test(key));
  return [...found]
    .filter(([key, f]) => f.count >= MIN_HITS && f.count <= Math.max(MIN_HITS, products.length * (measure(key) ? MAX_MEASURE_SHARE : MAX_SHARE)))
    .map(([key, f]) => ({ key, count: f.count, label: [...f.spelled].sort((a, b) => b[1] - a[1])[0][0] }))
    .sort((a, b) => measure(b.key) - measure(a.key) || b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, MAX_WORDS);
}

export const hasWord = (p: Named, key: string): boolean => keysOf(p.title).has(key);

/** The thing searched for is named among a title's first words; past them it is often what the item goes with. */
const EARLY = 6;
const aisle = (p: Named) => (p.categoryPath || '').split('>').slice(0, 2).map((s) => s.trim()).filter(Boolean).join(' > ');

/**
 * Splits off listings that are another kind of thing: the search comes late in the title and AliExpress keeps
 * them in a category that none of the clear matches is in. A flashlight "with power bank" is one; a shoulder bag
 * whose title gets to "shoulder bag" late is not, because it sits with the other bags. Order is kept in both.
 */
export function splitMentions<T extends Named>(products: T[], q: string): { main: T[]; mentions: T[] } {
  const words = queryWords(q).map(stem);
  const at = (p: T) => {
    const title = foldWords(p.title).map(stem);
    const places = words.map((w) => title.findIndex((t) => t.startsWith(w)));
    return places.some((i) => i < 0) ? null : Math.max(...places);
  };
  const place = new Map(products.map((p) => [p, at(p)]));
  const clear = products.filter((p) => (place.get(p) ?? EARLY) < EARLY + words.length - 1);
  const aisles = new Set(clear.map(aisle).filter(Boolean));
  if (clear.length < 3 || !aisles.size) return { main: products, mentions: [] };
  const aside = (p: T) => (place.get(p) ?? 0) >= EARLY + words.length - 1 && !!aisle(p) && !aisles.has(aisle(p));
  return { main: products.filter((p) => !aside(p)), mentions: products.filter(aside) };
}
