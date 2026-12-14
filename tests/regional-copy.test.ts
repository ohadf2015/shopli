import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localCurrency, REGIONS } from '../lib/regions';
import { COLLECTION_CONTENT, guideCopy, promisedBudget } from '../lib/collection-content';
import { getComparison } from '../lib/comparisons';
import { getFeaturedCollections } from '../lib/collections';

test('English euro thresholds show the reader region symbol', () => {
  assert.equal(localCurrency('Gadgets Under €10', 'us'), 'Gadgets Under $10');
  assert.equal(localCurrency('under 25€ each', 'uk'), 'under £25 each');
  assert.equal(localCurrency('Gadgets Under €10', 'eu'), 'Gadgets Under €10');
  assert.equal(localCurrency('בפחות מ-₪40', 'il'), 'בפחות מ-₪40');
});

test('Halloween is not featured after October', () => {
  for (const region of ['us', 'uk', 'eu']) {
    const slugs = getFeaturedCollections(region, 10, new Date('2026-11-28')).map((c) => c.slug);
    assert.ok(!slugs.includes('halloween'), region);
  }
  assert.ok(getFeaturedCollections('us', 10, new Date('2026-10-15')).some((c) => c.slug === 'halloween'));
});

test('localCurrency keeps the amount when the local symbol is $', async () => {
  const { localCurrency } = await import('../lib/regions');
  assert.equal(localCurrency('about €4-8', 'us'), 'about $4-8');
  assert.equal(localCurrency('under 30€', 'us'), 'under $30');
  assert.equal(localCurrency('about €4-8', 'uk'), 'about £4-8');
});

test('guides and comparisons quote no euros outside the euro regions', () => {
  for (const [region, cfg] of Object.entries(REGIONS).filter(([, c]) => c.currency !== 'EUR')) {
    const copy = (r: Record<string, string>) => guideCopy(r, cfg.lang, region);
    for (const c of Object.values(COLLECTION_CONTENT)) {
      for (const r of [c.metaTitle, c.metaDesc, c.h1, c.intro, ...c.sections.flatMap((s) => [s.heading, s.body]), ...c.faq.flatMap((f) => [f.q, f.a])]) {
        assert.ok(!copy(r).includes('€'), `${region}: ${copy(r)}`);
      }
    }
    const plug = getComparison('smart-plug-vs-smart-bulb')!;
    const own = (plug.product1 as any).localized?.[cfg.lang]?.pros ?? plug.product1.pros;
    for (const line of [...own.map((en: string) => ({ en })), plug.verdict]) assert.ok(!copy(line).includes('€'), `${region}: ${copy(line)}`);
  }
  assert.equal(guideCopy({ en: 'kits (€10-20) under €30' }, 'ru', 'ru'), 'kits (₪40-80) under ₪120');
});

test('the budget a guide promises is read from its own title in every region', () => {
  for (const [region, cfg] of Object.entries(REGIONS)) {
    const budget = (slug: string) => promisedBudget(guideCopy(COLLECTION_CONTENT[slug].h1, cfg.lang, region), guideCopy(COLLECTION_CONTENT[slug].metaTitle, cfg.lang, region));
    assert.equal(budget('home-bar'), cfg.currency === 'ILS' ? 120 : 30, region);
    assert.equal(budget('wireless-audio'), cfg.currency === 'ILS' ? 200 : 50, region);
    assert.equal(budget('phone-accessories'), null, region);
  }
});
