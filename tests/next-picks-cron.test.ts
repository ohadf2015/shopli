import { beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { isAdded, PICK_REGIONS, PICK_TRIAL_UNTIL, PICKS_PER_REGION } from '../lib/next-picks';
import { WATCH_PICKS_PER_DAY } from '../lib/trend-velocity';

const built = (p: string) => require(path.join(process.cwd(), '.test-build', p));
const ali = built('lib/aliexpress.js');
const neonPath = require.resolve('@neondatabase/serverless');
require(neonPath);

type Seen = { id: string; title: string };
const state = { seen: [] as Seen[], trial: new Map<string, boolean>(), watched: new Map<string, string>(), copies: new Set<string>() };

const sql = async (parts: TemplateStringsArray, ...v: any[]): Promise<any[]> => {
  const q = parts.join('?');
  if (/INSERT INTO cron_leases/.test(q)) return [{ holder: 'test' }];
  if (/SELECT added, count/.test(q)) {
    const n = (on: boolean) => [...state.trial].filter(([k, a]) => k.startsWith(`${v[0]}/`) && a === on).length;
    return [{ added: true, n: n(true) }, { added: false, n: n(false) }];
  }
  if (/FROM assistant_landings l/.test(q)) {
    const region = v[1];
    return state.seen.filter((s) => !state.trial.has(`${region}/${s.id}`)).map((s) => ({ product_id: s.id, region: 'xx', days: ['2027-01-02'], title: s.title, image_url: 'i' }));
  }
  if (/INSERT INTO pick_trial/.test(q)) {
    (v[1] as string[]).forEach((id, i) => state.trial.set(`${v[0]}/${id}`, v[2][i]));
    return [];
  }
  if (/INSERT INTO watched_products/.test(q)) {
    state.watched.set(`${v[1]}/${v[0]}`, v[2]);
    return [{ product_id: v[0] }];
  }
  if (/INSERT INTO product_copies/.test(q)) state.copies.add(`${v[1]}/${v[0]}`);
  return [];
};
require.cache[neonPath]!.exports = { neon: () => sql };
const handler = built('pages/api/cron/next-picks.js').default;

const seen = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: String(from + i), title: `Desk lamp ${from + i}` }));
const live = (ids: string[]) => ids.map((id) => ({ id, title: `Lamp ${id}`, price: 9, volume: 50, rating: 95, imageUrl: 'i' }));
const count = (region: string, added: boolean) => [...state.trial].filter(([k, a]) => k.startsWith(`${region}/`) && a === added).length;

async function run(query: Record<string, string> = {}) {
  process.env.CRON_SECRET = 's';
  process.env.DATABASE_URL = 'postgres://test';
  let status = 0;
  let body: any;
  const res = { setHeader() {}, status(s: number) { status = s; return this; }, json(b: unknown) { body = b; return this; } };
  await handler({ query, headers: { authorization: 'Bearer s' } }, res);
  return { status, body };
}

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-10T05:40:00Z') });
  Object.assign(state, { seen: [], trial: new Map(), watched: new Map(), copies: new Set() });
  ali.getProductsByIds = async (ids: string[]) => live(ids);
});

test('each country gets its day of picks and as many left out, and only the added ones are saved', async () => {
  state.seen = seen(300);
  const { status } = await run();
  assert.equal(status, 200);
  for (const r of PICK_REGIONS) assert.deepEqual([count(r, true), count(r, false)], [PICKS_PER_REGION, PICKS_PER_REGION], r);
  assert.equal(state.watched.size, WATCH_PICKS_PER_DAY);
  for (const [key, via] of state.watched) {
    assert.equal(via, 'pick');
    assert.ok(isAdded(key.split('/')[1]) && state.trial.get(key));
  }
  assert.deepEqual([...state.copies].sort(), [...state.watched.keys()].sort());
});

test('a second run on the same day adds nothing more', async () => {
  state.seen = seen(300);
  await run();
  const before = state.trial.size;
  await run();
  assert.equal(state.trial.size, before);
  assert.equal(state.watched.size, WATCH_PICKS_PER_DAY);
});

test('ended listings and human hair are in neither half', async () => {
  state.seen = [...seen(40, 1000), { id: 'hair', title: '13x4 Lace Front Human Hair Wig' }];
  ali.getProductsByIds = async (ids: string[]) => live(ids.filter((id) => Number(id) % 2));
  await run();
  const ids = [...state.trial.keys()].map((k) => k.split('/')[1]);
  assert.ok(ids.length && ids.every((id) => Number(id) % 2 === 1));
});

test('a dry run lists both halves and saves neither', async () => {
  state.seen = seen(60, 2000);
  const { body } = await run({ dry: '1' });
  assert.ok(body.regions.uk.titles.added.length && body.regions.uk.titles.leftOut.length);
  assert.equal(state.trial.size + state.watched.size, 0);
});

test('every lookup failing is an outage, and an empty list is not', async () => {
  assert.equal((await run()).status, 200);
  state.seen = seen(60, 3000);
  ali.getProductsByIds = async () => { throw new Error('refused'); };
  assert.equal((await run()).status, 502);
  assert.equal(state.trial.size, 0);
});

test('no picks are drawn once the trial is over', async () => {
  state.seen = seen(60, 4000);
  mock.timers.setTime(new Date(`${PICK_TRIAL_UNTIL}T05:40:00Z`).getTime());
  assert.deepEqual((await run()).body, { ended: PICK_TRIAL_UNTIL });
  assert.equal(state.trial.size, 0);
});
