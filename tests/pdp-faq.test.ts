import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPdpFaq, type FaqInput } from '../lib/pdp-faq';
import { faqAnswer } from '../lib/pdp-faq-item';
import { CUSTOMS_COPY, FAQ_COPY, TOPIC_WORDS } from '../lib/pdp-faq-copy';
import { faqJsonLd } from '../lib/seo';
import { productMarkdown } from '../lib/product-markdown';
import type { ProductReviews } from '../lib/reviews';
import type { PricePoint } from '../lib/verdict';

const reviewsOf = (texts: Array<string | [string, number]>, extra: Partial<ProductReviews> = {}): ProductReviews => ({
  productId: '1005000000000001', averageStars: 4.7, ratingCount: 120, writtenCount: 40, histogram: { 1: 2, 2: 1, 3: 4, 4: 13, 5: 100 }, countries: [], fetchedAt: '2026-12-20T00:00:00Z',
  reviews: texts.map((t, i) => ({ id: String(i), text: typeof t === 'string' ? t : t[0], stars: typeof t === 'string' ? 5 : t[1], country: ['US', 'FR', 'DE'][i % 3], date: '2026-12-01', variant: '', photos: [], helpful: 0 })),
  ...extra,
} as unknown as ProductReviews);
const prices = (xs: number[]): PricePoint[] => xs.map((price, i) => ({ day: `2026-12-${String(i + 1).padStart(2, '0')}`, price, volume: 1 }));
const ask = (o: Partial<FaqInput> = {}) =>
  buildPdpFaq({ product: { title: 'Bluetooth earbuds', price: 20, currency: 'EUR', categoryPath: 'Consumer Electronics' }, reviews: null, history: [], lang: 'en', region: 'eu', priceIsCurrent: true, ...o });
const topics = (o: Partial<FaqInput> = {}) => ask(o).map((i) => i.topic);

const EARBUDS = ['The sound is clear and the bass is deep.', 'Sound quality is better than my old pair of buds.', 'The battery lasts about six hours on one charge.', 'Battery life is good enough for a full commute.'];

test('nothing known about an item means no questions', () => {
  assert.deepEqual(ask(), []);
  assert.deepEqual(ask({ reviews: reviewsOf(['Nice.', 'Fast delivery, thank you to the seller.']) }), []);
  assert.equal(faqJsonLd([]), null);
});

test('asks what this item\'s buyers talk about and quotes them', () => {
  const faq = ask({ reviews: reviewsOf(EARBUDS) });
  assert.deepEqual(faq.map((i) => i.topic).sort(), ['battery', 'sound']);
  for (const item of faq) for (const q of item.quotes) assert.ok(EARBUDS.some((t) => t.includes(q.text)), q.text);
  assert.match(faqAnswer(faq[0]), /2 of the 4 reviews/);
});

test('two different items do not get the same answers', () => {
  const socks = ask({ product: { title: 'Winter wool socks', price: 5, currency: 'EUR' }, reviews: reviewsOf(['These socks are really warm in the snow.', 'Very warm and they feel like a blanket.']) });
  const buds = ask({ reviews: reviewsOf(EARBUDS) });
  assert.ok(socks.length && buds.length);
  assert.equal(socks.some((s) => buds.some((b) => faqAnswer(s) === faqAnswer(b))), false);
});

test('one buyer, or the same review twice, is not enough', () => {
  assert.deepEqual(topics({ reviews: reviewsOf([EARBUDS[0], EARBUDS[0], 'It arrived in a nice box yesterday.']) }), []);
});

test('a word with another meaning, an untried item and a health promise are left out', () => {
  const mask = { title: 'Silk sleep mask', price: 4, currency: 'EUR' };
  assert.deepEqual(topics({ product: mask, reviews: reviewsOf(['It keeps the bright light out all night.', 'Blocks the bright morning sun very well.']) }), []);
  assert.deepEqual(topics({ reviews: reviewsOf(["I haven't tested the battery life so far.", "Not sure how the battery life will be."]) }), []);
  const cream = { title: 'Face cream', price: 4, currency: 'EUR' };
  assert.deepEqual(topics({ product: cream, reviews: reviewsOf(['The smell is nice and it cured my acne.', 'Good smell and the wrinkles are gone.']) }), []);
});

test('when buyers disagree both sides are shown', () => {
  const [item] = ask({ product: { title: 'Desk shelf', price: 9, currency: 'EUR' }, reviews: reviewsOf(['It is very sturdy and holds my monitor.', ['It is flimsy and fell apart after a week.', 1]]) });
  assert.equal(item.topic, 'sturdy');
  assert.equal(item.quotes.length, 2);
});

test('the price answer needs five days and a current price', () => {
  assert.deepEqual(topics({ history: prices([20, 20, 20, 20]) }), []);
  assert.deepEqual(topics({ history: prices([25, 24, 15, 24, 22]), priceIsCurrent: false }), []);
  const text = (xs: number[]) => faqAnswer(ask({ history: prices(xs) })[0]);
  assert.match(text([25, 24, 15, 24, 22]), /3 December, at €15\.00/);
  assert.match(text([25, 24, 26, 24, 22]), /^Now\. €20\.00/);
  assert.match(text([20, 20.1, 20, 20, 20]), /barely moved/);
});

test('import tax is answered only on the page that has no customs box', () => {
  const at = (region: string, price: number) => ask({ region, lang: region === 'ru' ? 'ru' : 'he', product: { title: 'x', price, currency: 'USD' } });
  assert.deepEqual(at('il', 20), []);
  assert.deepEqual(at('ru', 20), []);
  assert.match(faqAnswer(at('ru', 120)[0]), /^Да.*НДС/);
  assert.ok(CUSTOMS_COPY.ru.q);
});

test('every language has every question and every topic has words that compile', () => {
  for (const [lang, copy] of Object.entries(FAQ_COPY)) {
    assert.deepEqual(Object.keys(copy.q).sort(), Object.keys(FAQ_COPY.en.q).sort(), lang);
    for (const words of Object.values(TOPIC_WORDS)) assert.ok((words as Record<string, string>)[lang], lang);
    assert.doesNotThrow(() => ask({ lang, reviews: reviewsOf(EARBUDS) }));
  }
  const he = ask({ lang: 'he', product: { title: 'אוזניות אלחוטיות', price: 9, currency: 'ILS' }, reviews: reviewsOf(['איכות הסאונד טובה מאוד במחיר הזה.', 'הסאונד נקי והבס חזק מספיק בשבילי.']) });
  assert.equal(he[0].topic, 'sound');
});

test('structured data and the Markdown page carry the answers the page shows', () => {
  const reviews = reviewsOf(EARBUDS);
  const history = prices([25, 24, 15, 24, 22]);
  const faq = ask({ reviews, history });
  assert.equal(faq.length, 3);
  const ld = faqJsonLd(faq.map((i) => ({ question: i.q, answer: faqAnswer(i) })))!;
  const md = productMarkdown('eu', { id: '1', title: 'Bluetooth earbuds', price: 20, currency: 'EUR', priceCountry: 'DE', sellerListPrice: null, rating: 95, totalOrders: 5, shop: '', category: 'Consumer Electronics', imageUrl: '', url: 'https://x', buyUrl: null }, history, reviews);
  ld.mainEntity.forEach((e, i) => {
    for (const shown of [faq[i].fact, ...faq[i].quotes.map((q) => q.text)]) assert.ok(e.acceptedAnswer.text.includes(shown));
    assert.ok(md.includes(e.name) && md.includes(e.acceptedAnswer.text));
  });
});

test('only a price at or under every recorded one is called the lowest', () => {
  const fact = (price: number) => ask({ product: { title: 'Lamp', price, currency: 'EUR' }, history: prices([12, 10, 11, 12, 12, 12, 12, 12]) }).find((i) => i.topic === 'price')!.fact;
  assert.match(fact(10), /^Now\./);
  assert.match(fact(10.04), /^On 2 December, at €10\.00/);
});

test('the same sentence is not both sides of a disagreement', () => {
  const same = 'It is very sturdy and holds my big monitor.';
  const [item] = ask({ product: { title: 'Desk shelf', price: 9, currency: 'EUR' }, reviews: reviewsOf([`${same} Happy with it.`, [`${same} Came late.`, 2]]) });
  assert.equal(new Set(item.quotes.map((q) => q.text)).size, item.quotes.length);
});

test('word endings count inside a phrase and after a group', () => {
  const said = (lang: string, title: string, texts: string[]) => topics({ lang, product: { title, price: 9, currency: 'EUR' }, reviews: reviewsOf(texts) });
  assert.ok(said('es', 'Bolso', ['Es de color precioso y muy bonito.', 'Tiene un color precioso de verdad.']).includes('color'));
  assert.ok(said('ru', 'Полка', ['Полка легко устанавливается на стену.', 'Легко устанавливается даже одному человеку.']).includes('setup'));
  assert.ok(said('he', 'תיק', ['התיק עמידה במים וזה מצוין לטיולים.', 'ממש עמיד במים גם כשיורד חזק.']).includes('water'));
  const buds = ask({ lang: 'ru', reviews: reviewsOf(['Звук чистый, и громкость большая.', 'Звук хороший, большой запас громкости.']) });
  assert.ok(buds.some((i) => i.quotes.some((q) => /больш/.test(q.text))), '"большой" is not a pain word');
});

test('a quote starts with its first word, and a scarf is not a scar', () => {
  const faq = ask({ product: { title: 'Winter scarf', price: 5, currency: 'EUR' }, reviews: reviewsOf([';) the scarf is warm and comfortable.', '🔋 This scarf is really warm outside.']) });
  const quotes = faq.flatMap((i) => i.quotes.map((q) => q.text));
  assert.ok(quotes.length);
  for (const q of quotes) assert.match(q, /^\p{L}/u);
});
