import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landingPhrases, landingTypes, listingsNaming, listingTypeContent, looksLikeProduct, parseTrendingRss, trendingTerm } from '../lib/trending-now';
import { askProductTypes, completeAnswers } from '../lib/name-types';

const RSS = `<rss><channel><title>Daily Search Trends</title>
<item><title>i&apos;m a celeb</title><ht:approx_traffic>2,000+</ht:approx_traffic></item>
<item><title>gta6 pc</title><ht:approx_traffic>200+</ht:approx_traffic><ht:news_item><ht:news_item_title>GTA 6 on PC</ht:news_item_title></ht:news_item></item>
</channel></rss>`;

test('the feed yields item titles and traffic, never the channel or news titles', () => {
  assert.deepEqual(parseTrendingRss(RSS), [{ term: "i'm a celeb", traffic: 2000 }, { term: 'gta6 pc', traffic: 200 }]);
});

test('news and people need listings that name them, which fuzzy search does not give', () => {
  const fuzzy = [{ title: 'Seahawks Fan Hat' }, { title: 'Football Schedule Magnet' }, { title: 'Sports Cap Unisex' }];
  for (const term of ['seahawks schedule', 'emmy rossum', 'chris murphy', 'rebecca mir']) {
    assert.ok(looksLikeProduct(term, new Set()), term);
    assert.equal(listingsNaming(term, fuzzy), 0, term);
  }
  const named = [{ title: 'Labubu Plush Keychain' }, { title: 'Original LABUBU blind box' }, { title: 'Labubu Macaron Doll' }, { title: 'Pop Mart figure' }];
  assert.equal(listingsNaming('labubu', named), 3);
  assert.equal(looksLikeProduct('labubu', new Set(['labubu'])), false);
});

test('one-word feed entries are dropped: listings carry names like g20 and meta', () => {
  for (const term of ['g20', 'meta', 'nvda', 'senegal']) assert.equal(trendingTerm(term, new Set()), false, term);
  assert.equal(trendingTerm('gta6 pc', new Set()), true);
});

test('landing phrases need two products and cover each cluster once', () => {
  const phrases = landingPhrases([
    { id: '1', title: 'Deep Wave 13x6 Lace Front Human Hair Wigs' },
    { id: '2', title: '613 Lace Front Wig Human Hair Body Wave' },
    { id: '3', title: '9 Zones Heated Vest Men Women' },
    { id: '4', title: 'USB Heated Vest 27 Areas' },
    { id: '5', title: '30*60cm Electric Heating Pad' },
  ]);
  assert.deepEqual(phrases, ['heated vest', 'human hair']);
});

test('landing types need two products and go only to the geos that landed', () => {
  const p = (id: string, region: string, type: string) => ({ id, region, title: `${type} ${id}`, type });
  const types = landingTypes([
    p('1', 'eu', 'ai voice robot'),
    p('2', 'eu', 'ai voice robot'),
    p('3', 'us', 'ai voice robot'),
    p('4', 'fr', 'heated vest'),
    p('5', 'es', 'heated vest'),
    p('6', 'uk', 'cable organizer'),
    p('7', 'uk', ''),
    p('8', 'ru', 'nose trimmer'),
    p('9', 'ru', 'nose trimmer'),
  ]);
  assert.deepEqual(types.map(({ type, geos }) => ({ type, geos })), [
    { type: 'ai voice robot', geos: ['EU', 'US'] },
    { type: 'heated vest', geos: ['ES', 'FR'] },
  ]);
});

test('one busy region does not use up the other regions’ landing keywords', () => {
  const busy = ['a', 'b', 'c'].flatMap((t) => [1, 2, 3].map((n) => ({ id: `${t}${n}`, region: 'eu', title: t, type: `type ${t}` })));
  const quiet = [1, 2].map((n) => ({ id: `q${n}`, region: 'uk', title: 'q', type: 'type q' }));
  const types = landingTypes([...busy, ...quiet], 2);
  assert.deepEqual(types.map((t) => [t.type, t.geos]), [['type a', ['EU']], ['type b', ['EU']], ['type q', ['GB']]]);
});

test('a naming reply with a missing or malformed answer is no reply, not "no products"', () => {
  assert.deepEqual(completeAnswers('```json\n{"1": "Heated Gloves", "2": ""}\n```', 2), ['heated gloves', '']);
  assert.deepEqual(completeAnswers('["heated gloves", ""]', 2), ['heated gloves', '']);
  assert.equal(completeAnswers('{"1": "heated gloves"}', 2), null);
  assert.equal(completeAnswers('["heated gloves"]', 2), null);
  assert.equal(completeAnswers('{"1": "heated gl', 1), null);
  assert.equal(completeAnswers('', 1), null);
});

const gateway = (answers: Array<{ status: number; text?: string }>) => {
  const asked: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_url: string, init: any) => {
    asked.push(JSON.parse(init.body).model);
    const a = answers[asked.length - 1];
    return new Response(JSON.stringify(a.text ? { choices: [{ message: { content: a.text } }] } : { error: { message: 'rate limited' } }), { status: a.status });
  }) as any;
  return { asked, restore: () => { globalThis.fetch = real; } };
};

test('a rate-limited or short model answer moves to the next model', async () => {
  const g = gateway([{ status: 429 }, { status: 200, text: '{"1": "heated gloves"}' }, { status: 200, text: '{"1": "heated gloves", "2": "lace front wig"}' }]);
  try {
    assert.deepEqual(await askProductTypes(listingTypeContent(['a', 'b']), 2, 'k'), ['heated gloves', 'lace front wig']);
    assert.equal(new Set(g.asked).size, 3);
  } finally {
    g.restore();
  }
});

test('models that hang share one time budget', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = ((_url: string, init: any) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('timeout'))))) as any;
  const started = Date.now();
  // AbortSignal.timeout does not keep the process alive on its own.
  const alive = setInterval(() => undefined, 50);
  try {
    await assert.rejects(askProductTypes(listingTypeContent(['a']), 1, 'k', { attemptMs: 1100, budgetMs: 1500 }), /out of time/);
    assert.ok(Date.now() - started < 2500);
  } finally {
    clearInterval(alive);
    globalThis.fetch = real;
  }
});

test('when every model fails the naming call throws', async () => {
  const g = gateway([{ status: 429 }, { status: 429 }, { status: 500 }]);
  try {
    await assert.rejects(askProductTypes(listingTypeContent(['a']), 1, 'k'), /naming failed/);
  } finally {
    g.restore();
  }
});
