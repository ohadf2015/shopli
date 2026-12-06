import { similarityScore, titleTokenOverlap, type SimilarCandidate } from './similar';
import { DUPLICATE_OVERLAP, dedupePicks } from './ranking';
import { passesFeaturedGate } from './quality';
import { ENDED_PRODUCTS } from './ended-products';

/** One feed_products row, as lib/feed-store.ts reads it. */
export interface CatalogueRow {
  product_id: string;
  title: string;
  price: number;
  currency: string;
  image_url: string;
  product_type: string;
  google_category: string;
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
  category?: string;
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
}

/** Same collection, or a close title at a similar price (see similarityScore weights). */
export const SIMILAR_MIN_SCORE = 40;
export const MIN_SIMILAR = 3;
export const POPULAR_POOL = 60;
export const PRICE_FRESH_MS = 36 * 3600 * 1000;

function spread(key: string, n: number): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return n ? (h ^ (h >>> 16)) % n : 0;
}

const asCandidate = (r: CatalogueRow): SimilarCandidate => ({
  id: r.product_id,
  title: r.title,
  price: r.price,
  rating: r.rating,
  volume: r.volume,
  category: r.product_type,
  imageUrl: r.image_url,
  affiliateLink: '',
  currency: r.currency,
});

export function recommendFromCatalogue(
  seeds: Seed[],
  catalogue: CatalogueRow[],
  { exclude = [], limit = 8, spreadKey = '', now = Date.now() }: { exclude?: string[]; limit?: number; spreadKey?: string; now?: number } = {}
): { tier: RecommendTier; items: Recommendation[] } {
  const byId = new Map(catalogue.map((r) => [r.product_id, r]));
  // A seed we stored speaks the catalogue's vocabulary: its collection and its untranslated title.
  const sources = seeds.map((s) => {
    const row = s.id ? byId.get(s.id) : undefined;
    return {
      id: s.id || '',
      title: row?.title || s.title,
      price: s.price,
      currency: s.currency,
      category: row?.product_type || s.category || '',
    };
  });
  const skip = new Set([...exclude, ...sources.map((s) => s.id), ...Object.keys(ENDED_PRODUCTS)]);

  const eligible = catalogue.filter(
    (r) =>
      !skip.has(r.product_id) &&
      r.price > 0 &&
      passesFeaturedGate(r) &&
      !sources.some((s) => titleTokenOverlap(s.title, r.title) >= DUPLICATE_OVERLAP)
  );

  const scored = eligible
    .map((r) => {
      const c = asCandidate(r);
      const score = Math.max(
        0,
        ...sources.map((s) =>
          similarityScore(
            { ...c, ...s, price: s.currency === r.currency ? s.price : 0, rating: 0, volume: 0 },
            c
          ).score
        )
      );
      return { row: r, title: r.title, score };
    })
    .filter((x) => x.score >= SIMILAR_MIN_SCORE)
    .sort((a, b) => b.score - a.score || b.row.volume - a.row.volume || a.row.product_id.localeCompare(b.row.product_id));
  const similar = dedupePicks(scored, { maxPerCategory: Infinity });

  let tier: RecommendTier = 'similar';
  let picked = similar.map((x) => x.row);
  if (picked.length < MIN_SIMILAR) {
    tier = 'popular';
    const top = [...eligible]
      .sort((a, b) => b.volume - a.volume || a.product_id.localeCompare(b.product_id))
      .slice(0, POPULAR_POOL);
    const at = spread(spreadKey, top.length);
    const rotated = [...top.slice(at), ...top.slice(0, at)].map((row) => ({ row, title: row.title }));
    picked = dedupePicks(rotated, { maxPerCategory: Infinity }).map((x) => x.row);
  }

  return {
    tier,
    items: picked.slice(0, limit).map((r) => ({
      productId: r.product_id,
      title: r.title,
      imageUrl: r.image_url,
      currency: r.currency,
      price: now - Date.parse(r.updated_at) < PRICE_FRESH_MS ? r.price : null,
      rating: r.rating,
      volume: r.volume,
      category: r.product_type,
    })),
  };
}
