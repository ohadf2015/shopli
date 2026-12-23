import test from 'node:test';
import assert from 'node:assert/strict';
import { euDutyNote } from '../lib/eu-duty';

test('the duty note shows only on EU pages, up to 150 euros, while the duty lasts', () => {
  const now = Date.parse('2026-12-23');
  assert.ok(euDutyNote('de', 'de', 20, now));
  for (const r of ['uk', 'us', 'il', 'ru']) assert.equal(euDutyNote(r, 'en', 20, now), null);
  assert.equal(euDutyNote('eu', 'en', 151, now), null);
  assert.equal(euDutyNote('eu', 'en', 20, Date.parse('2028-07-02')), null);
});
