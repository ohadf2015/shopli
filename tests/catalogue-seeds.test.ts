import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseSeeds, isHumanHair } from '../lib/catalogue-seeds';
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
  for (const f of ['lib/catalogue-seeds.ts', 'pages/api/cron/catalogue-seeds.ts']) assert.doesNotMatch(readFileSync(f, 'utf8'), /commission/i);
});

test('the sitemap read of watched pages is not cut shorter than the catalogue read', async () => {
  const limits: unknown[] = [];
  await listIndexableProductPages(14, 12345, async (s: TemplateStringsArray, ...v: unknown[]) => {
    if (s[s.length - 2]?.endsWith('LIMIT ')) limits.push(v[v.length - 1]);
    return [];
  });
  assert.deepEqual(limits, [12345, 12345]);
});
