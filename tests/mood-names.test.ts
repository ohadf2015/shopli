import test from 'node:test';
import assert from 'node:assert/strict';
import { MOOD_BOARDS, MOOD_NAMES, SEASONAL_TAGS, moodBoardLinks } from '../lib/moodboards';

test('every board the home row can show has a name in each home page language', () => {
  const yearRound = Object.values(MOOD_BOARDS).filter((b) => !b.tags.some((t) => SEASONAL_TAGS.includes(t)));
  for (const b of yearRound) {
    for (const lang of ['fr', 'de', 'es', 'it', 'ru'] as const) {
      assert.ok(MOOD_NAMES[b.slug]?.[lang], `${b.slug} has no ${lang} name`);
    }
  }
});

test('the home row uses the page language', () => {
  const day = 0;
  const es = moodBoardLinks('es', 4, day);
  const en = moodBoardLinks('en', 4, day);
  assert.deepEqual(es.map((l) => l.slug), en.map((l) => l.slug));
  es.forEach((l, i) => assert.notEqual(l.title, en[i].title));
});
