import test from 'node:test';
import assert from 'node:assert/strict';
import { getCollection, getFeaturedCollections, inSeason } from '../lib/collections';
import { DEALS_COLLECTIONS_COUNT } from '../lib/deals';

const SLUG = 'advent-and-stocking-stuffers';

test('seasonal picks stop once they cannot be used in time, every year', () => {
  for (const year of [2026, 2027]) {
    const on = (date: string) => new Date(`${year}-${date}T12:00:00Z`);
    const featured = (date: string, region = 'eu') => getFeaturedCollections(region, DEALS_COLLECTIONS_COUNT, on(date));
    const advent = (date: string) => featured(date).find((c) => c.slug === SLUG);

    assert.equal(advent('11-10')?.keywords?.[0], 'advent calendar 24 days');
    assert.equal(advent('12-05')?.keywords?.[0], 'stocking stuffers small gifts');
    assert.equal(advent('12-23'), undefined);
    assert.equal(featured('12-23').length, DEALS_COLLECTIONS_COUNT);
    assert.ok(!inSeason(getCollection(SLUG)!, on('12-23')).keywords!.some((k) => k.includes('advent')));
    assert.ok(!featured('10-25').some((c) => c.slug === 'halloween'));
  }
});
