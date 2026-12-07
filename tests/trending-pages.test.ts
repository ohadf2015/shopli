import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fastestRisers } from '../lib/trending-pages';

test('risers rank by the median daily change, not first to last', async () => {
  const sql = async () => [
    { product_id: 'a', s: [['2026-12-01', 5800], ['2026-12-02', 5830], ['2026-12-03', 5860], ['2026-12-04', 5890], ['2026-12-05', 48400]] },
    { product_id: 'b', s: [['2026-12-01', 100], ['2026-12-02', 150], ['2026-12-03', 200], ['2026-12-04', 250]] },
    { product_id: 'c', s: [['2026-12-03', 100], ['2026-12-04', 900]] },
  ];
  assert.deepEqual(await fastestRisers(sql, 'il'), [
    { id: 'b', region: 'il', perDay: 50 },
    { id: 'a', region: 'il', perDay: 30 },
  ]);
});
