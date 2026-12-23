import './ali-env';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { getProductsByIds, type SearchProduct } from '../lib/aliexpress';
import { asSweep } from '../lib/ali-limiter';
import { watchedWithoutCopy } from '../lib/product-copy';
import { sweepWatched } from '../lib/watched-sweep';

const LIMITED = { error_response: { code: 'ApiCallLimit', msg: 'this ban will last 1 seconds' } };
const realFetch = globalThis.fetch;
const realTimeout = globalThis.setTimeout;
afterEach(() => { globalThis.fetch = realFetch; globalThis.setTimeout = realTimeout; });

const id = (n: number) => String(1005000000000000 + n);
const due = (from: number, to: number, region = 'eu') => Array.from({ length: to - from + 1 }, (_, i) => ({ id: id(from + i), region }));

/** AliExpress over the wire: productdetail.get knows `listed`, product.query knows `queryOnly` and ignores ids it does not have. */
function aliexpress(listed: (id: string) => boolean, queryOnly: (id: string) => boolean = () => false, refuse: () => boolean = () => false) {
  const asked: Array<{ method: string; ids: string[]; params: Record<string, string> }> = [];
  globalThis.setTimeout = ((fn: () => void, ms = 0) => realTimeout(fn, ms > 3000 ? ms : 0)) as typeof setTimeout;
  globalThis.fetch = (async (url: string) => {
    const params = Object.fromEntries(new URL(url).searchParams);
    const method = params.method.replace('aliexpress.affiliate.', '');
    const ids = (params.product_ids ?? '').split(',');
    asked.push({ method, ids, params });
    if (refuse()) return { json: async () => LIMITED };
    const product = (p: string) => ({
      product_id: p, product_title: `Lamp ${p} ${params.target_language}`, target_sale_price: String(Number(p) % 97 + 1),
      target_sale_price_currency: params.target_currency, lastest_volume: String(Number(p) % 13 + 1), promotion_link: `https://s.click.aliexpress.com/s/${p}`,
      shop_name: params.country ?? params.ship_to_country,
    });
    const found = ids.filter(method === 'productdetail.get' ? listed : queryOnly).map(product);
    const result = found.length ? { products: { product: found } } : {};
    return { json: async () => ({ [`aliexpress_affiliate_${method.replace('.', '_')}_response`]: { resp_result: { resp_code: found.length ? 200 : 405, result } } }) };
  }) as unknown as typeof fetch;
  return asked;
}

function store(fails: (region: string, products: SearchProduct[]) => boolean = () => false) {
  const rows = new Map<string, SearchProduct>();
  const tried = new Set<string>();
  return {
    rows, tried,
    save: async (region: string, products: SearchProduct[]) => {
      if (fails(region, products)) return false;
      for (const p of products) rows.set(`${region}/${p.id}`, p);
      return true;
    },
    markTried: async (region: string, ids: string[]) => { for (const i of ids) tried.add(`${region}/${i}`); },
  };
}
const sorted = (rows: Map<string, SearchProduct>) => [...rows].sort(([a], [b]) => a.localeCompare(b));
const GOING = { stopped: false as const };

test('one call for twenty products stores the same rows as five calls for four', async () => {
  // 17-20 are gone from the detail lookup; 18 is only known to the search method.
  for (const region of ['eu', 'il', 'us']) {
    const ask = async (perCall: number) => {
      const asked = aliexpress((p) => p < id(17), (p) => p === id(18));
      const s = store();
      const counts = await sweepWatched(due(1, 20, region), GOING, () => true, s, perCall);
      return { s, counts, asked };
    };
    const four = await ask(4);
    const twenty = await ask(20);
    assert.equal(four.s.rows.size, 17);
    assert.deepEqual(sorted(twenty.s.rows), sorted(four.s.rows));
    assert.deepEqual(twenty.s.tried, four.s.tried);
    assert.equal(twenty.s.tried.size, 20);
    assert.deepEqual([twenty.counts.read, twenty.counts.missing, twenty.counts.left], [17, 3, 0]);
    assert.equal(four.asked.length, 6);
    assert.equal(twenty.asked.length, 3);
    const { country, target_currency, target_language } = twenty.asked[0].params;
    assert.deepEqual({ country, target_currency, target_language }, (({ country, target_currency, target_language }) => ({ country, target_currency, target_language }))(four.asked[0].params));
  }
});

test('no call names more products than its method is known to take', async () => {
  const asked = aliexpress(() => false);
  await sweepWatched([...due(1, 45), ...due(1, 7, 'de')], GOING, () => true, store());
  assert.ok(asked.every((c) => c.ids.length <= (c.method === 'productdetail.get' ? 20 : 4)));
  assert.ok(asked.some((c) => c.ids.length === 20));
});

test('a page still asks for four at most', async () => {
  const asked = aliexpress(() => true);
  assert.equal((await getProductsByIds(due(101, 110).map((d) => d.id), 'eu')).length, 4);
  assert.equal(asked[0].ids.length, 4);
});

test('a run out of time leaves the rest due, and the next one reads only that', async () => {
  const s = store();
  const all = due(201, 400);
  const first = aliexpress(() => true);
  let batches = 0;
  const cut = await sweepWatched(all, GOING, () => batches++ < 4, s);
  assert.equal(cut.read, 80);
  assert.equal(cut.left, 120);

  const second = aliexpress(() => true);
  const rest = await sweepWatched(all.filter((d) => !s.tried.has(`${d.region}/${d.id}`)), GOING, () => true, s);
  assert.equal(rest.left, 0);
  assert.equal(s.rows.size, 200);
  const before = new Set(first.flatMap((c) => c.ids));
  assert.ok(second.flatMap((c) => c.ids).every((i) => !before.has(i)));
});

test('refused calls leave their products due and never mark them as gone', async () => {
  aliexpress(() => true, undefined, () => true);
  const s = store();
  const run = await asSweep('watched-snapshot', (sweep) => sweepWatched(due(501, 900), sweep, () => true, s), async () => {});
  assert.equal(run.left, 400);
  assert.equal(run.missing, 0);
  assert.equal(s.tried.size, 0);
});

test('a reading that was not stored leaves its products due', async () => {
  aliexpress(() => true);
  const s = store((_region, products) => products.some((p) => p.id === id(1001)));
  const run = await sweepWatched(due(1001, 1040), GOING, () => true, s);
  assert.deepEqual([run.read, run.unstored, run.left], [20, 20, 20]);
  assert.ok(!s.tried.has(`eu/${id(1001)}`));
});

test('the copy refresh leaves out products already asked about today', async () => {
  const seen: string[] = [];
  await watchedWithoutCopy(5, async (s: TemplateStringsArray) => { seen.push(s.join('?')); return []; });
  assert.match(seen.at(-1)!, /tried_on IS DISTINCT FROM CURRENT_DATE/);
});

test('a product the first method lacks stays due when the second method was refused', async () => {
  let calls = 0;
  aliexpress(() => false, () => true, () => calls++ > 0);
  const s = store();
  const run = await asSweep('watched-snapshot', (sweep) => sweepWatched(due(1101, 1104), sweep, () => true, s), async () => {});
  assert.deepEqual([run.missing, run.unanswered, run.left], [0, 4, 4]);
  assert.equal(s.tried.size, 0);
});
