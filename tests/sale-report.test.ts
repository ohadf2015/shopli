import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildSaleReport,
  emptyReport,
  saleReportPromoVisible,
  MIN_JUDGED,
  REAL_DROP_MIN_PCT,
  SALE_REPORT,
  type SaleItem,
} from '../lib/sale-report';
import { fmtSaleDay, saleReportCopy, saleReportDays, saleReportJsonLd, SALE_REPORT_SLUG } from '../lib/sale-report-copy';
import { addDays, type ProductMeta, type Reading } from '../lib/weekly';
import { pageType } from '../lib/analytics';

const R = SALE_REPORT;

/** Before-sale readings from baselineFrom to baselineTo: `earlier` until the run-up starts, `runUp` after. */
function baseline(earlier: number, runUp: number, vol0 = 1000, perDay = 10): Reading[] {
  const out: Reading[] = [];
  for (let d = R.baselineFrom, i = 0; d <= R.baselineTo; d = addDays(d, 1), i++) {
    out.push({ day: d, volume: vol0 + i * perDay, price: d < R.runUpFrom ? earlier : runUp });
  }
  return out;
}

/** Sale-day readings from saleFrom through `lastDay`, all at `price`. */
function sale(price: number, lastDay: string, vol0 = 1300, perDay = 10): Reading[] {
  const out: Reading[] = [];
  for (let d = R.saleFrom, i = 0; d <= lastDay; d = addDays(d, 1), i++) out.push({ day: d, volume: vol0 + i * perDay, price });
  return out;
}

function meta(title: string, extra: Partial<ProductMeta> = {}): ProductMeta {
  return { title, currency: 'USD', imageUrl: 'https://img/x.jpg', rating: 97, category: 'Cables', ...extra };
}

/** `n` copies of one scenario with titles that do not overlap, so de-duplication keeps them all. */
const WORDS = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliet', 'kilo', 'lima', 'mike', 'november', 'oscar', 'papa', 'quebec', 'romeo', 'sierra', 'tango', 'uniform', 'victor', 'whiskey', 'xray', 'yankee', 'zulu'];
function fleet(n: number, prefix: string, readings: () => Reading[], startAt = 0) {
  const series = new Map<string, Reading[]>();
  const metas = new Map<string, ProductMeta>();
  for (let i = 0; i < n; i++) {
    const id = `${prefix}${String(i).padStart(3, '0')}`;
    series.set(id, readings().map((r) => ({ ...r, volume: r.volume + i * 7 })));
    metas.set(id, meta(`${WORDS[(i + startAt) % WORDS.length]} ${WORDS[(i * 3 + startAt + 5) % WORDS.length]} ${id} gadget`));
  }
  return { series, metas };
}

function merge(...fleets: ReturnType<typeof fleet>[]) {
  const series = new Map<string, Reading[]>();
  const metas = new Map<string, ProductMeta>();
  for (const f of fleets) {
    f.series.forEach((v, k) => series.set(k, v));
    f.metas.forEach((v, k) => metas.set(k, v));
  }
  return { series, metas };
}

const MID_SALE = '2026-12-12';

test('before enough products have a sale-day price, the report has no figures', () => {
  const f = fleet(MIN_JUDGED - 1, 'a', () => [...baseline(100, 100), ...sale(70, MID_SALE)]);
  const rep = buildSaleReport('us', f.series, f.metas, MID_SALE);
  assert.equal(rep.status, 'waiting');
  assert.equal(rep.stats.medianVsUsualPct, null);
  assert.deepEqual(rep.picks, []);
  assert.deepEqual(rep.inflated, []);
  assert.equal(rep.stats.baselined, MIN_JUDGED - 1);
});

test('products without a sale-day price count as baselined but not judged', () => {
  const f = fleet(5, 'b', () => baseline(100, 100));
  const rep = buildSaleReport('us', f.series, f.metas, '2026-12-05');
  assert.equal(rep.status, 'waiting');
  assert.equal(rep.stats.baselined, 5);
  assert.equal(rep.stats.judged, 0);
  assert.equal(rep.asOf, null);
});

test('products with too few before-sale days are not judged', () => {
  const thin = new Map<string, Reading[]>([['t1', [...baseline(100, 100).slice(-3), ...sale(50, MID_SALE)]]]);
  const rep = buildSaleReport('us', thin, new Map([['t1', meta('thin gadget')]]), MID_SALE);
  assert.equal(rep.stats.baselined, 0);
  assert.equal(rep.stats.judged, 0);
});

test('real drops, inflated discounts, dearer and flat prices are told apart', () => {
  const real = fleet(12, 'r', () => [...baseline(100, 100), ...sale(70, MID_SALE)], 0);
  // Raised 40% in the run-up, then cut back to 105: a cut from the run-up price, not a drop from the usual one.
  const infl = fleet(10, 'i', () => [...baseline(100, 140), ...sale(105, MID_SALE)], 7);
  const dear = fleet(4, 'd', () => [...baseline(100, 100), ...sale(130, MID_SALE)], 11);
  const flat = fleet(6, 'f', () => [...baseline(100, 100), ...sale(98, MID_SALE)], 17);
  const all = merge(real, infl, dear, flat);
  const rep = buildSaleReport('us', all.series, all.metas, MID_SALE);
  assert.equal(rep.status, 'live');
  assert.equal(rep.stats.judged, 32);
  assert.equal(rep.stats.real, 12);
  assert.equal(rep.stats.inflated, 10);
  assert.equal(rep.stats.dearer, 4);
  assert.equal(rep.stats.flat, 6);
  assert.equal(rep.stats.raised, 10);
  assert.equal(rep.asOf, MID_SALE);
  assert.ok(rep.picks.length > 0 && rep.picks.every((p) => p.verdict === 'real' && p.vsUsualPct <= -REAL_DROP_MIN_PCT));
  assert.ok(rep.inflated.length > 0 && rep.inflated.every((p) => p.verdict === 'inflated'));
  const first = rep.inflated[0];
  assert.equal(first.risePct, 40);
  assert.equal(first.usual, 100 + 0); // earlier days dominate the median
});

test('a raised price that ends 10% or more under the usual price is a real drop, not an inflated one', () => {
  const f = fleet(MIN_JUDGED, 'x', () => [...baseline(100, 140), ...sale(80, MID_SALE)]);
  const rep = buildSaleReport('us', f.series, f.metas, MID_SALE);
  assert.equal(rep.stats.real, MIN_JUDGED);
  assert.equal(rep.stats.inflated, 0);
});

test('the report is final once the last sale day is recorded or has passed', () => {
  const f = fleet(MIN_JUDGED, 'z', () => [...baseline(100, 100), ...sale(70, R.saleTo)]);
  assert.equal(buildSaleReport('us', f.series, f.metas, R.saleTo).status, 'final');
  const g = fleet(MIN_JUDGED, 'z', () => [...baseline(100, 100), ...sale(70, '2026-12-13')]);
  assert.equal(buildSaleReport('us', g.series, g.metas, addDays(R.saleTo, 2)).status, 'final');
  assert.equal(buildSaleReport('us', g.series, g.metas, '2026-12-13').status, 'live');
});

test('readings after the sale window are ignored and the days in between are not sale days', () => {
  const late = [...baseline(100, 100), { day: '2026-12-07', volume: 1, price: 10 }, ...sale(100, R.saleTo), { day: '2026-12-20', volume: 9, price: 10 }];
  const f = fleet(MIN_JUDGED, 'w', () => late);
  const rep = buildSaleReport('us', f.series, f.metas, '2026-12-21');
  assert.equal(rep.stats.real, 0, 'neither the Dec 7 nor the Dec 20 price counts as a sale price');
  assert.equal(rep.asOf, R.saleTo);
});

test('picks are limited to drops still priced in the latest record, with a rating and orders', () => {
  const ok = fleet(MIN_JUDGED, 'p', () => [...baseline(100, 100), ...sale(70, MID_SALE)]);
  const stale = new Map(ok.series);
  stale.set('stale001', [...baseline(100, 100), ...sale(60, '2026-12-09')]);
  const metas = new Map(ok.metas);
  metas.set('stale001', meta('stale unique thing'));
  stale.set('lowrated', [...baseline(100, 100), ...sale(60, MID_SALE)]);
  metas.set('lowrated', meta('lowrated unique widget', { rating: 70 }));
  stale.set('still', [...baseline(100, 100, 1000, 0), ...sale(60, MID_SALE, 1000, 0)]);
  metas.set('still', meta('still unique doohickey'));
  const rep = buildSaleReport('us', stale, metas, MID_SALE);
  const ids = rep.picks.map((p: SaleItem) => p.id);
  assert.ok(!ids.includes('stale001'), 'priced three days before the latest record');
  assert.ok(!ids.includes('lowrated'), 'under the rating floor');
  assert.ok(!ids.includes('still'), 'nobody is ordering it');
  assert.ok(rep.picks.length > 0);
});

test('the report is deterministic', () => {
  const f = fleet(MIN_JUDGED, 'q', () => [...baseline(100, 120), ...sale(90, MID_SALE)]);
  assert.deepEqual(buildSaleReport('us', f.series, f.metas, MID_SALE), buildSaleReport('us', f.series, f.metas, MID_SALE));
});

test('home and blog link to the report until the end of the promo window', () => {
  assert.equal(saleReportPromoVisible('2026-12-08', 'us'), true);
  assert.equal(saleReportPromoVisible(R.promoUntil, 'us'), true);
  assert.equal(saleReportPromoVisible(addDays(R.promoUntil, 1), 'us'), false);
  assert.equal(saleReportPromoVisible('2026-12-08', 'il'), false);
});

test('every language has copy, and each sentence carries the report numbers it is given', () => {
  const f = fleet(MIN_JUDGED, 'c', () => [...baseline(100, 100), ...sale(70, MID_SALE)]);
  const rep = buildSaleReport('us', f.series, f.metas, MID_SALE);
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it', 'ru']) {
    const c = saleReportCopy(lang);
    const locale = lang === 'he' ? 'he-IL' : lang;
    const days = saleReportDays(locale);
    const text = [c.title, c.description(rep), c.h1, c.lead, ...c.summary(rep), ...c.method(days), c.waitingBody(12, days), c.statusLive('12', days)].join(' ');
    assert.ok(text.includes(String(rep.stats.judged)), `${lang}: judged count`);
    assert.ok(c.waitingBody(12, days).includes('12'), `${lang}: baselined count`);
    assert.ok(c.title.length > 20 && c.description(emptyReport('us')).length > 40, lang);
    assert.doesNotMatch(text, /undefined|NaN|\[object/, lang);
    if (lang === 'he') assert.doesNotMatch(c.title, /[A-Za-z]{4,}/, 'Hebrew title has no English words');
  }
  assert.equal(fmtSaleDay('2026-12-12', 'en-US'), 'December 12');
});

test('structured data: Article always, Dataset only once there are figures, no ratings or offers', () => {
  const f = fleet(MIN_JUDGED, 'j', () => [...baseline(100, 100), ...sale(70, MID_SALE)]);
  const rep = buildSaleReport('us', f.series, f.metas, MID_SALE);
  const c = saleReportCopy('en');
  const live = saleReportJsonLd({ report: rep, copy: c, url: 'https://x/us/r', description: 'd', title: 't' });
  assert.deepEqual(live.map((j) => j['@type']), ['Article', 'Dataset']);
  const waiting = saleReportJsonLd({ report: emptyReport('us'), copy: c, url: 'https://x/us/r', description: 'd', title: 't' });
  assert.deepEqual(waiting.map((j) => j['@type']), ['Article']);
  const blob = JSON.stringify(live);
  assert.doesNotMatch(blob, /aggregateRating|ratingValue|Offer|reviewCount/);
  const ds = live[1] as any;
  assert.equal(ds.variableMeasured[1].value, rep.stats.real);
});

test('the report page is a deals page for analytics', () => {
  assert.equal(pageType(`/us/${SALE_REPORT_SLUG}`), 'deals');
});

test('no title, heading or label accuses anyone of faking a discount, in any language', () => {
  const accuse = /fake|made.up|scam|mislead|inflated|raised first|מנופח|מזויפ|מומצא|פיקטיבי|fauss|truqu|gonfl|scheinrabatt|falsch|gefälscht|fals[oa]|inflad|finti|falsi|gonfiat|мним|фальшив|ложн|обман|завышен/i;
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it', 'ru']) {
    const c: any = saleReportCopy(lang);
    const said = (v: any): string[] => typeof v === 'string' ? [v] : typeof v === 'function' ? [String(v).replace(/\$\{[^}]*\}/g, '#')] : Array.isArray(v) ? v.flatMap(said) : v && typeof v === 'object' ? Object.values(v).flatMap(said) : [];
    const all = said(c);
    assert.ok(all.length > 25, `${lang} read ${all.length} strings`);
    for (const line of all) assert.doesNotMatch(line, accuse, `${lang}: ${line}`);
    assert.match(c.title, /12\.12/);
  }
});

test('the article and the dataset are both named by the report title', () => {
  const src = readFileSync('lib/sale-report-copy.ts', 'utf8');
  assert.doesNotMatch(src, /datasetName/);
  assert.match(src, /'@type': 'Dataset',\s*name: title,/);
});
