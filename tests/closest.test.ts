import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadClosest, nearby, type GuideKey } from '../lib/closest';
import { CLOSEST_COPY } from '../lib/closest-copy';
import { DESK_ROBOT_KINDS } from '../lib/desk-robots';
import { PHOTO_COPY } from '../lib/photo-copy';
import { REGIONS } from '../lib/regions';
import { WINTER_GEAR_KINDS } from '../lib/winter-gear';
import type { SearchProduct } from '../lib/aliexpress';
import type { HomeCard } from '../lib/home-markdown';

const p = (id: string, title: string, volume = 500, rating = 96) => ({ id, title, volume, rating, price: 9, currency: 'USD', imageUrl: `https://ae01.alicdn.com/${id}.jpg` }) as SearchProduct;
const FOUND = [
  p('1', 'RC Mechanical Dog Intelligent AI Robot Dog Toy', 900),
  p('2', 'DeepSeek AI Voice Chat Robot ESP32', 12),
  p('3', 'Window Cleaning Robot with AI voice', 5000),
  p('4', 'Smart Robot Toy Voice Control for Kids', 800, 70),
  p('5', 'Under Desk Foot Rest', 9000),
];
const pick = { productId: '9', title: 'Lamp' } as HomeCard;
const deps = {
  search: async () => FOUND,
  priced: async (ids: string[]) => FOUND.filter((x) => ids.includes(x.id)),
  reviews: async () => null,
  starter: async () => ({ cards: [pick] }),
};

test('a guide without a pick lists its own kind first, then related products, never unrelated or badly rated ones', async () => {
  const got = await loadClosest('voice-chat', 'us', 4, deps);
  assert.equal(got?.mode, 'closest');
  assert.deepEqual(got?.cards.map((c) => c.productId), ['2', '1']);
});

test('a listing that is gone, or that buyers complain about, is left out', async () => {
  const gone = await loadClosest('voice-chat', 'us', 4, { ...deps, priced: async () => [FOUND[0]] });
  assert.deepEqual(gone?.cards.map((c) => c.productId), ['1']);
  const bad = { averageStars: 3, ratingCount: 20, writtenCount: 9, histogram: { 1: 8, 2: 0, 3: 0, 4: 0, 5: 12 } };
  const complained = await loadClosest('voice-chat', 'us', 4, { ...deps, reviews: async (id) => (id === '2' ? bad : null) });
  assert.deepEqual(complained?.cards.map((c) => c.productId), ['1']);
});

test('when AliExpress does not answer, the guide lists the picks of the day and says so', async () => {
  const down = async () => { throw new Error('down'); };
  assert.deepEqual(await loadClosest('popcorn', 'es', 4, { ...deps, search: down }), { mode: 'picks', cards: [pick] });
  assert.equal(await loadClosest('popcorn', 'es', 4, { ...deps, search: down, starter: down }), null);
});

test('a search that never answers does not hold the page', { timeout: 6000 }, async () => {
  const got = await loadClosest('popcorn', 'es', 4, { ...deps, search: () => new Promise(() => {}) });
  assert.equal(got?.mode, 'picks');
});

test('every guide has wider searches to fall back on', () => {
  for (const g of ['popcorn', ...DESK_ROBOT_KINDS, ...WINTER_GEAR_KINDS] as GuideKey[]) {
    assert.ok(nearby(g).own.length && nearby(g).wider.length, g);
  }
  assert.ok(nearby('popcorn').related('24 Colors Acrylic Paint Marker Set'));
  assert.ok(!nearby('popcorn').related('Nail Art Gel Pens Liner'));
  assert.ok(nearby('balaclavas').related('Winter Fleece Neck Gaiter'));
  assert.ok(!nearby('hand-warmers').related('Heated Gloves for Dogs, dog paw warmer glove'));
});

test('the new texts exist in the language of every region', () => {
  for (const { lang } of Object.values(REGIONS)) {
    assert.ok(CLOSEST_COPY[lang].closest.note && CLOSEST_COPY[lang].picks.note, lang);
    assert.ok(PHOTO_COPY[lang].open, lang);
  }
});
