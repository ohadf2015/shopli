import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, buildWeeklyIssue, type ProductMeta, type Reading } from '../lib/weekly';
import {
  buildIlDealsPage,
  buyHref,
  ilDealsFaq,
  ilDealsMarkdown,
  ilDealsSummary,
  ilDealsTitle,
  landedLine,
  topRisers,
  weekRangeHe,
  RISER_MIN_RISE_PCT,
} from '../lib/il-weekly-deals';
import { estimateLandedCost } from '../lib/landed-cost';

const END = '2026-12-06';
const RATE = 3.3;

/** Daily readings for `days` days up to END; `perDay(i)` is the orders added on day i. */
function daily(days: number, perDay: (i: number) => number, price: (i: number) => number | null): Reading[] {
  const out: Reading[] = [];
  let vol = 5000;
  for (let i = 0; i < days; i++) {
    if (i > 0) vol += perDay(i);
    out.push({ day: addDays(END, -(days - 1 - i)), volume: vol, price: price(i) });
  }
  return out;
}

const id = (n: number) => `10050000000000${String(n).padStart(2, '0')}`;
function meta(title: string, extra: Partial<ProductMeta> = {}): ProductMeta {
  return { title, currency: 'ILS', imageUrl: 'https://img/x.jpg', rating: 96, category: 'בית', ...extra };
}

test('risers are products whose orders per day rose against the week before', () => {
  const series = new Map<string, Reading[]>([
    [id(1), daily(30, (i) => (i > 23 ? 40 : 10), () => 20)],
    [id(2), daily(30, () => 30, () => 20)],
    [id(3), daily(30, (i) => (i > 23 ? 2 : 1), () => 20)],
  ]);
  const m = new Map<string, ProductMeta>([
    [id(1), meta('מנורת לילה')],
    [id(2), meta('מעמד לטלפון')],
    [id(3), meta('מחזיק מפתחות')],
  ]);
  const risers = topRisers(series, m, END);
  assert.deepEqual(risers.map((r) => r.id), [id(1)], 'steady seller and tiny-volume jump are not risers');
  assert.ok(risers[0].risePct >= RISER_MIN_RISE_PCT);
  assert.equal(risers[0].perDay, 40);
  assert.equal(risers[0].prevPerDay, 10);
});

test('landed cost comes from the import-cost estimator, with an explicit rate', () => {
  const line = landedLine(50, 'ILS', RATE);
  const est = estimateLandedCost({ price: 50, currency: 'ILS' }, RATE)!;
  assert.equal(line!.totalIls, est.totalIls);
  assert.equal(line!.dutyFree, est.dutyFree);
});

test('buy links go through /api/go only for AliExpress item ids', () => {
  assert.equal(buyHref(id(1)), `/api/go?id=${id(1)}`);
  assert.equal(buyHref('demo-1'), null);
});

test('page, title and markdown share the week range and the summary', () => {
  const series = new Map<string, Reading[]>([
    [id(1), daily(30, (i) => (i > 23 ? 40 : 10), () => 20)],
    [id(2), daily(30, () => 20, (i) => (i === 29 ? 7 : 10))],
  ]);
  const m = new Map<string, ProductMeta>([
    [id(1), meta('מנורת לילה')],
    [id(2), meta('רצועות קשירה לכבלים')],
  ]);
  const issue = buildWeeklyIssue('il', END, series, m);
  const page = buildIlDealsPage(issue, series, m, RATE);
  assert.equal(page.drops.length, 1);
  assert.equal(page.drops[0].dropPct, 30);
  assert.deepEqual(page.risers.map((r) => r.id), [id(1)]);
  const range = weekRangeHe(page);
  assert.ok(range.includes(' עד '));
  assert.ok(ilDealsTitle(page).startsWith('מבצעים עלי אקספרס השבוע: '));
  assert.ok(ilDealsTitle(page).includes(range));
  const md = ilDealsMarkdown(page);
  assert.ok(md.includes(range));
  for (const s of ilDealsSummary(page)) assert.ok(md.includes(s));
  assert.ok(md.includes(`/api/go?id=${id(2)}`));
  assert.ok(!/aliexpress\.com\/item/.test(md), 'no bare AliExpress links');
  for (const f of ilDealsFaq()) assert.ok(md.includes(f.q));
});
