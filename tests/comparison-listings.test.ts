import test from 'node:test';
import assert from 'node:assert/strict';
import { comparisonServes, comparisons, getComparison } from '../lib/comparisons';
import { headlineListing } from '../lib/compare-pick';
import { prewarmPaths } from '../lib/prewarm';
import { REGIONS } from '../lib/regions';

const bound = comparisons.filter((c) => c.listings);
const wig = getComparison('lace-front-wig-13x4-vs-13x6')!;

test('a comparison bound to listings is served only where it has them; the rest are served everywhere', () => {
  assert.ok(comparisonServes(wig, 'eu'));
  assert.ok(!comparisonServes(wig, 'il'));
  for (const c of comparisons.filter((x) => !x.listings)) {
    for (const region of Object.keys(REGIONS)) assert.ok(comparisonServes(c, region), `${c.slug} ${region}`);
  }
});

test('prewarm never requests a comparison its region does not serve', () => {
  assert.ok(!prewarmPaths().some((p) => p.endsWith(`/compare/${wig.slug}`)));
  assert.ok(prewarmPaths().includes('/il/compare/htc-ne79-translator-earbuds-listings'));
});

test('bound listings are two different ids, and all copy exists in every language its regions read', () => {
  for (const c of bound) {
    for (const [region, pair] of Object.entries(c.listings!)) {
      const at = `${c.slug} ${region}`;
      assert.ok(pair.every((id) => /^\d{12,20}$/.test(id)) && pair[0] !== pair[1], at);
      const lang = REGIONS[region as keyof typeof REGIONS].lang;
      for (const field of [c.title, c.metaDesc, c.intro, c.verdict, ...c.faq.flatMap((f) => [f.q, f.a])]) assert.ok(field[lang], `${at} ${lang}`);
      if (lang !== 'en') {
        for (const side of [c.product1, c.product2]) {
          const l = side.localized?.[lang];
          assert.ok(l && l.pros.length === side.pros.length && l.cons.length === side.cons.length, `${at} ${side.name}`);
        }
      }
    }
  }
});

test('a bound side leads with its own listing even when the side name is not in the title', () => {
  const item = { id: '1005012258457853', title: 'HTC NE79 TWS Bluetooth 6.0 Earphones', price: '9.72' };
  assert.equal(headlineListing([item], null)?.id, item.id);
  assert.equal(headlineListing([item], ['NE79, listing with more colours']), null);
  assert.equal(headlineListing([], null), null);
});
