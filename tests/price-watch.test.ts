import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DROP_RATIO,
  FETCH_CHUNK,
  REALERT_COOLDOWN_MS,
  buildDigestEmail,
  chunkIds,
  dropPercent,
  escapeHtml,
  isPriceDrop,
  pdpUrl,
  priceDropEvents,
  runPriceDropAlerts,
  seedBaselines,
  safeRegion,
  shouldAlert,
  createNeonWatchStore,
  WatchRow,
  WatchStore,
  Subscriber,
} from '../lib/price-watch';
import { alertBelow } from '../lib/price-drop-rule';

// --- pure drop-detection logic ---------------------------------------------

test('isPriceDrop: strictly more than 10% below baseline qualifies', () => {
  assert.equal(isPriceDrop(100, 89.99), true);
  assert.equal(isPriceDrop(100, 50), true);
});

test('isPriceDrop: exactly 10% below baseline does NOT qualify', () => {
  assert.equal(isPriceDrop(100, 90), false, 'boundary: last == baseline * DROP_RATIO is not a drop');
  assert.equal(DROP_RATIO, 0.9);
});

test('isPriceDrop: rises, flat prices and non-positive prices never qualify', () => {
  assert.equal(isPriceDrop(100, 100), false);
  assert.equal(isPriceDrop(100, 120), false);
  assert.equal(isPriceDrop(0, 0), false);
  assert.equal(isPriceDrop(100, 0), false, 'failed fetch (0) must not alert');
  assert.equal(isPriceDrop(0, 50), false, 'no baseline, no drop');
});

test('shouldAlert: never-alerted rows alert immediately', () => {
  assert.equal(shouldAlert({ alerted_at: null }, new Date()), true);
});

test('shouldAlert: 7-day cooldown suppresses recent alerts', () => {
  const now = new Date('2026-09-13T12:00:00Z');
  const recent = new Date(now.getTime() - REALERT_COOLDOWN_MS + 60_000);
  const old = new Date(now.getTime() - REALERT_COOLDOWN_MS - 60_000);
  assert.equal(shouldAlert({ alerted_at: recent }, now), false);
  assert.equal(shouldAlert({ alerted_at: old }, now), true);
  assert.equal(shouldAlert({ alerted_at: recent.toISOString() }, now), false, 'string timestamps work too');
});

test('chunkIds splits at the AliExpress 4-id fetch cap', () => {
  assert.equal(FETCH_CHUNK, 4);
  const ids = Array.from({ length: 9 }, (_, i) => String(1000000 + i));
  const chunks = chunkIds(ids);
  assert.deepEqual(chunks.map((c) => c.length), [4, 4, 1]);
  assert.deepEqual(chunks.flat(), ids);
  assert.deepEqual(chunkIds([]), []);
});

test('safeRegion accepts two-letter slugs and falls back to eu', () => {
  assert.equal(safeRegion('IL'), 'il');
  assert.equal(safeRegion(' de '), 'de');
  assert.equal(safeRegion('../../etc'), 'eu');
  assert.equal(safeRegion(''), 'eu');
  assert.equal(safeRegion(undefined), 'eu');
});

test('pdpUrl links back to the regional PDP', () => {
  assert.equal(pdpUrl('il', '1005007001'), 'https://www.tryshopli.com/il/product/1005007001');
  assert.equal(pdpUrl('bogus-region', '1005007001'), 'https://www.tryshopli.com/eu/product/1005007001');
});

test('escapeHtml neutralizes markup in product titles', () => {
  assert.equal(escapeHtml('<b>"x" & \'y\''), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;');
});

test('dropPercent rounds the real discount', () => {
  assert.equal(dropPercent(100, 85), 15);
  assert.equal(dropPercent(0, 85), 0);
});

test('buildDigestEmail: one email carries every dropped item with PDP links', () => {
  const items = [
    { productId: '111', title: 'A <script>', baselinePrice: 100, lastPrice: 80, currency: 'USD', url: pdpUrl('il', '111') },
    { productId: '222', title: 'B', baselinePrice: 50, lastPrice: 40, currency: 'ILS', url: pdpUrl('il', '222') },
  ];
  const digest = buildDigestEmail('us', items);
  assert.equal(digest.subject, '2 saved items are cheaper');
  assert.match(buildDigestEmail('il', items).subject, /^2 מוצרים ששמרתם ירדו במחיר$/);
  assert.match(buildDigestEmail('de', items.slice(0, 1)).text, /Von uns erfasst: USD 100\.00\. Jetzt USD 80\.00, 20 % weniger\./);
  for (const it of items) {
    assert.ok(digest.html.includes(it.url), `html missing ${it.url}`);
    assert.ok(digest.text.includes(it.url), `text missing ${it.url}`);
  }
  assert.ok(!digest.html.includes('<script>'), 'title markup must be escaped');
  assert.ok(digest.html.includes('A &lt;script&gt;'), 'the title shows as text');
  assert.match(digest.html, /\$100\.00/, "a price in the region's currency uses its symbol");
  assert.match(digest.html, /ILS 40\.00/, "a price in another currency keeps its code");
});

// --- orchestration against an in-memory store -------------------------------

class MemStore implements WatchStore {
  subscribers: Subscriber[];
  rows = new Map<string, WatchRow>();
  constructor(subscribers: Subscriber[]) {
    this.subscribers = subscribers;
  }
  private key(email: string, region: string, id: string) {
    return `${email}|${region}|${id}`;
  }
  async loadSubscribers(limit: number) {
    return this.subscribers.slice(0, limit);
  }
  async loadWatch(email: string, region: string) {
    const map = new Map<string, WatchRow>();
    for (const [k, v] of this.rows) {
      if (k.startsWith(`${email}|${region}|`)) map.set(v.product_id, { ...v });
    }
    return map;
  }
  async upsertWatch(row: WatchRow) {
    this.rows.set(this.key(row.email, row.region, row.product_id), { ...row });
  }
  get(email: string, region: string, id: string) {
    return this.rows.get(this.key(email, region, id));
  }
}

type PriceBook = Record<string, { title: string; price: number; currency: string }>;

function freshPrices(): PriceBook {
  return {
    '1000001': { title: 'Widget A', price: 100, currency: 'USD' },
    '1000002': { title: 'Widget B', price: 200, currency: 'USD' },
  };
}

function makeDeps(prices: PriceBook, overrides: Partial<Parameters<typeof runPriceDropAlerts>[1]> = {}) {
  const sent: Array<{ to: string; subject: string; html: string; text: string }> = [];
  const deps = {
    fetchPrices: async (ids: string[]) =>
      ids
        .filter((id) => prices[id])
        .map((id) => ({ id, title: prices[id].title, price: prices[id].price, currency: prices[id].currency })),
    sendEmail: async (to: Subscriber, subject: string, html: string, text: string) => {
      sent.push({ to: to.email, subject, html, text });
      return { ok: true as const, id: null };
    },
    ...overrides,
  };
  return { deps, sent };
}

test('first sight snapshots a baseline and never alerts', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'il', wishlistIds: ['1000001'] }]);
  const { deps, sent } = makeDeps(prices);
  const r = await runPriceDropAlerts(store, deps);
  assert.equal(r.baselinesSnapshotted, 1);
  assert.equal(r.drops, 0);
  assert.equal(sent.length, 0);
  const row = store.get('a@x.com', 'il', '1000001');
  assert.ok(row, 'watch row must exist after first sight');
  assert.equal(row!.baseline_price, 100);
  assert.equal(row!.alerted_at, null);
});

test('a >=10% drop on a later run sends ONE digest with all dropped items', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'il', wishlistIds: ['1000001', '1000002'] }]);
  const { deps, sent } = makeDeps(prices);
  await runPriceDropAlerts(store, deps); // baselines
  prices['1000001'].price = 85; // -15%
  prices['1000002'].price = 170; // -15%
  const r = await runPriceDropAlerts(store, deps);
  assert.equal(r.drops, 2);
  assert.equal(r.emailsSent, 1, 'one digest per email address, never one per item');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'a@x.com');
  assert.ok(sent[0].html.includes('/il/product/1000001'));
  assert.ok(sent[0].html.includes('/il/product/1000002'));
  const row = store.get('a@x.com', 'il', '1000001');
  assert.ok(row!.alerted_at, 'alerted_at marked after send');
  assert.equal(row!.baseline_price, 85, 'baseline re-anchors at the alert price');
});

test('alerted items stay quiet while the price holds (no weekly spam)', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'eu', wishlistIds: ['1000001'] }]);
  const { deps, sent } = makeDeps(prices);
  await runPriceDropAlerts(store, deps);
  prices['1000001'].price = 80;
  await runPriceDropAlerts(store, deps); // alerts once, baseline re-anchors to 80
  const r = await runPriceDropAlerts(store, deps); // same price, same day
  assert.equal(r.drops, 0);
  assert.equal(sent.length, 1, 'no second email while the price holds');
});

test('a FURTHER >=10% drop after the cooldown alerts again', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'eu', wishlistIds: ['1000001'] }]);
  const t0 = new Date('2026-09-01T00:00:00Z');
  const { deps, sent } = makeDeps(prices, { now: t0 });
  await runPriceDropAlerts(store, deps);
  prices['1000001'].price = 80;
  await runPriceDropAlerts(store, deps); // alert #1 at t0
  prices['1000001'].price = 70; // further -12.5% vs re-anchored 80
  const t8 = new Date(t0.getTime() + REALERT_COOLDOWN_MS + 86_400_000);
  const r = await runPriceDropAlerts(store, { ...deps, now: t8 });
  assert.equal(r.emailsSent, 1);
  assert.equal(sent.length, 2, 'second alert fires after cooldown on a further drop');
});

test('a further drop INSIDE the cooldown window is suppressed', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'eu', wishlistIds: ['1000001'] }]);
  const t0 = new Date('2026-09-01T00:00:00Z');
  const { deps, sent } = makeDeps(prices, { now: t0 });
  await runPriceDropAlerts(store, deps);
  prices['1000001'].price = 80;
  await runPriceDropAlerts(store, deps);
  prices['1000001'].price = 70;
  const t2 = new Date(t0.getTime() + 2 * 86_400_000);
  const r = await runPriceDropAlerts(store, { ...deps, now: t2 });
  assert.equal(r.drops, 0, 'drop detected but suppressed by the 7-day cooldown');
  assert.equal(sent.length, 1);
});

test('dry run counts without sending or touching alerted_at', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'eu', wishlistIds: ['1000001'] }]);
  const { deps, sent } = makeDeps(prices);
  await runPriceDropAlerts(store, deps);
  prices['1000001'].price = 50;
  const r = await runPriceDropAlerts(store, { ...deps, dryRun: true });
  assert.equal(r.dryRun, true);
  assert.equal(r.drops, 1);
  assert.equal(r.emailsWouldSend, 1);
  assert.equal(r.emailsSent, 0);
  assert.equal(sent.length, 0);
  assert.equal(store.get('a@x.com', 'eu', '1000001')!.alerted_at, null, 'dry run must not mark alerted_at');
});

test('a failed send does not mark alerted_at (retry next run)', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'eu', wishlistIds: ['1000001'] }]);
  const { deps } = makeDeps(prices);
  await runPriceDropAlerts(store, deps);
  prices['1000001'].price = 50;
  const r = await runPriceDropAlerts(store, {
    ...deps,
    sendEmail: async () => ({ ok: false as const, reason: 'send_failed' as const, status: 500, body: '' }),
  });
  assert.equal(r.sendFailures, 1);
  assert.equal(r.ok, false);
  assert.equal(r.emailsSent, 0);
  assert.equal(store.get('a@x.com', 'eu', '1000001')!.alerted_at, null);
});

test('malformed wishlist ids are ignored, unknown products skipped', async () => {
  const store = new MemStore([
    { id: 1, email: 'a@x.com', region: 'eu', wishlistIds: ['abc', '123', '9999999'] },
  ]);
  const { deps } = makeDeps(freshPrices());
  const r = await runPriceDropAlerts(store, deps);
  assert.equal(r.subscribers, 1);
  assert.equal(r.productsChecked, 0, '9999999 is not in the fake catalog; junk ids never reach fetch');
  assert.equal(r.baselinesSnapshotted, 0);
});

test('a product vanishing from the API leaves its watch row untouched', async () => {
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'eu', wishlistIds: ['1000001'] }]);
  const { deps } = makeDeps(freshPrices());
  await runPriceDropAlerts(store, deps);
  const before = { ...store.get('a@x.com', 'eu', '1000001')! };
  const r = await runPriceDropAlerts(store, { ...deps, fetchPrices: async () => [] });
  assert.equal(r.productsChecked, 0);
  assert.deepEqual(store.get('a@x.com', 'eu', '1000001'), before);
});

// --- baseline at sign-up and run reporting ------------------------------------

test('seedBaselines records today\'s price so the threshold the page quoted is the one checked', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'eu', wishlistIds: ['1000001'] }]);
  const n = await seedBaselines(store, 'a@x.com', 'eu', [{ id: '1000001', title: 'Widget A', price: 100, currency: 'EUR' }]);
  assert.equal(n, 1);
  const { deps, sent } = makeDeps(prices);
  prices['1000001'].price = alertBelow(100) - 0.01;
  const r = await runPriceDropAlerts(store, deps);
  assert.equal(r.baselinesSnapshotted, 0, 'the sign-up already set the baseline');
  assert.equal(r.emailsSent, 1, 'a price under the quoted threshold alerts on the very first run');
  assert.equal(sent.length, 1);
});

test('seedBaselines adds new items, re-anchors only with overwrite, and keeps alerted_at', async () => {
  const store = new MemStore([]);
  const alertedAt = new Date('2026-12-01T07:00:00Z');
  await store.upsertWatch({ email: 'a@x.com', region: 'eu', product_id: '1000001', baseline_price: 120, last_price: 108, last_checked_at: alertedAt, alerted_at: alertedAt });
  const today = [
    { id: '1000001', title: 'Widget A', price: 100, currency: 'EUR' },
    { id: '1000002', title: 'Widget B', price: 50, currency: 'EUR' },
    { id: 'bad', title: 'x', price: 10, currency: 'EUR' },
    { id: '1000003', title: 'Gone', price: 0, currency: 'EUR' },
  ];
  assert.equal(await seedBaselines(store, 'a@x.com', 'eu', today), 1, 'only the new valid item without overwrite');
  assert.equal(store.get('a@x.com', 'eu', '1000001')!.baseline_price, 120);
  assert.equal(store.get('a@x.com', 'eu', '1000002')!.baseline_price, 50);
  assert.equal(await seedBaselines(store, 'a@x.com', 'eu', today, { overwrite: true }), 2);
  const row = store.get('a@x.com', 'eu', '1000001')!;
  assert.equal(row.baseline_price, 100);
  assert.deepEqual(row.alerted_at, alertedAt, 'signing up again cannot skip the cooldown');
  assert.equal(store.get('a@x.com', 'eu', '1000003'), undefined);
});

test('priceDropEvents reports every run and each digest, without addresses', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'il', wishlistIds: ['1000001', '1000002'], distinctId: 'visitor-1' }]);
  const { deps } = makeDeps(prices);
  await runPriceDropAlerts(store, deps);
  prices['1000001'].price = 70;
  prices['1000002'].price = 170;
  const r = await runPriceDropAlerts(store, deps);
  assert.deepEqual(r.alerts, [{ distinctId: 'visitor-1', region: 'il', productIds: ['1000001', '1000002'], maxDropPct: 30 }]);
  const events = priceDropEvents(r, new Date('2026-12-22T07:00:00Z'));
  assert.deepEqual(events.map((e) => e.event), ['price_drop_run', 'price_alert_sent']);
  assert.equal(events[0].props.emails_sent, 1);
  assert.equal(events[1].distinctId, 'visitor-1');
  assert.equal(events[1].props.max_drop_pct, 30);
  assert.ok(!JSON.stringify(events).includes('@'), 'no email address leaves the database');
  assert.notEqual(events[0].insertId, events[1].insertId);

  const quiet = priceDropEvents(await runPriceDropAlerts(store, deps));
  assert.deepEqual(quiet.map((e) => e.event), ['price_drop_run'], 'a run with nothing to send still reports itself');
});

test('a chosen price alerts at that price and not before, once, then the standard rule applies', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'us', wishlistIds: ['1000001'] }]);
  await seedBaselines(store, 'a@x.com', 'us', [{ id: '1000001', title: 'Widget A', price: 100, currency: 'USD' }], { overwrite: true, target: 80 });
  const { deps, sent } = makeDeps(prices);
  const at = async (price: number, day: number) => {
    prices['1000001'].price = price;
    await runPriceDropAlerts(store, { ...deps, now: new Date(Date.UTC(2026, 11, day)) });
    return sent.length;
  };
  assert.equal(await at(85, 1), 0, '15% down, but the shopper asked for 80');
  assert.equal(await at(80, 2), 1, 'the exact price counts');
  assert.equal(store.get('a@x.com', 'us', '1000001')!.target_price, null);
  assert.equal(await at(79, 20), 1, 'no weekly repeat while it stays there');
  assert.equal(await at(70, 21), 2, 'a further real drop still alerts');
});

test('a chosen price can be a smaller drop than the standard rule', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'us', wishlistIds: ['1000001'] }]);
  await seedBaselines(store, 'a@x.com', 'us', [{ id: '1000001', title: 'Widget A', price: 100, currency: 'USD' }], { overwrite: true, target: 95 });
  const { deps, sent } = makeDeps(prices);
  prices['1000001'].price = 95;
  await runPriceDropAlerts(store, deps);
  assert.equal(sent.length, 1);
});

test('choosing a price again clears the cooldown; signing up without one drops the old price', async () => {
  const store = new MemStore([]);
  const item = [{ id: '1000001', title: 'Widget A', price: 100, currency: 'USD' }];
  await store.upsertWatch({ email: 'a@x.com', region: 'us', product_id: '1000001', baseline_price: 120, last_price: 120, last_checked_at: null, alerted_at: new Date(), target_price: 110 });
  await seedBaselines(store, 'a@x.com', 'us', item, { overwrite: true, target: 90 });
  assert.deepEqual([store.get('a@x.com', 'us', '1000001')!.target_price, store.get('a@x.com', 'us', '1000001')!.alerted_at], [90, null]);
  await seedBaselines(store, 'a@x.com', 'us', item, { overwrite: true });
  assert.equal(store.get('a@x.com', 'us', '1000001')!.target_price, null);
});

test('an item the live lookup misses is checked against our own recent record, or listed as unpriced', async () => {
  const prices = freshPrices();
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'es', wishlistIds: ['1000001', '1000002', '1000003'] }]);
  const { deps } = makeDeps(prices, {
    fetchPrices: async (ids: string[]) => ids.filter((id) => id === '1000001').map((id) => ({ id, title: 'A', price: 100, currency: 'EUR' })),
    storedPrice: async (id: string) => (id === '1000002' ? { id, title: 'B', price: 200, currency: 'EUR' } : null),
  });
  const r = await runPriceDropAlerts(store, deps);
  assert.equal(r.productsChecked, 2);
  assert.equal(r.pricedFromRecord, 1);
  assert.deepEqual(r.unpriced, ['es:1000003']);
  const run = priceDropEvents(r)[0];
  assert.equal(run.props.unpriced, 1);
  assert.deepEqual(run.props.unpriced_items, ['es:1000003']);
  assert.equal(run.props.priced_from_record, 1);
});

test('a subscriber whose items all go unpriced is still counted and listed', async () => {
  const store = new MemStore([{ id: 1, email: 'a@x.com', region: 'es', wishlistIds: ['1000009'] }]);
  const { deps } = makeDeps(freshPrices());
  const r = await runPriceDropAlerts(store, deps);
  assert.equal(r.subscribers, 1);
  assert.equal(r.productsChecked, 0);
  assert.deepEqual(r.unpriced, ['es:1000009']);
});

/** Who the store hands a run on each of `days` days, from a table that honours a LIMIT as Postgres does. */
async function dailyRuns(people: number, limit: number, days: number): Promise<string[][]> {
  const rows = Array.from({ length: people }, (_, i) => ({ id: i, email: `s${i}`, region: 'eu', wishlist_ids: ['1005000000001'] }));
  const sql: any = async (q: TemplateStringsArray, ...values: any[]) => (/LIMIT/.test(q.join('')) ? rows.slice(0, values[values.length - 1]) : rows);
  const store = createNeonWatchStore(sql);
  const realNow = Date.now;
  const runs: string[][] = [];
  try {
    for (let day = 0; day < days; day++) {
      Date.now = () => Date.UTC(2026, 11, 25 + day, 7);
      runs.push((await store.loadSubscribers(limit)).map((s) => s.email));
    }
  } finally {
    Date.now = realNow;
  }
  return runs;
}

test('a list longer than one run reaches every subscriber within days, and no run takes more than the limit', async () => {
  const runs = await dailyRuns(450, 200, 4);
  assert.deepEqual(runs.map((r) => r.length), [200, 200, 200, 200]);
  assert.equal(new Set(runs.flat()).size, 450);
});

test('runs cut short by the deadline still reach every subscriber', async () => {
  for (const people of [2, 150, 200, 201, 400, 600, 1000]) {
    const reached = Math.ceil(Math.min(people, 200) / 4);
    const runs = await dailyRuns(people, 200, Math.ceil((people / reached) * 3));
    assert.equal(new Set(runs.flatMap((r) => r.slice(0, reached))).size, people, `${people} subscribers, ${reached} a run`);
  }
  assert.deepEqual(await dailyRuns(0, 200, 1), [[]]);
});
