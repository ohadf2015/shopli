import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { HAIR_QUERIES, SEED_REGIONS, SEEDS_PER_REGION } from '../lib/catalogue-seeds';

const built = (p: string) => require(path.join(process.cwd(), '.test-build', p));
const ali = built('lib/aliexpress.js');
const neonPath = require.resolve('@neondatabase/serverless');
require(neonPath);
// The package's exports are read-only, so the whole module is swapped.
require.cache[neonPath]!.exports = { neon: () => async () => [{ holder: 'test', product_id: 'held' }] };
const handler = built('pages/api/cron/catalogue-seeds.js').default;

/** A dry run where hair searches answer `perPage[page - 1]` new listings in all. Returns the pages each region read and what it chose. */
async function run(perPage: number[]) {
  process.env.CRON_SECRET = 's';
  process.env.DATABASE_URL = 'postgres://test';
  const pages: Record<string, Set<number>> = {};
  ali.searchAliExpress = async (q: string, region: string, _size: number, _lang: string, { page }: { page: number }) => {
    if (!HAIR_QUERIES.includes(q)) return [];
    (pages[region] ??= new Set()).add(page);
    if (q !== HAIR_QUERIES[0]) return [];
    return Array.from({ length: perPage[page - 1] ?? 0 }, (_, i) => ({ id: `${page}-${i}`, title: `${page} ${i} Lace Front Human Hair Wig`, volume: 900, rating: 98 }));
  };
  let body: any;
  const res = { setHeader() {}, status() { return this; }, json(b: unknown) { body = b; return this; } };
  await handler({ query: { dry: '1' }, headers: { authorization: 'Bearer s' } }, res);
  return SEED_REGIONS.map((r) => ({ pages: pages[r].size, chosen: body.regions[r].chosen }));
}

test('hair searches read the next page only while the day is not filled', async () => {
  assert.deepEqual(await run([SEEDS_PER_REGION]), SEED_REGIONS.map(() => ({ pages: 1, chosen: SEEDS_PER_REGION })));
  assert.deepEqual(await run([40, 40, 40]), SEED_REGIONS.map(() => ({ pages: 2, chosen: SEEDS_PER_REGION })));
  assert.deepEqual(await run([10, 5, 5, 50]), SEED_REGIONS.map(() => ({ pages: 3, chosen: 20 })));
});
