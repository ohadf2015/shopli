import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFeedback, type BuyerReview, type ProductReviews } from '../lib/reviews';
import { isGenericTag, summarizeReviews, variantLabel } from '../lib/review-summary';

const fixture = JSON.parse(readFileSync(join(__dirname, '..', '..', 'tests', 'fixtures', 'aliexpress-feedback.json'), 'utf8'));

const review = (over: Partial<BuyerReview>): BuyerReview => ({
  id: String(Math.random()),
  stars: 5,
  text: 'Works as it should and the battery lasts a full day of use.',
  country: 'US',
  date: '01 Dec 2026',
  variant: '',
  photos: [],
  helpful: 0,
  ...over,
});

const base = (over: Partial<ProductReviews>): ProductReviews => ({
  productId: '1',
  averageStars: 4.8,
  ratingCount: 100,
  writtenCount: 40,
  histogram: { 1: 0, 2: 0, 3: 5, 4: 15, 5: 80 },
  countries: ['US'],
  reviews: [],
  tags: [],
  fit: null,
  fetchedAt: '2026-12-18T00:00:00Z',
  ...over,
});

test('the recorded response gives buyer-picked praise without the delivery and filler tags', () => {
  const r = parseFeedback('3256806852323474', fixture)!;
  const s = summarizeReviews(r);
  assert.deepEqual(
    s.praise.map((m) => [m.text, m.count]),
    [['good sound', 80], ['good value for price', 60], ['good sound quality', 39]]
  );
  assert.deepEqual(s.concerns, []);
  // No complaint tag, so the lowest-rated written review says what to watch for.
  assert.equal(s.critical?.stars, 4);
  assert.match(s.critical!.text, /buzzing/);
  assert.deepEqual(s.topVariant, { label: 'Color: LP40 white', count: 3, of: 3 });
  assert.equal(s.withPhotos, 1);
});

test('complaint tags replace the quoted review in "worth knowing"', () => {
  const s = summarizeReviews(
    base({
      tags: [
        { id: '1', text: 'Runs small', count: 30, positive: false },
        { id: '2', text: 'warm', count: 90, positive: true },
        { id: '3', text: 'slow delivery', count: 50, positive: false },
      ],
      reviews: [review({ stars: 3, text: 'The sleeves are short for me and the zip feels cheap after a week.' })],
    })
  );
  assert.deepEqual(s.concerns, [{ text: 'Runs small', count: 30 }]);
  assert.equal(s.critical, null);
  assert.deepEqual(s.praise, [{ text: 'warm', count: 90 }]);
});

test('delivery and seller tags are left out in every language the pages use', () => {
  for (const t of ['fast delivery', 'Livraison rapide', 'Schnelle Lieferung', 'Envío rápido', 'Spedizione veloce', 'быстрая доставка', 'משלוח מהיר', 'good seller', 'excellent']) {
    assert.ok(isGenericTag(t), t);
  }
  for (const t of ['good sound', 'warm', 'son clair', 'bequem']) assert.ok(!isGenericTag(t), t);
});

test('a version is named only when it is most of the reviews', () => {
  const split = summarizeReviews(base({ reviews: [review({ variant: 'Color:Black' }), review({ variant: 'Color:White' }), review({ variant: 'Color:Red' })] }));
  assert.equal(split.topVariant, null);
  const one = summarizeReviews(base({ reviews: [review({ variant: 'Color:Black' })] }));
  assert.equal(one.topVariant, null, 'one review is not a pattern');
  const most = summarizeReviews(
    base({ reviews: [review({ variant: 'Color:Black Ships From:spain' }), review({ variant: 'Color:Black Ships From:China' }), review({ variant: 'Color:Red' })] })
  );
  assert.deepEqual(most.topVariant, { label: 'Color: Black', count: 2, of: 3 });
});

test('variant labels drop where the parcel ships from', () => {
  assert.equal(variantLabel('Emitting Color:12 in 1 Projector Plug Type:USB Plug Ships From:spain'), 'Emitting Color: 12 in 1 Projector Plug Type: USB Plug');
});

test('only five-star reviews leave no quote, and a one-liner is not quoted', () => {
  const s = summarizeReviews(base({ reviews: [review({}), review({ stars: 3, text: 'meh' })] }));
  assert.equal(s.critical, null);
});
