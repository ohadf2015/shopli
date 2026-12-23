import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { authorized } from '../../../lib/admin-auth';
import { getProductsByIds, searchAliExpress, type SearchProduct } from '../../../lib/aliexpress';
import { chooseGroupSeeds, chooseSeeds, HAIR_QUERIES, HAIR_SEARCH_PAGES, SEED_GROUPS, SEED_REGIONS, SEED_TOPICS, SEEDS_PER_REGION } from '../../../lib/catalogue-seeds';
import { saveProductCopy } from '../../../lib/product-copy';
import { watchProduct, type WatchVia } from '../../../lib/trend-velocity';
import { cronRoute } from '../../../lib/cron-lease';

const DEADLINE_MS = 240_000;

interface RunRow {
  searches: number;
  found: number;
  failed: number;
  chosen: number;
  saved: number;
  titles?: string[];
}

/** One result per query, in order; a failed search is an empty one and is counted. */
async function searchAll(queries: string[], region: string, page: number) {
  let failed = 0;
  const found = await Promise.all(
    queries.map((q) =>
      searchAliExpress(q, region, 50, 'EN', { throwOnFailure: true, page }).catch(() => {
        failed++;
        return [] as SearchProduct[];
      })
    )
  );
  return { found, failed };
}

/** Saves a page copy and starts the daily price reading. Returns how many were saved. */
async function stock(region: string, chosen: SearchProduct[], via: WatchVia): Promise<number> {
  let saved = 0;
  for (let i = 0; i < chosen.length; i += 4) {
    // The page's own lookup: its language, its price. A listing it cannot find would be a dead page.
    const live = await getProductsByIds(chosen.slice(i, i + 4).map((p) => p.id), region).catch(() => [] as SearchProduct[]);
    for (const p of live) {
      if (!(p.price > 0) || !p.imageUrl) continue;
      if (!(await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }, 'id', via))) continue;
      await saveProductCopy(region, p);
      saved++;
    }
  }
  return saved;
}

/**
 * Adds listings to the catalogue (lib/catalogue-seeds.ts): human hair,
 * tagged 'seed', then the seed groups, tagged 'seed-<group>'. Each gets
 * a saved page copy and a daily price reading. `?dry=1` lists them without saving.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const sql = require('@neondatabase/serverless').neon(url);
  const dry = req.query.dry === '1';
  const started = Date.now();
  const out: Record<string, RunRow> = {};
  const late = () => Date.now() - started > DEADLINE_MS;

  const run = async (key: string, region: string, queries: string[], via: WatchVia, choose: (found: SearchProduct[][], held: Set<string>) => SearchProduct[], pages = 1, enough = 0) => {
    const held: Array<{ product_id: string }> = await sql`SELECT product_id FROM watched_products WHERE region = ${region}`;
    const heldIds = new Set(held.map((r) => r.product_id));
    const found: SearchProduct[][] = [];
    let failed = 0;
    let searches = 0;
    let chosen: SearchProduct[] = [];
    for (let page = 1; page <= pages && !late(); page++) {
      const read = await searchAll(queries, region, page);
      found.push(...read.found);
      failed += read.failed;
      searches += queries.length;
      chosen = choose(found, heldIds);
      if (chosen.length >= enough) break;
    }
    out[key] = {
      searches,
      found: found.flat().length,
      failed,
      chosen: chosen.length,
      saved: dry ? 0 : await stock(region, chosen, via),
      ...(dry ? { titles: chosen.map((p) => p.title) } : {}),
    };
  };

  for (const region of SEED_REGIONS) {
    if (late()) break;
    await run(region, region, HAIR_QUERIES, 'seed', (found, held) => chooseSeeds(found.flat(), held), HAIR_SEARCH_PAGES, SEEDS_PER_REGION);
  }
  // Group by group, so a run cut short by the deadline loses the newest group, not a region of every one.
  for (const group of SEED_GROUPS) {
    for (const region of SEED_REGIONS) {
      if (late()) break;
      await run(`${region}/${group}`, region, SEED_TOPICS[group].map((t) => t.query), `seed-${group}`, (found, held) => chooseGroupSeeds(group, found, held));
    }
  }

  const rows = Object.values(out);
  const total = (k: 'searches' | 'failed' | 'saved') => rows.reduce((n, r) => n + r[k], 0);
  const searches = total('searches');
  const failed = total('failed');
  console.log('[CATALOGUE-SEEDS]', JSON.stringify({ dry, searches, failed, saved: total('saved'), late: late() }));
  // Every search failing is an outage, not a full catalogue.
  res.status(failed === searches ? 502 : 200).json({ dry, regions: out, ms: Date.now() - started });
}

export default cronRoute('catalogue-seeds', sweepRoute('catalogue-seeds', handler));
