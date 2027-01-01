import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attentionFor, padDays } from '../lib/admin-overview';

const NOW = Date.parse('2027-01-01T12:00:00Z');

test('a day nobody clicked is a zero, and the list ends today', () => {
  assert.deepEqual(padDays([{ day: '2026-12-30', n: '4' }, { day: '2026-11-01', n: '9' }], 3, NOW), [
    { day: '2026-12-30', clicks: 4 },
    { day: '2026-12-31', clicks: 0 },
    { day: '2027-01-01', clicks: 0 },
  ]);
});

test('a late, failed or missing order sync is said out loud', () => {
  const ago = (h: number) => new Date(NOW - h * 3600000).toISOString();
  assert.deepEqual(attentionFor({ lastRun: { ok: true }, lastOkAt: ago(1) }, NOW), []);
  assert.match(attentionFor({ lastRun: { ok: false }, lastOkAt: ago(2) }, NOW)[0], /newest .* failed/);
  assert.match(attentionFor({ lastRun: { ok: false }, lastOkAt: ago(9) }, NOW)[0], /last worked at 2027-01-01 03:00 UTC/);
  assert.match(attentionFor({ lastRun: null, lastOkAt: null }, NOW)[0], /never finished/);
});
