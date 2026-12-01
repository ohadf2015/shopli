import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startingFrom, isStarting } from '../lib/trend-signals';
import { readSeries } from '../lib/google-trends';

const t = (keyword: string, growth: number, level = 0.2) => ({ geo: 'US', keyword, level, growth });

test('a keyword is starting only when it jumps after flat days', () => {
  assert.equal(isStarting(t('squishy', 2.4), [{ growth: 1.0 }, { growth: 1.1 }]), true);
  assert.equal(isStarting(t('squishy', 2.4), [{ growth: 1.0 }, { growth: 2.0 }]), false, 'already rising yesterday');
  assert.equal(isStarting(t('squishy', 2.4), [{ growth: 1.0 }]), false, 'no baseline yet');
  assert.equal(isStarting(t('squishy', 1.4), [{ growth: 1 }, { growth: 1 }]), false, 'too small');
  assert.equal(isStarting(t('squishy', 3, 0.01), [{ growth: 1 }, { growth: 1 }]), false, 'noise-level searches');
});

test('history is matched per country and keyword', () => {
  const out = startingFrom([t('a', 2.5), t('b', 2.5)], [{ geo: 'US', keyword: 'a', level: 1, growth: 1 }, { geo: 'US', keyword: 'a', level: 1, growth: 1 }, { geo: 'US', keyword: 'b', level: 1, growth: 2 }, { geo: 'US', keyword: 'b', level: 1, growth: 1 }]);
  assert.deepEqual(out.map((s) => s.keyword), ['a']);
});

test('series reading compares the last two days with the earlier weeks against the anchor', () => {
  const pts = [...Array(10).fill(10), 40, 40].map((v) => ({ value: [v, 20] }));
  const [r] = readSeries(pts, ['x'], 'anchor');
  assert.equal(r.growth, 3.73);
  assert.equal(r.level, 1.25);
});
