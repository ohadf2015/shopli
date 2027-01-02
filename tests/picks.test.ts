import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregateSnapshots, buildPriceOptions, dedupePicks, diversifyPicks, looksDropped, pickReason, scorePick, DROP_MIN_PCT, type Pick, type PickReason, type PickSnapshot } from '../lib/picks';

function snaps(rows: Array<[string, number, number | null]>): PickSnapshot[] {
  return rows.map(([seenOn, volume, price]) => ({ productId: 'p1', seenOn, volume, price }));
}

/** Ten days at 100, then 70 today. */
const fell = (perDay: number) => daily('2026-08-04', Array.from({ length: 11 }, (_, i) => 500 + i * perDay), 100).map((s, i) => (i === 10 ? { ...s, price: 70 } : s));

function daily(start: string, volumes: number[], price: number | null = 10): PickSnapshot[] {
  return snaps(volumes.map((v, i) => [new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10), v, price]));
}

test('one reading is not a trend', () => {
  assert.equal(aggregateSnapshots(snaps([['2026-08-14', 100, 10]])), null);
});

test('units per day is the median one-day change over the observed span', () => {
  const m = aggregateSnapshots(daily('2026-08-08', [1000, 1010, 1020, 1030, 1040, 1050, 1060, 1070]))!;
  assert.equal(m.spanDays, 7);
  assert.equal(m.perDay, 10);
});

test('a reading from the other order-count API does not read as thousands sold', () => {
  const m = aggregateSnapshots(daily('2026-08-08', [5841, 5861, 5897, 5927, 5979, 6082, 6014, 6022, 48418, 48399]))!;
  assert.ok(m.perDay < 40, String(m.perDay));
  assert.notEqual(pickReason(m), 'surging');
});

test('three readings or fewer are not a rate', () => {
  assert.equal(aggregateSnapshots(daily('2026-08-08', [1000, 1100, 1200])), null);
});

test('a counter reset is a broken reading, not a decline', () => {
  assert.equal(aggregateSnapshots(snaps([['2026-08-08', 5000, 10], ['2026-08-15', 12, 10]])), null);
});

test('surge compares the latest day against the products own rate', () => {
  // 80 a day for the last three days against a usual 10
  const m = aggregateSnapshots(daily('2026-08-07', [1000, 1010, 1020, 1030, 1040, 1050, 1060, 1140, 1220, 1300]))!;
  assert.equal(m.perDay, 10);
  assert.equal(m.recentPerDay, 80);
  assert.ok(m.surge > 2);
  assert.equal(pickReason(m), 'surging');
});

test('the freshness date is the latest reading behind the numbers', () => {
  const m = aggregateSnapshots(daily('2026-08-12', [100, 110, 120, 150]))!;
  assert.equal(m.asOf, '2026-08-15');
});

test('a slow product selling one extra unit is not surging', () => {
  const m = aggregateSnapshots(daily('2026-08-08', [100, 100, 100, 100, 100, 101, 102, 103]))!;
  // The ratio is infinite-ish but the volume is noise. Needs real units too.
  assert.notEqual(pickReason(m), 'surging');
});

test('a discount is measured against the products OWN median price and carries priceDropProof wasPrice', () => {
  // AliExpress list prices are seller-controlled, so their "discount" means
  // nothing. Ours is the only honest one.
  const m = aggregateSnapshots(fell(30))!;
  assert.equal(m.priceMedian, 100);
  assert.equal(m.wasPrice, 100);
  assert.equal(m.dropPct, 30);
  assert.equal(pickReason(m), 'price_drop');

  // When the recent cluster differs by a cent from the 14-day median (e.g. €2.81 vs €2.80),
  // wasPrice matches priceDropProof so homepage cards and product pages agree.
  const mixedPrices = [2.6, 2.7, 2.75, 2.8, 2.81, 2.81, 2.81, 2.81, 2.81, 2.81, 1.62];
  const rows = daily('2026-12-17', Array.from({ length: 11 }, (_, i) => 500 + i * 30), 2.81).map((s, i) => ({
    ...s,
    price: mixedPrices[i],
  }));
  const m2 = aggregateSnapshots(rows)!;
  assert.equal(m2.wasPrice, 2.81);
  assert.equal(m2.dropPct, 42);
});

test('a price rise is not a drop', () => {
  const m = aggregateSnapshots(snaps([
    ['2026-08-11', 500, 100],
    ['2026-08-12', 560, 100],
    ['2026-08-13', 620, 100],
    ['2026-08-14', 680, 130],
  ]))!;
  assert.ok(m.dropPct < 0);
  assert.equal(pickReason(m), 'bestseller');
});

test('a product that sold nothing is not a pick at all', () => {
  const m = aggregateSnapshots(daily('2026-08-11', [500, 500, 500, 500]))!;
  assert.equal(pickReason(m), null);
});

test('missing prices do not fake a discount', () => {
  const m = aggregateSnapshots(daily('2026-08-11', [500, 520, 540, 560], null))!;
  assert.equal(m.dropPct, 0);
  assert.equal(m.priceMedian, null);
});

test('scoring is deterministic and rewards momentum over popularity', () => {
  const surging = aggregateSnapshots(daily('2026-08-07', [1000, 1010, 1020, 1030, 1040, 1150, 1260, 1370]))!;
  const steady = aggregateSnapshots(daily('2026-08-07', [90000, 90010, 90020, 90030, 90040, 90050, 90060, 90070]))!;
  const a = scorePick(surging, 95, 1370);
  assert.equal(a, scorePick(surging, 95, 1370)); // same in, same out
  assert.ok(a > scorePick(steady, 95, 90070));
});

function pick(id: string, reason: PickReason, score: number): Pick {
  return {
    productId: id, reason, score, perDay: 1, recentPerDay: 1, surge: 1, spanDays: 7,
    priceNow: 10, priceMedian: 10, dropPct: 0, asOf: '2026-08-15', title: id, price: 10, currency: 'ILS',
    imageUrl: 'x', rating: 95, volume: 1000, category: id,
  };
}

test('a list mixes reasons instead of showing five surging in a row', () => {
  const out = diversifyPicks([
    pick('s1', 'surging', 90), pick('s2', 'surging', 88), pick('s3', 'surging', 80),
    pick('d1', 'price_drop', 70), pick('d2', 'price_drop', 60),
    pick('b1', 'bestseller', 50),
  ], 5);
  assert.deepEqual(out.map((p) => p.productId), ['s1', 'd1', 'b1', 's2', 'd2']);
});

test('an empty reason costs nothing', () => {
  const out = diversifyPicks([pick('s1', 'surging', 90), pick('s2', 'surging', 80)], 5);
  assert.deepEqual(out.map((p) => p.productId), ['s1', 's2']);
});

test('the game answer is not recoverable by sorting', () => {
  // v1 always used {0.42x, 1x, 2.1x}: sort the three, take the middle, 2/2
  // every round without looking at the product.
  const ids = ['1005010285372955', '3256806852323474', '1005008248087608', '1005006782788933', '3256809395889247'];
  const medians = ids.map((id) => {
    const opts = buildPriceOptions(19.9, id);
    const sorted = [...opts].sort((a, b) => a - b);
    return sorted[1] === 19.9;
  });
  assert.ok(medians.includes(false), 'the real price is the median for every product id');
  for (const id of ids) {
    const opts = buildPriceOptions(19.9, id);
    assert.equal(new Set(opts).size, 3, 'duplicate option gives the answer away');
    assert.ok(opts.includes(19.9));
    assert.equal(buildPriceOptions(19.9, id).join(), opts.join()); // deterministic
  }
});

test('cheap products still get three distinct options', () => {
  for (const id of ['1', '22', '333', '4444']) {
    const opts = buildPriceOptions(0.6, id);
    assert.equal(new Set(opts).size, 3);
  }
});

test('the same product from five sellers appears once', () => {
  // Live US picks were three Tuya smart sockets and two mini fans out of twelve.
  const out = dedupePicks([
    { title: 'TNCE Tuya EU Plug WiFi Zigbee Smart Socket Power Monitor', category: 'Smart Home' },
    { title: 'Tuya Smart Socket EU 16A Wifi Smart Plug Power Monitor', category: 'Smart Home' },
    { title: 'Stainless Steel Vegetable Peeler Kitchen', category: 'Kitchen' },
  ]);
  assert.equal(out.length, 2);
  assert.match(out[1].title, /Peeler/);
});

test('one category cannot eat the list', () => {
  const out = dedupePicks([
    { title: 'Wifi Smart Socket Power Monitor', category: 'Smart Home' },
    { title: 'Motion Sensor Night Light Hallway', category: 'Smart Home' },
    { title: 'Video Doorbell Camera Wireless Chime', category: 'Smart Home' },
    { title: 'Dog Grooming Comb Brush', category: 'Pet' },
  ]);
  // One per category: the best Smart Home mover, not the three best.
  assert.deepEqual(out.map((p) => p.category), ['Smart Home', 'Pet']);
});

test('a discount on a product nobody buys is not a deal', () => {
  const dead = aggregateSnapshots(fell(0))!;
  assert.equal(dead.dropPct, 30);
  assert.equal(pickReason(dead), null); // was 'price_drop'

  const alive = aggregateSnapshots(fell(20))!;
  assert.equal(pickReason(alive), 'price_drop');
});

test('a low price our record does not back is no drop, and its usual price is unknown', () => {
  // A back support listed as 44% off on 27 December, on three recorded prices.
  const thin = aggregateSnapshots(snaps([['2026-12-13', 2430, 35.59], ['2026-12-20', 2460, 36.99], ['2026-12-26', 2488, null], ['2026-12-27', 2491, 20.09]]))!;
  assert.deepEqual([thin.dropPct, thin.priceMedian], [0, null]);
  assert.notEqual(pickReason(thin), 'price_drop');

  // Two weeks look like a drop; the longer record the product page reads shows it cost this little before.
  const record = fell(20).map((s) => ({ day: s.seenOn, price: s.price!, volume: s.volume }));
  const before = { day: '2026-07-10', price: 70, volume: null };
  assert.ok(looksDropped(fell(20)));
  assert.equal(pickReason(aggregateSnapshots(fell(20), record)!), 'price_drop');
  assert.notEqual(pickReason(aggregateSnapshots(fell(20), [before, ...record])!), 'price_drop');
});

test('a single-digit wobble is not a price drop', () => {
  // MoversRail badges DROP_MIN_PCT and up, matching ProductCard's showDiscount
  // bar — a 1-9% move off the median gets no price_drop copy anywhere.
  assert.equal(DROP_MIN_PCT, 10);
  const wobble = aggregateSnapshots(snaps([
    ['2026-08-11', 500, 100], ['2026-08-12', 520, 100], ['2026-08-13', 540, 100], ['2026-08-14', 560, 92],
  ]))!;
  assert.equal(wobble.dropPct, 8);
  assert.ok(wobble.dropPct < DROP_MIN_PCT);
  assert.notEqual(pickReason(wobble), 'price_drop');
});

test('a best seller has to actually sell', () => {
  const trickle = aggregateSnapshots(daily('2026-08-08', [500, 501, 502, 503, 504, 505]))!;
  assert.equal(pickReason(trickle), null);
  const real = aggregateSnapshots(daily('2026-08-08', [500, 600, 700, 800, 900, 1000, 1100, 1200]))!;
  assert.equal(pickReason(real), 'bestseller');
});

test('a reserved seed cannot be starved by the category cap', () => {
  // Momentum outscores a discount by construction, so without a reserved slot
  // the surging item in a category evicts that category's price drop. Measured
  // on live US data: one price-drop candidate, zero survivors.
  const items = [
    { title: 'Wifi Smart Socket Power Monitor', category: 'Smart Home', reason: 'surging' },
    { title: 'Motion Sensor Night Light Hallway', category: 'Smart Home', reason: 'price_drop' },
  ];
  assert.equal(dedupePicks(items).length, 1);
  assert.equal(dedupePicks(items, { seed: [items[1]] }).length, 1);
  assert.equal(dedupePicks(items, { seed: [items[1]] })[0].reason, 'price_drop');
});
