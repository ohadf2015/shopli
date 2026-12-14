import { waitUntil } from '@vercel/functions';
import { searchAliExpress, withProductPageOffers } from './aliexpress';
import { filterQuality } from './quality';
import { rankByQuery } from './search-rank';
import { recordStats, type StatIncrement } from './discovery-beacon';
import {
  emptyStats,
  loadSlotStats,
  pickCards,
  regionCurrency,
  toSlotCard,
  topicPool,
  type Candidate,
  type SlotCard,
  type SlotConfig,
  type SlotEvent,
  type SlotStats,
} from './partner-slots';

const POOL_MS = 60 * 60 * 1000;
const POOL_FAIL_MS = 5 * 60 * 1000;
const STATS_MS = 10 * 60 * 1000;
const STATS_CAP_MS = 400;

function db(): any {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([p.catch(() => fallback), new Promise<T>((r) => (timer = setTimeout(() => r(fallback), ms)))]).finally(() => clearTimeout(timer));
}

async function buildPool(slot: SlotConfig, region: string): Promise<Candidate[]> {
  const currency = regionCurrency(slot, region);
  const perTopic = await Promise.all(
    slot.topics.map(async (t) => {
      const found = rankByQuery(filterQuality(await searchAliExpress(t.query, region, 18)), t.query).slice(0, 10);
      const priced = await withProductPageOffers(found, region, 4000);
      return topicPool(t.id, priced, currency);
    }),
  );
  return perTopic.flat();
}

const pools = new Map<string, { at: number; ok: boolean; value: Promise<Candidate[]> }>();

/** Candidates for a slot and region, rebuilt hourly per instance; a rebuild that misses the cap still lands for the next view. */
export function getPool(slot: SlotConfig, region: string, capMs: number): Promise<Candidate[]> {
  const key = `${slot.id}:${region}`;
  const hit = pools.get(key);
  if (!hit || Date.now() - hit.at > (hit.ok ? POOL_MS : POOL_FAIL_MS)) {
    const entry = { at: Date.now(), ok: true, value: Promise.resolve([] as Candidate[]) };
    entry.value = buildPool(slot, region).then(
      (c) => {
        entry.ok = c.length > 0;
        return c;
      },
      () => {
        entry.ok = false;
        return [];
      },
    );
    pools.set(key, entry);
    waitUntil(entry.value);
    // Keep serving the previous pool while the new one builds.
    if (hit) return hit.value.then((old) => (old.length ? old : within(entry.value, capMs, [])));
  }
  return within(pools.get(key)!.value, capMs, []);
}

const stats = new Map<string, { at: number; value: Promise<SlotStats> }>();

export function getSlotStats(slot: string): Promise<SlotStats> {
  let hit = stats.get(slot);
  if (!hit || Date.now() - hit.at > STATS_MS) {
    const sql = db();
    hit = { at: Date.now(), value: sql ? loadSlotStats(sql, slot).catch(() => emptyStats()) : Promise.resolve(emptyStats()) };
    stats.set(slot, hit);
  }
  return within(hit.value, STATS_CAP_MS, emptyStats());
}

export async function slotCards(slot: SlotConfig, region: string, capMs = 2500): Promise<SlotCard[]> {
  const [pool, learned] = await Promise.all([getPool(slot, region, capMs), getSlotStats(slot.id)]);
  return pickCards(pool, learned).map((c) => toSlotCard(slot, c, region));
}

/** One view or click of a slot card, counted per product and per topic. */
export function slotIncrements(e: SlotEvent, country: string, click: boolean): StatIncrement[] {
  const base = { region: e.region, country, surface: e.slot.id, impressions: click ? 0 : 1, clicks: click ? 1 : 0 };
  return [
    { ...base, dim: 'product', key: e.productId },
    { ...base, dim: 'topic', key: e.topic },
  ];
}

export async function recordSlotEvent(e: SlotEvent, country: string, click: boolean): Promise<void> {
  const sql = db();
  if (sql) await recordStats(sql, slotIncrements(e, country, click));
}
