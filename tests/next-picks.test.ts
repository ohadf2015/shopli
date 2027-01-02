import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isAdded, PICK_REGIONS, PICKS_PER_REGION, rankPicks, type SeenElsewhere } from '../lib/next-picks';
import { WATCH_PICKS_PER_DAY } from '../lib/trend-velocity';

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
  for (const f of ['lib/next-picks.ts', 'pages/api/admin/next-picks.ts', 'pages/api/cron/next-picks.ts']) assert.doesNotMatch(readFileSync(f, 'utf8'), /commission|earning/i);
});

test('about half the products are added, and the daily limit fits every country', () => {
  const added = Array.from({ length: 4000 }, (_, i) => String(1005000000000000 + i * 7)).filter(isAdded).length;
  assert.ok(added > 1880 && added < 2120, String(added));
  assert.equal(WATCH_PICKS_PER_DAY, PICK_REGIONS.length * PICKS_PER_REGION);
});
