import {
  aggregateSnapshots,
  pickReason,
  scorePick,
  DROP_MIN_PCT,
  DROP_MIN_PER_DAY,
  SURGE_MIN_PER_DAY,
  type PickSnapshot,
} from './picks';
import { dedupePicks } from './ranking';
import { passesQualityGate, qualityTier, FEATURED_MIN_RATE } from './quality';
import { DECK_MIN_READINGS, DECK_PER_KIND, type DeckCard, type DeckChip } from './deck';
import type { PricePoint } from './verdict';

/**
 * The server half of the deal deck: raw price and order readings in, cards out.
 * Pure, so every rule below is testable without a database.
 *
 * A card needs a title, a photo, a price and one honest chip. In priority order:
 *   drop   cheaper than its own usual price by at least a pick's minimum, a drop
 *          the product page would confirm too (see aggregateSnapshots), and still
 *          selling (a discount on something nobody buys is a clearance shelf);
 *   sold   orders per day lately, when that is at least a surging pick's floor;
 *   rated  the top quality tier: 96% positive feedback on 500+ orders.
 * Anything with none of the three is left out rather than shown with a vague line.
 */

export interface DeckRow {
  productId: string;
  title: string;
  imageUrl: string;
  category: string;
  rating: number;
  volume: number;
  snaps: PickSnapshot[];
  /** Its longer price record, for a product whose price looks low. */
  history?: PricePoint[];
}

/** Newest reading must be this close to the freshest reading in the region, or the listing is likely gone. */
export const DECK_MAX_STALE_DAYS = 3;

const day = (d: string) => Date.parse(`${d}T00:00:00Z`);

interface Scored extends DeckCard {
  score: number;
}

export function chipFor(
  m: { dropPct: number; recentPerDay: number; surge: number; perDay: number },
  readings: number,
  rating: number,
  volume: number,
  reason: ReturnType<typeof pickReason>
): DeckChip | null {
  if (m.dropPct >= DROP_MIN_PCT && readings >= DECK_MIN_READINGS && m.recentPerDay >= DROP_MIN_PER_DAY) {
    return { kind: 'drop', value: Math.round(m.dropPct) };
  }
  const perDay = Math.round(m.recentPerDay);
  if ((reason === 'surging' || reason === 'bestseller') && perDay >= SURGE_MIN_PER_DAY) {
    return { kind: 'sold', value: perDay };
  }
  if (qualityTier({ rating, volume }) === 'top') return { kind: 'rated', value: Math.round(rating) };
  return null;
}

export function buildDeckCards(rows: DeckRow[], perKind = DECK_PER_KIND): DeckCard[] {
  const metrics = rows.map((r) => ({ r, m: aggregateSnapshots(r.snaps, r.history) }));
  const newest = Math.max(0, ...metrics.map((x) => (x.m ? day(x.m.asOf) : 0)));

  const scored: Scored[] = [];
  for (const { r, m } of metrics) {
    if (!m || !r.title || !r.imageUrl) continue;
    const price = m.priceNow ?? 0;
    if (!(price > 0)) continue;
    if (newest - day(m.asOf) > DECK_MAX_STALE_DAYS * 86400000) continue;
    if (!passesQualityGate({ rating: r.rating, volume: r.volume })) continue;
    // The same showcase bar the picks clear; a rating of 0 means "not reported", not "bad".
    if (r.rating > 0 && r.rating < FEATURED_MIN_RATE) continue;

    const priced = r.snaps.filter((s) => typeof s.price === 'number' && s.price > 0).sort((a, b) => a.seenOn.localeCompare(b.seenOn));
    const chip = chipFor(m, priced.length, r.rating, r.volume, pickReason(m));
    if (!chip) continue;
    const hist: DeckCard['hist'] =
      priced.length >= DECK_MIN_READINGS
        ? priced.map((s) => [Math.round((day(m.asOf) - day(s.seenOn)) / 86400000), s.price as number])
        : [];
    scored.push({
      id: r.productId,
      title: r.title,
      price,
      imageUrl: r.imageUrl,
      category: r.category,
      chip,
      hist,
      asOf: m.asOf,
      rating: r.rating,
      volume: r.volume,
      score: scorePick(m, r.rating, r.volume),
    });
  }

  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  // The same item from five sellers is one card; a category may fill several, since the deck is shuffled afterwards.
  const unique = dedupePicks(scored, { maxPerCategory: 6 });
  const taken = { drop: 0, sold: 0, rated: 0 };
  const out: DeckCard[] = [];
  for (const c of unique) {
    if (taken[c.chip.kind] >= perKind) continue;
    taken[c.chip.kind]++;
    const { score: _score, ...card } = c;
    out.push(card);
  }
  return out;
}
