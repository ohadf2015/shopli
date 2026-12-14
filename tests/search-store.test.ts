import assert from 'node:assert/strict';
import test from 'node:test';
import { storeBuyHref } from '../lib/out-link';
import { SEARCH_BOX_COPY } from '../lib/search-copy';
import { offerQuery, searchStoreOffers } from '../lib/store-search';

const row = (offer_id: string, title: string, price = '12.49') => ({
  store: 'shein',
  offer_id,
  title,
  price,
  currency: 'USD',
  image_url: '',
  category: 'Women',
  read_at: new Date(),
});

/** Answers each statement in turn and keeps what was asked. */
function fakeSql(answers: Array<unknown[] | Error>) {
  const asked: Array<{ text: string; values: unknown[] }> = [];
  const sql: any = (text: TemplateStringsArray, ...values: unknown[]) => ({ text: text.join('?'), values });
  sql.transaction = async (queries: Array<{ text: string; values: unknown[] }>) => {
    asked.push(...queries);
    const next = answers.shift();
    if (next instanceof Error) throw next;
    return [[], next || []];
  };
  return { sql, asked };
}

test('without a feed for the region, search never asks the database and shows nothing from Shein', async () => {
  const { sql, asked } = fakeSql([[row('1', 'SHEIN Ribbed Knit Dress')]]);
  assert.deepEqual(await searchStoreOffers('dress', 'us', 'USD', 'en', { sql, stores: [] }), []);
  assert.equal(asked.length, 0);
});

test('Shein offers keep their own title, price, name and tracked link, the garment ahead of its accessory', async () => {
  const { sql, asked } = fakeSql([[row('9', 'Dress Cover Garment Bag', '4.00'), row('1', 'SHEIN Ribbed Knit Dress'), row('2', 'SHEIN Ribbed Knit Dress')]]);
  const found = await searchStoreOffers('dress', 'us', 'USD', 'en', { sql, stores: ['shein'], limit: 4 });
  assert.deepEqual(found!.map((o) => [o.offerId, o.price, o.currency, o.storeName]), [
    ['1', 12.49, 'USD', 'Shein'],
    ['9', 4, 'USD', 'Shein'],
  ]);
  assert.match(storeBuyHref('shein', '1', 'us'), /^\/api\/go\?/);
  const query = asked[1];
  assert.ok(query.values.includes('us') && query.values.includes('USD'), 'only the region and its currency');
  assert.match(query.text, /read_at > now\(\) - interval '3 days'/);
});

test('a misspelled search asks again by spelling; a failed lookup is null, not "none"', async () => {
  const typo = fakeSql([[], [row('3', 'SHEIN Fuzzy Heated Gloves')]]);
  assert.equal((await searchStoreOffers('heatd gloves', 'us', 'USD', 'en', { sql: typo.sql, stores: ['shein'] }))![0].offerId, '3');
  assert.match(typo.asked[3].text, /<% title/);
  const down = fakeSql([new Error('statement timeout')]);
  assert.equal(await searchStoreOffers('dress', 'us', 'USD', 'en', { sql: down.sql, stores: ['shein'] }), null);
});

test('the offer query takes plurals, a half-typed last word and accents, and nothing that breaks to_tsquery', () => {
  assert.equal(offerQuery('heated gloves'), 'heated:* & glove:*');
  assert.equal(offerQuery('dr'), 'dr:*');
  assert.equal(offerQuery('Kleid für Mädchen'), 'kleid:* & (madchen:* | mädchen:*)');
  assert.equal(offerQuery("wom'n:* & !(bag"), 'womn:* & bag:*');
});

test('no language says a Shein offer is cheaper or the same item', () => {
  for (const [lang, c] of Object.entries(SEARCH_BOX_COPY)) {
    for (const s of [c.store, c.storeNote, c.storeCta]) assert.ok(s.includes('{store}'), `${lang}: ${s}`);
    assert.doesNotMatch([c.store, c.storeNote, c.storeCta].join(' '), /cheaper|%|זול|moins cher|günstiger|más barato|più economico|дешевле/i);
  }
  assert.deepEqual([...new Set(Object.values(SEARCH_BOX_COPY).map((c) => Object.keys(c).join()))].length, 1);
});
