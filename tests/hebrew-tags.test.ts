import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProductReviews } from '../lib/reviews';
import { readableTag, summarizeReviews } from '../lib/review-summary';

const base = (over: Partial<ProductReviews>): ProductReviews => ({
  productId: '1',
  averageStars: 4.8,
  ratingCount: 100,
  writtenCount: 40,
  histogram: { 1: 0, 2: 0, 3: 5, 4: 15, 5: 80 },
  countries: ['IL'],
  reviews: [],
  tags: [],
  fit: null,
  fetchedAt: '2026-12-18T00:00:00Z',
  ...over,
});

test('garbled AliExpress Hebrew tags are shown as the meaning buyers picked', () => {
  const cases: Array<[string, string]> = [
    ['מְסִירָה', 'משביע רצון'],
    ['מִלְפָּנִים', 'מומלץ'],
    ['שָׁחוֹר', 'שומני'],
    ['כָּלִי', 'קטן'],
    ['יָפוּחַ', 'יקר'],
    ['מרطب היטב', 'מעניק לחות'],
    ['יָפֶה', 'יפה'],
    ['נוֹחַ', 'נוח'],
    ['טוֹב', 'טוב'],
    ['קַל מִשׁקָל', 'קל משקל'],
  ];
  for (const [garbled, plain] of cases) assert.equal(readableTag(garbled), plain, garbled);
});

test('ordinary tags pass through unchanged, unknown vowel-marked or Arabic-mixed tags are left out', () => {
  for (const t of ['איכות טובה', 'good quality', 'livraison rapide', '']) assert.equal(readableTag(t), t);
  assert.equal(readableTag('מְקוּשְׁקָשׁ'), null);
  assert.equal(readableTag('יָפֶה מְאֹד'), null);
  assert.equal(readableTag('מרطب מאוד'), null);
});

test('the review summary shows corrected Hebrew tags once and never a garbled one', () => {
  const s = summarizeReviews(
    base({
      tags: [
        { id: '1', text: 'מְסִירָה', count: 40, positive: true },
        { id: '2', text: 'מְקַיֵם', count: 30, positive: true },
        { id: '3', text: 'מְקוּשְׁקָשׁ', count: 25, positive: true },
        { id: '4', text: 'מרطب היטב', count: 20, positive: true },
        { id: '5', text: 'ריח נעים', count: 10, positive: true },
        { id: '6', text: 'יָפוּחַ', count: 5, positive: false },
        { id: '7', text: 'שָׁחוֹר', count: 3, positive: false },
      ],
    })
  );
  assert.deepEqual(s.praise, [
    { text: 'משביע רצון', count: 40 },
    { text: 'מעניק לחות', count: 20 },
    { text: 'ריח נעים', count: 10 },
  ]);
  assert.deepEqual(s.concerns, [
    { text: 'יקר', count: 5 },
    { text: 'שומני', count: 3 },
  ]);
});
