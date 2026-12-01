import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listCataloguePages } from '../lib/feed-store';

test('catalogue pages map rows, and a failing database lists nothing instead of throwing', async () => {
  const sql = async (s: TemplateStringsArray) =>
    s.join('').includes('SELECT product_id, region') ? [{ product_id: '1', region: 'de', image_url: 'https://i/x.jpg', updated_at: '2026-12-01T03:00:00Z' }] : [];
  assert.deepEqual(await listCataloguePages(14, 10, sql), [{ region: 'de', productId: '1', imageUrl: 'https://i/x.jpg', seenOn: '2026-12-01' }]);
  const down = async (s: TemplateStringsArray) => { if (s.join('').includes('SELECT')) throw new Error('down'); return []; };
  assert.deepEqual(await listCataloguePages(14, 10, down), []);
});
