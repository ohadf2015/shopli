import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseNeighbours, chooseSeeds, isHumanHair, neighbourQuery, topClickedSources, NEIGHBOUR_SOURCES } from '../lib/catalogue-seeds';
import { listIndexableProductPages } from '../lib/index-pages';

// Titles as the live search returned them on 2026-12-19.
const HAIR = [
  '40 Inch Straight Human Hair Wig Pre-Plucked 13x4 HD Lace Frontal Glueless Pre-Cut 250% Density for Quick',
  'Pixie Cut Wigs For Women Human Hair Short Bob Wig With Bangs Layered Pixie Cut Wig 9A Brazilian Human Hair',
  'Body Wave Human Hair Bundles With A Closure 2x6 HD Lace Closure Human Hair Bundles With 4x4 Closure',
  '40 42 Inch Long Straight Human Hair Bundles Natural Brazilian Virgin Hair 1/3/4 Bundles Hair Extensions',
  'V Part Wig Kinky Straight 220% density Human Hair Wigs Yaki Straight Glueless Wigs Human Hair for Women',
  'Mixed Color 1B/30 Honey Blonde/Black Pixie Cut Machine Made Wig for Women 6inch Pixie Straight Human Hair Wig',
];
const NOT = [
  '1000 pcs hair extension micro ring link beads 5mm silicone lined beads suitable for human hair extensions',
  '1000Pcs Hair Extentions Micro Rings Links Beads 5mm Silicone Lined Beads for Human Hair Extensions Tool',
  '80cm Long Straight Synthetic Cosplay Wig With Bangs White Green Silver Pink Heat Resistant Lolita',
  'BJD SD Doll 80CM/40 White Black Hair Row Milk Silk Anti-Mohair Wig Handmade Hook Transplant',
  'Waterproof Wig Lace Glue,Strong Hold Wig Glue Traceless for Human Hair Wigs',
  'Human Hair Blend Wig Short Curly',
];

test('seeds are human hair, not synthetic wigs, dolls or wig supplies', () => {
  for (const t of HAIR) assert.equal(isHumanHair(t), true, t);
  for (const t of NOT) assert.equal(isHumanHair(t), false, t);
});

test('seeds need a sales record, skip what is held and count a reposted listing once', () => {
  const found = [
    { id: '1', title: HAIR[0], volume: 2608, rating: 98 },
    { id: '2', title: HAIR[0], volume: 900, rating: 98 },
    { id: '3', title: HAIR[1], volume: 50, rating: 98 },
    { id: '4', title: HAIR[2], volume: 914, rating: 97.7 },
    { id: '5', title: HAIR[3], volume: 4727, rating: 80 },
    { id: '6', title: NOT[0], volume: 1709, rating: 98.6 },
  ];
  assert.deepEqual(chooseSeeds(found, new Set()).map((p) => p.id), ['1', '4']);
  // The repost of a held listing is not a new page either.
  assert.deepEqual(chooseSeeds(found, new Set(['1'])).map((p) => p.id), ['4']);
});

test('what a listing pays is never read when seeds are chosen', () => {
  for (const f of ['lib/catalogue-seeds.ts', 'pages/api/cron/catalogue-seeds.ts', 'pages/api/cron/catalogue-neighbours.ts']) assert.doesNotMatch(readFileSync(f, 'utf8'), /commission/i);
});

test('the sitemap read of watched pages is not cut shorter than the catalogue read', async () => {
  const limits: unknown[] = [];
  await listIndexableProductPages(14, 12345, async (s: TemplateStringsArray, ...v: unknown[]) => {
    if (s[s.length - 2]?.endsWith('LIMIT ')) limits.push(v[v.length - 1]);
    return [];
  });
  assert.deepEqual(limits, [12345, 12345]);
});

test('a neighbour search is the first words of the clicked title that carry meaning', () => {
  assert.equal(neighbourQuery('2026 New Portable Mini Projector 4K WiFi Bluetooth Home Theater'), 'portable mini projector wifi bluetooth');
  assert.equal(neighbourQuery('100 pcs'), null);
  assert.equal(neighbourQuery(''), null);
});

test('neighbours are like the clicked product, sold before, new to the region, and the product itself is skipped', () => {
  const source = { id: 's', title: 'Portable Mini Projector WiFi Bluetooth Home Theater' };
  const found = [
    { id: 's', title: source.title, volume: 9000, rating: 97 },
    { id: 'a', title: 'Mini Projector Portable WiFi 6 Bluetooth 5.0 Home Theater', volume: 3000, rating: 96 },
    { id: 'b', title: 'Projector Screen 100 Inch Foldable', volume: 5000, rating: 96 },
    { id: 'c', title: 'Portable Projector Mini WiFi Bluetooth Home Theater Outdoor', volume: 20, rating: 96 },
    { id: 'd', title: 'Portable Mini Projector WiFi Bluetooth Home Cinema Android', volume: 1500, rating: 95 },
  ];
  assert.deepEqual(chooseNeighbours(found, source, new Set()).map((p) => p.id), ['a', 'd']);
  assert.deepEqual(chooseNeighbours(found, source, new Set(['a'])).map((p) => p.id), ['d']);
});

test('the most-clicked pages of each seeded region are the sources, and unseeded regions are left out', () => {
  const rows = [
    { region: 'fr', id: '1', title: 'Robe femme', clicks: 2 },
    { region: 'fr', id: '2', title: 'Lampe LED', clicks: 9 },
    { region: 'il', id: '3', title: 'Human hair wig', clicks: 4 },
    { region: 'jp', id: '4', title: 'Desk robot', clicks: 50 },
    { region: 'fr', id: '5', title: '', clicks: 30 },
  ];
  const got = topClickedSources(rows);
  assert.deepEqual(got.get('fr')!.map((s) => s.id), ['2', '1']);
  assert.deepEqual(got.get('il')!.map((s) => s.id), ['3']);
  assert.equal(got.has('jp'), false);
  const many = Array.from({ length: 20 }, (_, i) => ({ region: 'eu', id: String(i), title: 'x y', clicks: i }));
  assert.equal(topClickedSources(many).get('eu')!.length, NEIGHBOUR_SOURCES);
});
