import { tokenizeTitle, tokenOverlap } from './similar';
import { dedupePicks } from './ranking';
import { passesFeaturedGate, passesQualityGate } from './quality';
import { ENDED_PRODUCTS } from './ended-products';

/** A product with a Shopli page: a feed_products row, a product_copies row, or both merged. */
export interface CatalogueRow {
  product_id: string;
  title: string;
  price: number;
  currency: string;
  image_url: string;
  /** Shopli collection name; '' for a product only stored as a copy. */
  product_type: string;
  /** AliExpress's "Top > Second" category; '' for a feed-only row. */
  category_path: string;
  volume: number;
  rating: number;
  /** ISO timestamp. */
  updated_at: string;
}

export interface Seed {
  id?: string;
  title: string;
  price: number;
  currency: string;
  /** AliExpress category path, as the live product carries it. */
  categoryPath?: string;
  /** Shopli collection name. */
  collection?: string;
}

export type RecommendTier = 'similar' | 'popular';

export interface Recommendation {
  productId: string;
  title: string;
  imageUrl: string;
  currency: string;
  /** null when the stored price is too old to show. */
  price: number | null;
  rating: number;
  volume: number;
  category: string;
  /** "Instead" rows only: name-word overlap with the product, measured on the catalogue's own titles before any translation. */
  overlap?: number;
  /** "Instead" rows only: same AliExpress second-level category as the product. */
  samePath?: boolean;
}

/** Title overlap that makes two products the same kind even across categories. */
export const STRONG_OVERLAP = 0.3;
/** Same listing from another seller; looser than the picks' cutoff because buyers do buy the same spec from another brand. */
export const CLONE_OVERLAP = 0.6;
export const MIN_SIMILAR = 3;
export const POPULAR_POOL = 60;
export const PRICE_FRESH_MS = 36 * 3600 * 1000;
export const isPriceFresh = (pricedAt: string, now = Date.now()) => now - Date.parse(pricedAt) < PRICE_FRESH_MS;

const level2 = (path?: string) => (path || '').split('>').slice(0, 2).map((s) => s.trim()).filter(Boolean).join(' > ');

// Rows are cached for ten minutes, so their tokens are worth keeping with them.
const rowTokens = new WeakMap<CatalogueRow, Set<string>>();
function tokensOf(r: CatalogueRow): Set<string> {
  let t = rowTokens.get(r);
  if (!t) rowTokens.set(r, (t = new Set(tokenizeTitle(r.title))));
  return t;
}

function spread(key: string, n: number): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return n ? (h ^ (h >>> 16)) % n : 0;
}

/** One row per product: the copy's category path, the fresher price, the feed's collection. */
export function mergeCatalogue(feed: CatalogueRow[], copies: CatalogueRow[]): CatalogueRow[] {
  const byId = new Map(feed.map((r) => [r.product_id, r]));
  for (const c of copies) {
    const f = byId.get(c.product_id);
    if (!f) byId.set(c.product_id, c);
    else {
      const fresher = Date.parse(c.updated_at) > Date.parse(f.updated_at) ? c : f;
      byId.set(c.product_id, { ...fresher, product_type: f.product_type, category_path: c.category_path || f.category_path });
    }
  }
  return [...byId.values()];
}

export function recommendFromCatalogue(
  seeds: Seed[],
  catalogue: CatalogueRow[],
  { exclude = [], limit = 8, spreadKey = '', now = Date.now() }: { exclude?: string[]; limit?: number; spreadKey?: string; now?: number } = {}
): { tier: RecommendTier; items: Recommendation[] } {
  const byId = new Map(catalogue.map((r) => [r.product_id, r]));
  // A seed we stored speaks the catalogue's vocabulary: its untranslated title, path and collection.
  const sources = seeds.map((s) => {
    const row = s.id ? byId.get(s.id) : undefined;
    return {
      id: s.id || '',
      title: row?.title || s.title,
      tokens: new Set(tokenizeTitle(row?.title || s.title)),
      price: s.price,
      currency: s.currency,
      path: level2(row?.category_path || s.categoryPath),
      collection: row?.product_type || s.collection || '',
    };
  });
  const skip = new Set([...exclude, ...sources.map((s) => s.id), ...Object.keys(ENDED_PRODUCTS)]);

  const eligible = catalogue.filter(
    (r) =>
      !skip.has(r.product_id) &&
      r.price > 0 &&
      passesQualityGate(r) &&
      !sources.some((s) => tokenOverlap(s.tokens, tokensOf(r)) >= CLONE_OVERLAP)
  );

  const scored = [];
  for (const r of eligible) {
    const path = level2(r.category_path);
    let best: { overlap: number; distance: number } | null = null;
    for (const s of sources) {
      const overlap = tokenOverlap(s.tokens, tokensOf(r));
      // A collection name alone can be seasonal ("Black Friday"), so it needs a shared word too.
      const sameKind = path ? path === s.path : !!s.collection && r.product_type === s.collection && overlap > 0;
      if (!sameKind && overlap < STRONG_OVERLAP) continue;
      const distance = s.currency === r.currency && s.price > 0 ? Math.abs(Math.log(r.price / s.price)) : Infinity;
      if (!best || overlap > best.overlap || (overlap === best.overlap && distance < best.distance)) best = { overlap, distance };
    }
    if (best) scored.push({ row: r, title: r.title, ...best });
  }
  scored.sort(
    (a, b) =>
      b.overlap - a.overlap ||
      a.distance - b.distance ||
      b.row.volume - a.row.volume ||
      a.row.product_id.localeCompare(b.row.product_id)
  );

  // A product with a price to show beats a closer match without one, as long as enough of them are left.
  const priced = <T,>(xs: T[], rowOf: (x: T) => CatalogueRow, min: number) => {
    const fresh = xs.filter((x) => isPriceFresh(rowOf(x).updated_at, now));
    return fresh.length >= min ? fresh : xs;
  };
  let tier: RecommendTier = 'similar';
  let picked = dedupePicks(priced(scored, (x) => x.row, MIN_SIMILAR), { maxPerCategory: Infinity, limit, overlap: CLONE_OVERLAP }).map((x) => x.row);
  if (picked.length < MIN_SIMILAR) {
    tier = 'popular';
    // A match earns its place by being alike; an unrelated pick has to be one of the best.
    const top = priced(eligible.filter(passesFeaturedGate), (r) => r, limit)
      .sort((a, b) => b.volume - a.volume || a.product_id.localeCompare(b.product_id))
      .slice(0, POPULAR_POOL);
    const at = spread(spreadKey, top.length);
    const rotated = [...top.slice(at), ...top.slice(0, at)].map((row) => ({
      row,
      title: row.title,
      category: row.category_path.split('>')[0].trim() || row.product_type,
    }));
    // Best sellers are nearly all phone accessories; one per top-level category keeps the list varied.
    const varied = dedupePicks(rotated, { maxPerCategory: 1, limit });
    picked = (varied.length < limit ? dedupePicks(rotated, { seed: varied, maxPerCategory: Infinity, limit }) : varied).map((x) => x.row);
  }

  return {
    tier,
    items: picked.map((r) => ({
      productId: r.product_id,
      title: r.title,
      imageUrl: r.image_url,
      currency: r.currency,
      price: isPriceFresh(r.updated_at, now) ? r.price : null,
      rating: r.rating,
      volume: r.volume,
      category: r.product_type || level2(r.category_path),
    })),
  };
}

/** Rows of the product page's picks: other versions of this item, things from its set, and a pool of surprise finds. */
export interface PdpPickSets {
  instead: Recommendation[];
  with: Recommendation[];
  surprise: Recommendation[];
}

/** Title overlap at which a pick is another version of the same item rather than something to use with it. */
export const SAME_ITEM_OVERLAP = 0.15;
export const PICKS_PER_ROW = 6;
export const SURPRISE_POOL = 8;

/**
 * Groups the catalogue around one product. "Instead" shares the product's name words;
 * "with" comes from the same themed set or aisle but is a different item; the surprise
 * pool is well-rated and much-ordered, from elsewhere, one per category.
 * Only products with a current price take part: a card without one is never drawn.
 */
export function pdpPicksFromCatalogue(
  seed: Seed & { id: string; theme?: string },
  catalogue: CatalogueRow[],
  { spreadKey = seed.id, now = Date.now() }: { spreadKey?: string; now?: number } = {}
): PdpPickSets {
  const own = catalogue.find((r) => r.product_id === seed.id);
  const tokens = new Set(tokenizeTitle(own?.title || seed.title));
  const path = level2(own?.category_path || seed.categoryPath);
  const top = (p: string) => p.split('>')[0].trim();
  const theme = seed.theme || '';
  const skip = new Set([seed.id, ...Object.keys(ENDED_PRODUCTS)]);
  const eligible = catalogue.filter(
    (r) => !skip.has(r.product_id) && r.price > 0 && isPriceFresh(r.updated_at, now) && passesQualityGate(r) && tokenOverlap(tokens, tokensOf(r)) < CLONE_OVERLAP
  );

  const instead: Array<{ row: CatalogueRow; title: string; overlap: number; distance: number; samePath: boolean }> = [];
  const withRows: Array<{ row: CatalogueRow; title: string; category: string }> = [];
  for (const r of eligible) {
    const overlap = tokenOverlap(tokens, tokensOf(r));
    const samePath = !!path && level2(r.category_path) === path;
    const sameSet = !!theme && r.product_type === theme;
    // Any collection, seasonal ones too, can hold another version of the item; only a themed set says what goes with it.
    const sameShelf = sameSet || (!!seed.collection && r.product_type === seed.collection);
    if (overlap >= STRONG_OVERLAP || ((samePath || sameShelf) && overlap >= SAME_ITEM_OVERLAP)) {
      const distance = seed.currency === r.currency && seed.price > 0 ? Math.abs(Math.log(r.price / seed.price)) : Infinity;
      instead.push({ row: r, title: r.title, overlap, distance, samePath });
    } else if (samePath || sameSet) {
      withRows.push({ row: r, title: r.title, category: '' });
    }
  }
  instead.sort((a, b) => b.overlap - a.overlap || a.distance - b.distance || b.row.volume - a.row.volume || a.row.product_id.localeCompare(b.row.product_id));
  withRows.sort((a, b) => b.row.volume - a.row.volume || a.row.product_id.localeCompare(b.row.product_id));

  const insteadKept = dedupePicks(instead, { maxPerCategory: Infinity, limit: PICKS_PER_ROW, overlap: CLONE_OVERLAP });
  const insteadPicked = insteadKept.map((x) => x.row);
  // Three kettles is one pick; the row is for the different things that go with this one.
  const withPicked = dedupePicks(withRows, { maxPerCategory: Infinity, limit: PICKS_PER_ROW, overlap: STRONG_OVERLAP }).map((x) => x.row);

  const taken = new Set([...insteadPicked, ...withPicked].map((r) => r.product_id));
  const home = top(own?.category_path || seed.categoryPath || '') || own?.product_type || seed.collection || '';
  const pool = eligible
    .filter((r) => !taken.has(r.product_id) && passesFeaturedGate(r))
    .map((row) => ({ row, title: row.title, category: top(row.category_path) || row.product_type }))
    .filter((x) => x.category && x.category !== home && x.row.product_type !== theme)
    .sort((a, b) => b.row.volume - a.row.volume || a.row.product_id.localeCompare(b.row.product_id))
    .slice(0, POPULAR_POOL);
  const at = spread(spreadKey, pool.length);
  const surprise = dedupePicks([...pool.slice(at), ...pool.slice(0, at)], { maxPerCategory: 1, limit: SURPRISE_POOL }).map((x) => x.row);

  const out = (r: CatalogueRow): Recommendation => ({
    productId: r.product_id,
    title: r.title,
    imageUrl: r.image_url,
    currency: r.currency,
    price: isPriceFresh(r.updated_at, now) ? r.price : null,
    rating: r.rating,
    volume: r.volume,
    category: r.product_type || level2(r.category_path),
  });
  return {
    instead: insteadKept.map((x) => ({ ...out(x.row), overlap: Math.round(x.overlap * 100) / 100, samePath: x.samePath })),
    with: withPicked.map(out),
    surprise: surprise.map(out),
  };
}
