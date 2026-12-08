import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLLECTION_FOCUS, focusDescription, focusIntro, focusTitle } from '../lib/collection-focus';
import { collectionFacts } from '../lib/collection-facts';
import { getCollection } from '../lib/collections';

const LANGS = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'];
// The page adds " | Shopli" (" | שופלי" in Hebrew) and the title budget is 60 characters.
const TITLE_ROOM = 60 - ' | Shopli'.length;

const products = [
  { id: '1', title: 'A', price: 3.2, rating: 91, volume: 120 },
  { id: '2', title: 'B', price: 7.9, rating: 97, volume: 5400 },
  { id: '3', title: 'C', price: 12.4, rating: 94, volume: 800 },
  { id: '4', title: 'D', price: 5.1, rating: 92, volume: 60 },
];

test('every focus collection exists and has a title and a product list in all seven languages', () => {
  assert.deepEqual(Object.keys(COLLECTION_FOCUS).sort(), ['eyelash-serum', 'face-masks', 'shavers-trimmers']);
  for (const [slug, focus] of Object.entries(COLLECTION_FOCUS)) {
    assert.ok(getCollection(slug), `${slug} is a collection`);
    for (const lang of LANGS) {
      assert.ok(focus.title[lang as 'en'], `${slug} title ${lang}`);
      assert.ok(focus.kinds[lang as 'en'], `${slug} kinds ${lang}`);
      assert.ok(focus.title[lang as 'en'].length <= TITLE_ROOM, `${slug} ${lang} title fits: ${focus.title[lang as 'en']}`);
    }
  }
});

test('the English face-mask title uses the words searchers use', () => {
  assert.match(focusTitle('face-masks', 'en')!, /^Buy Face Masks/);
  assert.equal(focusTitle('home-gym', 'en'), null);
  // An unknown language falls back to English rather than a blank title.
  assert.equal(focusTitle('face-masks', 'xx'), focusTitle('face-masks', 'en'));
});

test('the intro names the product kinds and takes its count and prices from the listings', () => {
  const facts = collectionFacts(products)!;
  const intro = focusIntro('shavers-trimmers', 'en', products, '€')!;
  assert.match(intro, /foil shavers, rotary shavers, detail trimmers and nose-hair trimmers/);
  assert.ok(intro.includes(`${facts.count} picks`));
  assert.ok(intro.includes(`€${facts.minPrice.toFixed(2)}`) && intro.includes(`€${facts.maxPrice.toFixed(2)}`));
  assert.equal(facts.minPrice, 3.2);
  assert.equal(facts.maxPrice, 12.4);
});

test('with fewer than three listings the intro states only what the page covers', () => {
  const intro = focusIntro('face-masks', 'en', products.slice(0, 2), '€')!;
  assert.match(intro, /^This page lists sheet masks/);
  assert.doesNotMatch(intro, /picks today/);
  assert.equal(focusIntro('home-gym', 'en', products, '€'), null);
});

test('every language builds an intro and a description that fit a search result, with the real numbers', () => {
  for (const slug of Object.keys(COLLECTION_FOCUS)) {
    for (const lang of LANGS) {
      const intro = focusIntro(slug, lang, products, '€')!;
      const desc = focusDescription(slug, lang, products, '€')!;
      assert.ok(intro.includes('3.20') && intro.includes('12.40'), `${slug} ${lang} intro prices`);
      assert.ok(desc.includes('3.20') && desc.includes('12.40'), `${slug} ${lang} description prices`);
      assert.ok(desc.length <= 160, `${slug} ${lang} description is ${desc.length} characters`);
      assert.ok(intro.includes('4'), `${slug} ${lang} intro count`);
    }
  }
});

test('no copy promises an outcome or ranks itself above other sellers', () => {
  const all = Object.values(COLLECTION_FOCUS).flatMap((f) => [...Object.values(f.title), ...Object.values(f.kinds)]).join(' | ');
  assert.doesNotMatch(all, /best|cheapest|guarantee|#1|unbeatable|growth|longer|fuller/i);
});

test('Hebrew copy has no Latin letter glued to a Hebrew one', () => {
  for (const slug of Object.keys(COLLECTION_FOCUS)) {
    const he = [COLLECTION_FOCUS[slug].title.he, focusIntro(slug, 'he', products, '€')!, focusDescription(slug, 'he', products, '€')!].join(' ');
    assert.doesNotMatch(he, /[\u05D0-\u05EA][A-Za-z]|[A-Za-z][\u05D0-\u05EA]/);
  }
});
