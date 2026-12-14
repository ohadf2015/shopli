import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipReading, deviceOnly, proposalProblems, salesReading, signalsOf, stageOf, withReading, type EarlyFind, type EarlyReading } from '../lib/early';
import { earlyCards } from '../lib/early-view';
import { earlyCopy } from '../lib/early-copy';

const text = (he: string, other: string) => ({ en: other, he, fr: other, de: other, es: other, it: other });
const WHAT = 'Sits under the pillow and plays sleep sounds only the person lying on it can hear.';
const good = {
  term: 'pillow speaker',
  names: text('רמקול לכרית', 'Pillow speaker'),
  what: text('מונח מתחת לכרית ומשמיע צלילי שינה שרק מי ששוכב עליה יכול לשמוע.', WHAT),
  sources: [{ url: 'https://a.com/x', site: 'a.com', date: null }, { url: 'https://b.com/x', site: 'b.com', date: null }],
};
const reading = (day: string, o: Partial<EarlyReading> = {}): EarlyReading => ({ day, clips: 4, clipViews: 10000, perDay: null, perDayUsual: null, search: null, ...o });

test('a proposal passes on real sources and clean words, and fails on each trick', () => {
  assert.deepEqual(proposalProblems(good), []);
  assert.match(proposalProblems({ ...good, sources: [good.sources[0], { ...good.sources[0], url: 'https://a.com/y' }] }).join(), /fewer than 2 sites/);
  assert.match(proposalProblems({ ...good, what: { ...good.what, en: `${WHAT} Over 90 percent agree.` } }).join(), /carries a number/);
  assert.match(proposalProblems({ ...good, what: { ...good.what, de: `${WHAT} Cheaper on Temu.` } }).join(), /names a shop/);
  assert.match(proposalProblems({ ...good, what: { ...good.what, he: WHAT } }).join(), /what\.he: wrong script/);
  assert.match(proposalProblems({ ...good, what: { ...good.what, en: `${WHAT} Shoppers want its lower fire risk.` } }).join(), /uses a claim/);
  assert.match(proposalProblems({ ...good, term: 'iphone pro' }).join(), /names a device/);
});

test('a phone model is a device, a case for it is a product', () => {
  assert.ok(deviceOnly('iphone pro') && deviceOnly('galaxy fold'));
  assert.ok(!deviceOnly('iphone case') && !deviceOnly('mini projector'));
});

test('only this week\'s clips that name the product count, once each', () => {
  const c = (title: string, uploaded: string, views: number, url = title) => ({ title, uploaded, views, url });
  const r = clipReading('pillow speaker', [c('Best pillow speakers', '2026-12-14', 500), c('Best pillow speakers', '2026-12-14', 500), c('Pillow fight', '2026-12-14', 9e6), c('Pillow speaker review', '2026-11-20', 9e6)], '2026-12-15');
  assert.equal(r.clips, 1);
  assert.equal(r.clipViews, 500);
});

test('the first day never claims a rise; a week later the same count can', () => {
  const day1 = [reading('2026-12-15', { clipViews: 900000 })];
  assert.equal(signalsOf(day1).clips, null);
  assert.equal(stageOf({ readings: day1, foundOn: '2026-12-15' }), 'new');
  const later = [reading('2026-12-15'), reading('2026-12-23', { clipViews: 20000, perDay: 12, perDayUsual: 6 })];
  assert.deepEqual(signalsOf(later), { clips: true, orders: true, search: null });
  assert.equal(stageOf({ readings: later, foundOn: '2026-12-15' }), 'rising');
});

test('a find takes off, fades, or stays watched', () => {
  const at = (last: Partial<EarlyReading>, first: Partial<EarlyReading> = {}) => ({ foundOn: '2026-12-01', readings: [reading('2026-12-01', first), reading('2026-12-25', last)] });
  assert.equal(stageOf(at({ perDay: 45, perDayUsual: 40 }, { perDay: 10 })), 'hit');
  assert.equal(stageOf(at({ clipViews: 4000 })), 'faded');
  assert.equal(stageOf(at({ clipViews: 9000 })), 'watching');
});

test('a second reading on one day replaces the first', () => {
  assert.deepEqual(withReading([reading('2026-12-15', { clips: 1 })], reading('2026-12-15', { clips: 2 })).map((r) => r.clips), [2]);
});

test('sales compare the last changes with the ones before, and need both for every listing', () => {
  const days = (n: number, step: (i: number) => number) => { let v = 100; return Array.from({ length: n }, (_, i) => ({ day: `2026-12-${String(i + 1).padStart(2, '0')}`, volume: (v += step(i)) })); };
  assert.deepEqual(salesReading([days(10, (i) => (i > 6 ? 20 : 5))]), { perDay: 20, perDayUsual: 5 });
  assert.equal(salesReading([days(4, () => 5)]).perDayUsual, null);
  assert.deepEqual(salesReading([days(2, () => 5)]), { perDay: null, perDayUsual: null });
});

test('the page shows a find only where it can be bought, in that language, rising first', () => {
  const listing = { id: '1', title: 'x', price: 9, currency: 'USD', imageUrl: 'https://i/1.jpg', volume: 120 };
  const find = (term: string, readings: EarlyReading[]): EarlyFind => ({ ...good, term, topClip: null, listings: { us: [listing] }, readings, foundOn: '2026-12-15', updatedOn: '2026-12-15' });
  const finds = [find('pillow speaker', [reading('2026-12-15')]), find('other thing', [reading('2026-12-15'), reading('2026-12-23', { clipViews: 20000, search: 2 })])];
  assert.deepEqual(earlyCards(finds, 'us', 'en').map((c) => c.term), ['other thing', 'pillow speaker']);
  assert.equal(earlyCards(finds, 'il', 'he').length, 0);
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it']) {
    const c = earlyCopy(lang);
    assert.ok(c.title.length <= 65 && c.description.length >= 90 && c.description.length <= 165, `${lang}: title ${c.title.length}, description ${c.description.length}`);
  }
});
