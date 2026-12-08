import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startingFrom, isStarting } from '../lib/trend-signals';
import { rssSignals, rssStarting, TRENDING_RSS } from '../lib/google-trends';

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

test('the trends feed is the public RSS URL, never the explore API', () => {
  assert.equal(TRENDING_RSS('IL'), 'https://trends.google.com/trending/rss?geo=IL');
  assert.ok(!/\/trends\/api\//.test(TRENDING_RSS('US')));
});

test('a feed entry gives a reading to each keyword whose words it contains', () => {
  const items = [{ term: 'best heated vest', traffic: 2000 }, { term: 'heated vest men', traffic: 500 }, { term: 'taylor swift', traffic: 50000 }];
  const out = rssSignals('US', items, ['heated vest', 'Heated Vest', 'vest heated gloves', 'squishy'], []);
  assert.deepEqual(out, [{ geo: 'US', keyword: 'heated vest', level: 0.2, growth: 2 }]);
});

test('growth compares with the highest earlier level of the same country and keyword', () => {
  const history = [
    { geo: 'US', keyword: 'heated vest', level: 0.05, growth: 2 },
    { geo: 'US', keyword: 'heated vest', level: 0.1, growth: 2 },
    { geo: 'GB', keyword: 'heated vest', level: 1, growth: 2 },
  ];
  const [r] = rssSignals('US', [{ term: 'heated vest', traffic: 2000 }], ['heated vest'], history);
  assert.equal(r.growth, 2);
  assert.equal(r.level, 0.2);
});

test('starting means first in the feed after at least two days without it', () => {
  const s = { geo: 'US', keyword: 'labubu', level: 0.1, growth: 2 };
  const h = (seenOn: string, geo = 'US') => ({ ...s, geo, seenOn });
  assert.equal(rssStarting(s, [], '2026-12-10'), true);
  assert.equal(rssStarting(s, [h('2026-12-09')], '2026-12-10'), false, 'in the feed yesterday');
  assert.equal(rssStarting(s, [h('2026-12-08')], '2026-12-10'), false, 'one day gap');
  assert.equal(rssStarting(s, [h('2026-12-06')], '2026-12-10'), true);
  assert.equal(rssStarting(s, [h('2026-12-09', 'GB')], '2026-12-10'), true, 'other countries do not count');
});
