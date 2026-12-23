import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadClosest, nearby, type GuideKey } from '../lib/closest';
import { CLOSEST_COPY } from '../lib/closest-copy';
import { DESK_ROBOT_KINDS } from '../lib/desk-robots';
import { PHOTO_COPY } from '../lib/photo-copy';
import { REGIONS } from '../lib/regions';
import type { SearchProduct } from '../lib/aliexpress';
import type { HomeCard } from '../lib/home-markdown';

const p = (id: string, title: string, volume = 500, rating = 96) => ({ id, title, volume, rating, price: 9, currency: 'USD', imageUrl: `https://ae01.alicdn.com/${id}.jpg` }) as SearchProduct;
const FOUND = [
  p('1', 'AI EMO Smart Companion Robot Toy with Voice Recognition', 900),
  p('2', 'DeepSeek AI Voice Chat Robot', 12),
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

test('a robot named in a privacy report is never offered', async () => {
  const reported = p('6', 'Eiliko AI Desktop Companion Robot Emotional Pet', 9000);
  const got = await loadClosest('companions', 'us', 4, { ...deps, search: async () => [reported, ...FOUND], priced: async (ids) => [reported, ...FOUND].filter((x) => ids.includes(x.id)) });
  assert.ok(got?.cards.length && !got.cards.some((c) => c.productId === '6'));
});

// Titles as AliExpress gave them on 22 December 2026.
test('parts, boards, accessories and other pens are not offered as the closest product', () => {
  const offered = (g: GuideKey, title: string) => nearby(g).same(title) || nearby(g).related(title);
  for (const title of [
    '2pcs/4pcs TT Motor Dual Shaft Geared Electric Motor DC 3V-6V Gearbox Engine for Smart Car Robot Toys Cars Chassis Models',
    '8MP Wifi Security Camera Indoor HD Baby Monitor Smart Home Two Way Audio Tracking Night Vision Robot PTZ IP Cameras',
    'Outfits Clothes for Eilik Toy Robot A Cute Intelligent Companion of Pet Robot Desk Toy',
    '3D printed shell Case For Xiaozhi AI charging Robot Body Case',
    'ESPHome Assistant Compatible XiaoZhi AI Voice Chat Robot Ball ESP32-S3 1.28 inch LCD N16R8 Development Board Wifi Clock DeepSeek',
    'Fuzozo AI Robot Charging Station Magnetic Charging Emotional Soft Figurine Companion Interaction Smart Robot AI Chat Robots Gift',
    'USB Charger for AI Desktop Companion Robot Emotional Pet',
    'Magnetic Charging Cable for AI Desktop Companion Robot Emotional Pet',
    'Cute Hat for AI Desktop Companion Robot Emotional Pet',
    'Mini Glasses for AI Desktop Companion Robot Emotional Pet',
    'PCB Mainboard for AI Desktop Companion Robot Emotional Pet',
    'PCBA for AI Desktop Companion Robot Emotional Pet with Voice Chat',
  ]) for (const g of DESK_ROBOT_KINDS) assert.ok(!offered(g, title), `${g}: ${title}`);
  for (const title of [
    '36PCS 72 Colors 3D Printing Model Paint Markers, Fine Tip Pens for Miniatures PLA Resin ABS Figures Mecha Terrain DIY Model Kits',
    '1/4Pcs White Permanent Paint Pen Set for Wood Rock Plastic Leather Glass Stone Metal Canvas Ceramic Deep Hole Marker 0.7mm',
    '10 Pcs Color Gel pens.Quick Drying Large Capacity,0.5mm, suitable for Students, Note-taking, Marking, Drawing, Bookkeeping.',
    '12-100pcs Glitter Pen Refills Set Flash Multicolor Gel Pen Refill Core DIY Art Writing Painting Graffiti Pen Refills Supplies',
    'Popcorn Pen Refill 12 Colors Puffy 3D Paint',
    'Popcorn Pens Storage Rack Desktop Organizer for Puffy Paint Pens',
    'Coloring Book for Popcorn Pens Puffy Paint Drawing Kids',
  ]) assert.ok(!offered('popcorn', title), title);
  assert.ok(nearby('popcorn').same('12 Colors Popcorn Pens Puffy 3D Art Marker Kit for Coloring Books and Scrapbook Cards'));
  assert.ok(offered('companions', 'LOOI Robot L-01 AI Desktop Robot Voice Companion Magnetic Wireless Charging Smart Toy'));
  for (const title of [
    'AI Desktop Companion Robot Emotional Pet USB Charger',
    'For AI Desktop Companion Robot Emotional Pet with Voice Chat Cable',
    'Charging Station with Cable for AI Desktop Companion Robot Emotional Pet',
  ]) assert.ok(!offered('companions', title), title);
  for (const title of [
    'AI Desktop Companion Robot Emotional Pet with USB Charger',
    'AI Desktop Companion Robot Emotional Pet, Voice Chat, Cable Included',
    'AI Desktop Companion Robot Emotional Pet Wearing a Hat and Glasses',
    'AI Desktop Companion Robot Emotional Pet with Charging Station',
  ]) assert.ok(offered('companions', title), title);
  for (const title of ['Popcorn Pens with Coloring Book Puffy Paint Set', '12 Colors Popcorn Pens and Rack Puffy Paint', 'Refillable Popcorn Pens Puffy Paint', 'Acrylic Paint Marker Pens with 12 Refills for Drawing']) assert.ok(offered('popcorn', title), title);
  const dog = 'RC Mechanical Dog Intelligent AI RC Robot Dog Voice Command Programmable Singing Dancing Electronic Stunt Bionic Smart Robot Dog Toy';
  assert.ok(offered('kids', dog) && !offered('voice-chat', dog));
  const silent = 'Eilik – A Cute Robot Pets for Kids and Adults, Your Perfect Interactive Companion at Home or Workspace, Unique Gifts';
  assert.ok(offered('companions', silent) && !offered('voice-chat', silent));
  assert.ok(offered('voice-chat', 'AI EMO Smart Companion Robot Toy with Voice Recognition for Emotional Communication Electronic Pet for Kids And Adults'));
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
  for (const g of ['popcorn', ...DESK_ROBOT_KINDS] as GuideKey[]) {
    assert.ok(nearby(g).own.length && nearby(g).wider.length, g);
  }
  assert.ok(nearby('popcorn').related('24 Colors Acrylic Paint Marker Set'));
  assert.ok(!nearby('popcorn').related('Nail Art Gel Pens Liner'));
});

test('the new texts exist in the language of every region', () => {
  for (const { lang } of Object.values(REGIONS)) {
    assert.ok(CLOSEST_COPY[lang].closest.note && CLOSEST_COPY[lang].picks.note, lang);
    assert.ok(PHOTO_COPY[lang].open, lang);
    const { button, closest, picks } = CLOSEST_COPY[lang];
    assert.doesNotMatch([button, ...Object.values(closest), ...Object.values(picks)].join(' '), /on sale|im angebot|en vente|a la venta|in vendita|в продаже|מבצע/i, lang);
  }
});
