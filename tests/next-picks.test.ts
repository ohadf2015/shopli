import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PICK_REGIONS, rankPicks, type SeenElsewhere } from '../lib/next-picks';

const row = (id: string, region: string, days: string[], title = id): SeenElsewhere => ({ id, region, days, title, imageUrl: '' });

test('a product opened in more countries comes first, then more days, then the latest', () => {
  const { total, picks } = rankPicks([
    row('a', 'eu', ['2026-12-28', '2026-12-29', '2026-12-30']),
    row('b', 'eu', ['2026-12-20', '2026-12-22'], ''), row('b', 'us', ['2026-12-22'], 'Lamp'),
    row('c', 'us', ['2026-12-31']), row('d', 'us', ['2026-12-29']),
  ], 3);
  assert.equal(total, 4);
  assert.deepEqual(picks.map((p) => p.id), ['b', 'a', 'c']);
  assert.deepEqual(picks[0], { id: 'b', title: 'Lamp', imageUrl: '', seenIn: ['eu', 'us'], days: 2, lastOn: '2026-12-22' }, 'a day in two countries is one day');
});

test('Israel is not picked for, and what a listing pays is never read', () => {
  assert.ok(!PICK_REGIONS.includes('il') && PICK_REGIONS.includes('uk'));
  for (const f of ['lib/next-picks.ts', 'pages/api/admin/next-picks.ts']) assert.doesNotMatch(readFileSync(f, 'utf8'), /commission|earning/i);
});
