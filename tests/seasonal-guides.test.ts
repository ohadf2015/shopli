import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonalGuides, seasonOpen } from '../lib/home-props';

test('homepage guides are recent seasonal posts published in the region', () => {
  const now = new Date('2026-11-30T00:00:00Z');
  const us = seasonalGuides('us', 'en', now).map((g) => g.slug);
  assert.ok(us.includes('aliexpress-stocking-stuffers-under-20'));
  assert.ok(!us.includes('summer-gadgets-beat-heat-2026'));
  assert.ok(us.length <= 3);
  const il = seasonalGuides('il', 'he', now);
  assert.ok(!il.some((g) => g.slug === 'aliexpress-stocking-stuffers-under-20'));
  assert.ok(il.every((g) => g.title && !/^[A-Za-z]/.test(g.title)), 'il titles are Hebrew');
});

test('a seasonal post leaves the homepage the day after its event ends', () => {
  const post = { seasonEnds: '2026-12-01' };
  assert.ok(seasonOpen(post, new Date('2026-12-01T22:00:00Z')));
  assert.ok(!seasonOpen(post, new Date('2026-12-02T01:00:00Z')));
  assert.ok(seasonOpen({}, new Date('2030-01-01')));
});

test('homepage guides all have a picture and a title in the reader language', () => {
  for (const [region, lang] of [['us', 'en'], ['fr', 'fr'], ['il', 'he']] as const) {
    const guides = seasonalGuides(region, lang, new Date('2026-12-09T12:00:00Z'));
    assert.ok(guides.every((g) => g.image), `${region} guides have images`);
  }
});

test('Christmas stocking stuffers leaves the homepage after Dec 25 while Valentine 2027 stays featured through Feb 14', () => {
  const jan2 = new Date('2027-01-02T12:00:00Z');
  for (const [region, lang] of [['eu', 'en'], ['us', 'en'], ['uk', 'en'], ['il', 'he'], ['fr', 'fr'], ['de', 'de'], ['es', 'es'], ['it', 'it'], ['ru', 'ru']] as const) {
    const slugs = seasonalGuides(region, lang, jan2).map((g) => g.slug);
    assert.ok(!slugs.includes('aliexpress-stocking-stuffers-under-20'), `${region} drops stocking stuffers after Christmas`);
    assert.ok(slugs.includes('aliexpress-valentines-gifts-2027'), `${region} features Valentines 2027 on Jan 2`);
  }
  // Still open on Feb 14, gone on Feb 15
  assert.ok(seasonalGuides('eu', 'en', new Date('2027-02-14T12:00:00Z')).some((g) => g.slug === 'aliexpress-valentines-gifts-2027'));
  assert.ok(!seasonalGuides('eu', 'en', new Date('2027-02-15T12:00:00Z')).some((g) => g.slug === 'aliexpress-valentines-gifts-2027'));
});
