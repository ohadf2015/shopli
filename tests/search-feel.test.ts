import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dealTag, isGoodPrice } from '../lib/deal-tag';
import { getPriceTotals } from '../lib/price-totals';
import { withSearch } from '../lib/recent-searches';
import { dealLabel, fill, SEARCH_BOX_COPY } from '../lib/search-copy';
import { hasWord, narrowWords, splitMentions } from '../lib/search-narrow';
import { oneRowEach } from '../lib/search-catalogue';
import { withoutRepeats, type SearchCard } from '../lib/search-live';
import { matchParts, shorterQuery } from '../lib/search-text';
import { computeVerdict, type PricePoint, type PriceTotals } from '../lib/verdict';

const totals = (over: Partial<PriceTotals> = {}): PriceTotals => ({ readings: 12, spanDays: 14, median: 20, low: 18, high: 24, ...over });

test('a price tag says what the product page says, and nothing for an ordinary or unwatched price', () => {
  assert.deepEqual(dealTag(totals(), 17.9, 96), { kind: 'low', n: 14 });
  assert.deepEqual(dealTag(totals({ low: 15 }), 17.5, 96), { kind: 'under', n: 12 });
  assert.deepEqual(dealTag(totals(), 23, 96), { kind: 'over', n: 15 });
  assert.equal(dealTag(totals(), 20.5, 96), null);
  assert.equal(dealTag(totals({ readings: 4 }), 10, 96), null, 'too few readings');
  assert.equal(dealTag(totals({ readings: 9 }), 10, 96), null, 'too few days to call a price low');
  assert.equal(dealTag(totals(), 17.9, 80), null, 'badly rated');
  assert.equal(dealTag(undefined, 17.9, 96), null);
  assert.ok(isGoodPrice({ kind: 'low', n: 9 }) && isGoodPrice({ kind: 'under', n: 12 }));
  assert.ok(!isGoodPrice({ kind: 'over', n: 12 }) && !isGoodPrice(null));

  const prices = [20, 21, 19, 24, 18, 20, 22, 20, 20, 20];
  const history: PricePoint[] = prices.map((price, i) => ({ day: `2026-12-${15 + i}`, price, volume: 100 + i }));
  const t = totals({ readings: 10, spanDays: 9, median: 20, low: 18, high: 24 });
  for (const now of [15, 17.5, 18.1, 20, 22, 23]) {
    const v = computeVerdict({ priceNow: now, rating: 96, history });
    const tag = dealTag(t, now, 96);
    assert.equal(tag ? (isGoodPrice(tag) ? 'good' : 'wait') : 'fair', v.kind, String(now));
  }
});

test('recorded prices are read once for a whole region, and a failed read shows no tags', async () => {
  let asked = 0;
  const sql = async () => (asked++, [{ product_id: '1', readings: 9, span_days: 10, median: '20.5', low: '18.00', high: '24.00' }]);
  let clock = 1000;
  const now = () => clock;
  assert.deepEqual((await getPriceTotals('us', { sql, now }))!.get('1'), { readings: 9, spanDays: 10, median: 20.5, low: 18, high: 24 });
  await getPriceTotals('us', { sql, now });
  assert.equal(asked, 1);
  clock += 61 * 60_000;
  assert.equal((await getPriceTotals('us', { sql, now }))!.size, 1, 'an old copy answers while the new one is read');
  assert.equal(asked, 2);

  const broken = async () => {
    throw new Error('down');
  };
  assert.equal(await getPriceTotals('de', { sql: broken, now }), null);
  assert.equal(await getPriceTotals('fr', { sql: () => new Promise(() => {}), capMs: 5, now }), null, 'a slow read does not hold a keystroke');
});

test('a search nothing matches is tried again without its least telling word', () => {
  for (const [q, lang, want] of [
    ['chatgpt ai robot assistant', 'en', 'ai robot assistant'],
    ['star buckle shoulder bag', 'en', 'buckle shoulder bag'],
    ['gloves for skiing kids', 'en', 'gloves'],
    ['Squichy craquant', 'fr', 'squichy'],
    ['אוזניות אלחוטיות קטנות', 'he', 'אוזניות אלחוטיות'],
    ['garden tools set', 'en', 'garden tools'],
    ['earbuds', 'en', ''],
  ]) {
    assert.equal(shorterQuery(q, lang), want, q);
  }
});

const PHONE = 'Phones & Telecommunications > Phone Accessories';
const card = (title: string, categoryPath = PHONE) => ({ title, categoryPath });
const BANKS = [
  card('Baseus 45W Mini Power Bank 10000mAh Magnetic'),
  card('Vention 10000mAh Mini Power Bank 22.5W Portable'),
  card('Vention Power Bank 20000mAh Magnetic Slim'),
  card('Romoss Power Bank 20000mAh 45W'),
  card('Toocki Power Bank 10000mAh 45W Magnetic'),
  card('Kuulaa Power Bank 20000mAh'),
];

test('results are narrowed by words some of them share, never by the search itself or by padding', () => {
  const words = narrowWords([...BANKS, card('New Power Bank Fast Charging For Phone Hot Sale')], 'power bank');
  assert.deepEqual(words.map((w) => [w.label, w.count]), [['10000mAh', 3], ['20000mAh', 3], ['45W', 3], ['Magnetic', 3]]);
  assert.equal(BANKS.filter((p) => hasWord(p, words[0].key)).length, 3);
  assert.deepEqual(narrowWords(BANKS.slice(0, 3), 'power bank'), [], 'a short list needs no narrowing');
});

test('something else that only mentions the search goes under its own heading; a late name in the same aisle does not', () => {
  const lamp = card('Portable COB LED Work Light USB Rechargeable Flashlight Inspection Lamp Power Bank', 'Lights & Lighting > Portable Lighting');
  const late = card('Fast Charging Portable Charger Built In Cable 22.5W Slim Power Bank');
  const { main, mentions } = splitMentions([lamp, ...BANKS, late], 'power bank');
  assert.deepEqual(mentions, [lamp]);
  assert.equal(main.length, BANKS.length + 1);
  const unknown = [card('Case', ''), ...BANKS.map((b) => card(b.title, ''))];
  assert.deepEqual(splitMentions(unknown, 'power bank').mentions, [], 'without categories nothing is set aside');
});

test('the words a search matched are marked in a title, and the title stays whole', () => {
  const parts = matchParts('Heated Gloves, USB Glove Liner', 'heated glo');
  assert.equal(parts.map((p) => p.text).join(''), 'Heated Gloves, USB Glove Liner');
  assert.deepEqual(parts.filter((p) => p.hit).map((p) => p.text), ['Heated', 'Gloves', 'Glove']);
  assert.ok(matchParts('כפפות מחוממות נטענות', 'כפפות')[0].hit);
});

test('recent searches keep the newest first, each once, and no pasted links', () => {
  assert.deepEqual(withSearch(['b', 'air fryer', 'c'], ' Air  Fryer '), ['Air Fryer', 'b', 'c']);
  assert.deepEqual(withSearch(['b'], 'https://www.aliexpress.com/item/1005006.html'), ['b']);
  assert.equal(withSearch(['1a', '2a', '3a', '4a', '5a', '6a'], 'new').length, 6);
});

test('every language has every line, with its numbers and words in place', () => {
  const keys = Object.keys(SEARCH_BOX_COPY.en).sort();
  for (const [lang, copy] of Object.entries(SEARCH_BOX_COPY)) {
    assert.deepEqual(Object.keys(copy).sort(), keys, lang);
    for (const kind of ['low', 'under', 'over'] as const) assert.match(dealLabel({ kind, n: 12 }, copy), /12/, `${lang} ${kind}`);
    assert.match(fill(copy.near, { q: 'xyz' }), /xyz/, lang);
    assert.match(fill(copy.mentions, { q: 'xyz' }), /xyz/, lang);
    assert.ok(copy.examples.length >= 3, lang);
  }
});

test('a product listed twice is one card, under the number its region sells it by', () => {
  const card = (id: string, title: string, price: number): SearchCard => ({ id, title, price, currency: 'USD', imageUrl: `${title}.jpg`, affiliateLink: `/api/go?id=${id}`, rating: 98, volume: 9 });
  const cards = [
    card('1005010724501614', 'Power bank', 62.36),
    card('3256812679453159', 'Radio', 33.29),
    card('3256810538186862', 'Power bank', 49),
    card('3256807183049864', 'Radio', 31.5),
    card('3256806308558892', 'Bag', 3.05),
  ];
  const shown = (region: string, recorded?: string[]) => withoutRepeats(cards, region, new Set(recorded)).map((p) => [p.id, p.price, p.affiliateLink]);
  const bank = ['3256810538186862', 49, '/api/go?id=3256810538186862'];
  const bag = ['3256806308558892', 3.05, '/api/go?id=3256806308558892'];
  assert.deepEqual(shown('us'), [bank, ['3256807183049864', 31.5, '/api/go?id=3256807183049864'], bag]);
  assert.deepEqual(shown('uk')[0], ['1005010724501614', 62.36, '/api/go?id=1005010724501614'], 'cheaper under the US number, which the UK cannot buy');
  assert.deepEqual(shown('us', ['3256812679453159']), [bank, ['3256812679453159', 33.29, '/api/go?id=3256812679453159'], ['3256807183049864', 31.5, '/api/go?id=3256807183049864'], bag], 'a suggested price is not swapped for another seller');
});

test('the search box suggests the same listing the results show', () => {
  const now = Date.parse('2026-12-26T08:00:00Z');
  const row = (product_id: string, price: number, hours: number, currency = 'USD') => ({ product_id, price, currency, title: 'Power bank', image_url: 'a.jpg', product_type: '', category_path: '', volume: 9, rating: 98, updated_at: new Date(now - hours * 3600_000).toISOString() });
  const pick = (rows: ReturnType<typeof row>[], region = 'us') => oneRowEach(rows, region, now).map((r) => [r.product_id, r.price]);
  const global = row('1005010724501614', 62.36, 20);
  const us = row('3256810538186862', 49, 3);
  assert.deepEqual(pick([global, us]), [['3256810538186862', 49]]);
  assert.deepEqual(pick([us, global]), [['3256810538186862', 49]]);
  assert.deepEqual(pick([global, row('3256810538186862', 49, 90)]), [['1005010724501614', 62.36]], 'an old price is not printed, so it cannot win');
  assert.deepEqual(pick([row('1005010724501614', 28.5, 20, 'GBP'), row('3256810538186862', 26, 3, 'GBP')], 'uk'), [['1005010724501614', 28.5]]);
  assert.deepEqual(pick([global]), [['1005010724501614', 62.36]]);
});

test('the results page opens on the same close matches the search box shows', () => {
  const live = readFileSync('lib/search-live.ts', 'utf8');
  assert.match(live, /recordedCards\(region, q, \{ loose: true/);
  assert.match(readFileSync('pages/[region]/search.tsx', 'utf8'), /openingCards\(region, q\)/);
  assert.match(readFileSync('pages/api/search/live.ts', 'utf8'), /closest: true/);
});
