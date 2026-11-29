import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonalGuides } from '../lib/home-props';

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
