import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFeedback, type BuyerReview, type ProductReviews } from '../lib/reviews';
import { findDownsides, isGenericTag, pickReviews, summarizeReviews, variantLabel } from '../lib/review-summary';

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
  // No complaint tag, so a buyer's own sentence about a drawback says what to watch for.
  assert.equal(s.downsides.length, 2);
  assert.match(s.downsides[0].text, /Touch sensitivity is a little much/);
  assert.match(s.downsides[1].text, /^The case is smaller than expected but overall it is a great buy\.$/);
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
      reviews: [review({ stars: 3, text: 'The sleeves are short for me. Unfortunately the zip feels cheap after a week.' })],
    })
  );
  assert.deepEqual(s.concerns, [{ text: 'Runs small', count: 30 }]);
  // With a complaint tag shown, one quote backs it up.
  assert.equal(s.downsides.length, 1);
  assert.match(s.downsides[0].text, /zip feels cheap/i);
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

test('praise is never quoted as a downside, whatever the stars', () => {
  const praise = [
    "The equipment arrived correctly, it does what it promises, it's a basic headset but due to the promotion and the price I paid, it was well worth it.",
    'I was skeptical at first but the sound is clear and the bass is strong.',
    'Cheap but good, would buy again for my kids.',
    'meh',
  ];
  assert.deepEqual(findDownsides(praise.map((text) => review({ stars: 4, text }))), []);
});

test('a drawback a happy buyer names is found inside a long review', () => {
  const [d] = findDownsides([
    review({
      stars: 5,
      text: "The audio is great and it effectively mutes out noise. The battery lasts a long time. The only issue is that it bothers me at the top of my ear, but I think that depends on the person. Overall, it's a very good headset.",
    }),
  ]);
  assert.equal(d.text, 'The only issue is that it bothers me at the top of my ear, but I think that depends on the person.');
});

test('drawbacks are found in the other page languages, and delivery gripes are not product drawbacks', () => {
  const texts = [
    'Le son est bon mais le boîtier est un peu fragile.',
    'Leider hält der Akku nur zwei Stunden.',
    'Звук хороший, но кейс немного великоват.',
    'הסאונד טוב אבל הקופסה קצת גדולה.',
    'Unfortunately the delivery took a month.',
  ];
  const found = findDownsides(texts.map((text) => review({ text })), 10).map((d) => d.text);
  assert.deepEqual(found.sort(), texts.slice(0, 4).sort());
});

test('reviews that only say it is fine are left out; photos, drawbacks and detail stay', () => {
  const bare = review({ id: 'bare', text: 'Good product. Fast delivery, thank you seller!' });
  const delivery = review({ id: 'delivery', text: 'Arrived in ten days, well packaged and the seller answered quickly. Recommended.' });
  const gift = review({ id: 'gift', text: 'Bought it as a gift for my brother and he was very happy with it.' });
  const photo = review({ id: 'photo', text: 'Good.', photos: ['a.jpg'] });
  const drawback = review({ id: 'drawback', stars: 5, text: 'Sound is clear. Unfortunately the case scratches easily after a week in my pocket.' });
  const detail = review({ id: 'detail', text: 'The bass is strong for earbuds this size and calls are clear even outside.' });
  const low = review({ id: 'low', stars: 2, text: 'Meh.' });
  const picked = pickReviews([bare, delivery, gift, photo, drawback, detail, low]);
  assert.deepEqual(Object.fromEntries(picked.map((p) => [p.review.id, p.group])), { drawback: 'bad', low: 'bad', detail: 'good', photo: 'real' });
  assert.equal(picked.find((p) => p.review.id === 'drawback')!.key, 'Unfortunately the case scratches easily after a week in my pocket.');
  assert.equal(picked.find((p) => p.review.id === 'detail')!.key, 'The bass is strong for earbuds this size and calls are clear even outside.');
});

test('a review that names a drawback goes to the bad group even when it praises too', () => {
  const [p] = pickReviews([
    review({ photos: ['a.jpg'], text: 'The sound is great and the battery lasts all day. The only issue is that the case feels flimsy.' }),
  ]);
  assert.equal(p.group, 'bad');
  assert.equal(p.key, 'The only issue is that the case feels flimsy.');
});

test('photo reviews fill the photos group first, the rest of the praise stays good', () => {
  const praise = (id: string, photos: string[]) => review({ id, photos, text: 'The fabric is thick and soft and the colour matches the photos exactly in daylight.' });
  const picked = pickReviews([praise('a', ['1', '2']), praise('b', ['1']), praise('c', ['1']), praise('d', [])]);
  assert.deepEqual(picked.map((p) => [p.review.id, p.group]), [['a', 'real'], ['b', 'real'], ['c', 'good'], ['d', 'good']]);
});
