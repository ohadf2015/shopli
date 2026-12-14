import test from 'node:test';
import assert from 'node:assert/strict';
import { MOOD_BOARDS, moodBoardLinks } from '../lib/moodboards';

test('every kit page is written in every region language', () => {
  for (const b of Object.values(MOOD_BOARDS)) {
    for (const lang of ['fr', 'de', 'es', 'it', 'ru']) {
      assert.ok(b.h1[lang] && b.intro[lang] && b.metaTitle[lang] && b.metaDesc[lang], `${b.slug} has no ${lang} copy`);
      b.items.forEach((item, i) => {
        assert.ok(item.caption[lang], `${b.slug} item ${i} has no ${lang} caption`);
        if (item.note) assert.ok(item.note[lang], `${b.slug} item ${i} has no ${lang} note`);
      });
      b.faq?.forEach((f, i) => assert.ok(f.q[lang] && f.a[lang], `${b.slug} faq ${i} has no ${lang} text`));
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

test('kit numbers are worded in the page language', async () => {
  const { kitSummary, reasonLine } = await import('../lib/mood-facts');
  const money = (n: number) => `€${n.toFixed(2)}`;
  const es = kitSummary('es', { pieces: 5, pickTotal: 26.14, cheapestTotal: 17.37, totalOrders: 12669 } as any, money);
  assert.match(es, /^5 piezas\. /);
  assert.match(es, /12\.669 pedidos/);
  assert.equal(reasonLine('es', { kinds: ['cheapest'], stars: null, orders: 0, of: 3 }), 'Nuestra primera opción es la más barata de las 3 opciones de aquí.');
});
