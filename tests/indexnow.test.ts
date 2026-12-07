import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickUrls, sitemapLocs } from '../lib/indexnow';

const u = (p: string) => `https://www.tryshopli.com/${p}`;

test('reads only our own locs from a sitemap', () => {
  const xml = `<urlset><url><loc>${u('a')}</loc></url><url><loc>https://other.com/x</loc></url><image:loc>${u('img.jpg')}</image:loc></urlset>`;
  assert.deepEqual(sitemapLocs(xml), [u('a')]);
});

test('new urls go first, then the longest-unsent known ones up to the cap', () => {
  const sent = new Map([[u('old'), '2026-11-01'], [u('older'), '2026-10-01'], [u('recent'), '2026-12-07']]);
  const picked = pickUrls([u('recent'), u('old'), u('new'), u('older'), u('new')], sent, 2);
  assert.deepEqual(picked, [u('new'), u('older'), u('old')]);
});

test('never more than one request can carry', () => {
  const many = Array.from({ length: 12_000 }, (_, i) => u(`p${i}`));
  assert.equal(pickUrls(many, new Map(), 1000).length, 10_000);
});
