import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fastestRisers } from '../lib/trending-pages';

test('risers map rows to units per day for the region asked', async () => {
  const sql = async () => [{ product_id: 'a', sold: '400', span: 4 }];
  assert.deepEqual(await fastestRisers(sql, 'il'), [{ id: 'a', region: 'il', sold: 400, spanDays: 4, perDay: 100 }]);
});
