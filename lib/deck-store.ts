import { ensureFeedProductsTable } from './feed-store';
import { PRICE_FRESH_MS } from './recommend';
import { MISPRICED_FROM, MISPRICED_UNTIL } from './verdict';
import { withHebrewTitles } from './hebrew-titles';
import { buildDeckCards, type DeckRow } from './deck-build';
import { DECK_WINDOW_DAYS, type DeckCard } from './deck';
import { looksDropped, type PickSnapshot } from './picks';
import { readPriceHistories } from './trend-velocity';

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

/**
 * Today's deck for a region, from the same daily snapshots the picks read
 * (product_volume_snapshots joined to feed_products). No AliExpress call; with
 * no database or on any error the answer is an empty deck, which the page shows
 * as an honest "check back later" instead of an error.
 */
export async function getDeckCards(region: string): Promise<DeckCard[]> {
  const sql = db();
  if (!sql || !(await ensureFeedProductsTable(sql))) return [];

  let rows: Array<Record<string, any>>;
  try {
    rows = await sql`
      SELECT s.product_id, s.seen_on, s.volume,
             CASE WHEN ${region}::text = 'us' OR s.seen_on < ${MISPRICED_FROM}::date OR s.seen_on >= ${MISPRICED_UNTIL}::date THEN s.price END AS price,
             CASE WHEN GREATEST(f.updated_at, f.priced_at) > now() - make_interval(secs => ${PRICE_FRESH_MS / 1000}) THEN f.price END AS price_now,
             f.title, f.image_url, f.rating, f.product_type
      FROM product_volume_snapshots s
      JOIN feed_products f ON f.product_id = s.product_id AND f.region = s.region
      WHERE s.region = ${region}
        AND s.seen_on >= CURRENT_DATE - ${DECK_WINDOW_DAYS}::int
      ORDER BY s.product_id, s.seen_on ASC`;
  } catch {
    return [];
  }

  const byProduct = new Map<string, DeckRow>();
  const current = new Map<string, number | null>();
  for (const r of rows) {
    const id = String(r.product_id);
    let row = byProduct.get(id);
    if (!row) {
      row = { productId: id, title: String(r.title || ''), imageUrl: String(r.image_url || ''), category: String(r.product_type || ''), rating: Number(r.rating || 0), volume: 0, snaps: [] };
      byProduct.set(id, row);
    }
    const snap: PickSnapshot = {
      productId: id,
      seenOn: new Date(r.seen_on).toISOString().slice(0, 10),
      volume: Number(r.volume),
      price: r.price == null ? null : Number(r.price),
    };
    row.snaps.push(snap);
    row.volume = snap.volume;
    current.set(id, Number(r.price_now) || null);
  }
  for (const [id, row] of byProduct) row.snaps[row.snaps.length - 1].price ??= current.get(id) ?? null;
  const histories = await readPriceHistories(sql, [...byProduct.values()].filter((r) => looksDropped(r.snaps)).map((r) => r.productId), region);
  for (const [id, history] of histories ?? []) byProduct.get(id)!.history = history;

  return withHebrewTitles(region, buildDeckCards([...byProduct.values()]), (c) => c.id);
}
