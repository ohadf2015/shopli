import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buyerBoost, coveredBy, rankTopics, topicOf } from '../lib/trend-radar';
import { withoutTwins, checkDraft, countedThemes, parseDraft, toBlogPost, unknownNumbers, allowedNumbers, chooseListings, type ArticleDraft, type ArticleFacts } from '../lib/trend-article';
import { worthScanning } from '../lib/trend-signals';

const TOPICS = ['squishy', 'mochi squishy', 'fidget toy', 'heated vest'];

test('a title joins the most specific topic it fully contains', () => {
  assert.equal(topicOf('Kawaii Mochi Squishy Cat Stress Toy', TOPICS), 'mochi squishy');
  assert.equal(topicOf('Squishies Dumpling Set 6pcs', TOPICS), 'squishy');
  assert.equal(topicOf('Heated Vest 21 Zones', TOPICS), 'heated vest');
  assert.equal(topicOf('Vest for men', TOPICS), null);
});

test('buyer boost is smoothed and bounded', () => {
  assert.equal(buyerBoost(0, 4), 0.833);
  assert.ok(buyerBoost(4, 4) > 0.99 && buyerBoost(4, 4) < 1.01);
  assert.equal(buyerBoost(1000, 4), 1.6);
});

test('a guide in the region covers its topic, one elsewhere does not', () => {
  const cov = [{ path: '/blog/squishy-guide', keywords: ['squishy toys compared'], regions: ['uk'] }];
  assert.equal(coveredBy('squishy', 'uk', cov), '/blog/squishy-guide');
  assert.equal(coveredBy('squishy', 'us', cov), null);
});

test('topics rank by early search and sales jumps, scaled by what visitors buy', () => {
  const ranked = rankTopics({
    region: 'uk',
    topics: TOPICS,
    search: [
      { geo: 'GB', keyword: 'squishy', level: 0.4, growth: 1.1, seenOn: '2026-12-01' },
      { geo: 'GB', keyword: 'squishy', level: 0.6, growth: 2.6, starting: true, seenOn: '2026-12-04' },
      { geo: 'US', keyword: 'heated vest', level: 0.6, growth: 4, starting: true, seenOn: '2026-12-04' },
    ],
    sales: [
      { region: 'uk', productId: '1', title: 'Fidget Toy Pop Bubble', perDayNow: 20, perDayBefore: 10 },
      { region: 'uk', productId: '2', title: 'Mochi Squishy Bun', perDayNow: 3, perDayBefore: 1 },
    ],
    buyers: [
      { region: 'uk', title: 'Fidget toy spinner', clicks: 6, orders: 1 },
      { region: 'uk', title: 'Heated vest 9 zones', clicks: 1, orders: 0 },
    ],
    coverage: [],
  });
  assert.deepEqual(ranked.map((t) => t.topic), ['squishy', 'fidget toy']);
  assert.equal(ranked[0].search?.startedOn, '2026-12-04');
  assert.equal(ranked[0].action, 'write');
  assert.equal(ranked[1].buyers.orders, 1);
  assert.ok(ranked[1].buyers.boost > 1);
  assert.ok(!ranked.some((t) => t.topic === 'heated vest'), 'US search does not rank in the UK');
});

test('numbers not in the facts are caught, measured ones pass', () => {
  const allowed = new Set([4.7, 1234, 2026, 3.5]);
  assert.deepEqual(unknownNumbers('Rated 4.7 by 1,234 buyers in 2026, costs £3.50', allowed), []);
  assert.deepEqual(unknownNumbers('Over 90% of buyers', allowed), ['90']);
  assert.deepEqual(unknownNumbers('Takes 2 minutes, step 3', allowed), []);
});

const facts: ArticleFacts = {
  topic: 'squishy',
  region: 'uk',
  lang: 'en',
  measuredOn: '2026-12-05',
  search: { growth: 2.6, startedOn: '2026-12-04', country: 'GB' },
  sales: null,
  takenSlugs: ['gua-sha-face-sculpting-tools-compared'],
  listings: ['a', 'b', 'c'].map((id, i) => ({
    id,
    title: `Squishy ${id}`,
    price: 2.5 + i,
    currency: 'GBP',
    volume: 1000 * (i + 1),
    shopName: 'Store',
    reviews: {
      ratingCount: 200 + i,
      avgStars: 4.8,
      histogram: [1, 1, 5, 20, 173 + i] as [number, number, number, number, number],
      sample: [
        { id: `${id}1`, stars: 5, text: 'So soft and slow rising, my kids love it' },
        { id: `${id}2`, stars: 5, text: 'Soft and cute, arrived fast' },
        { id: `${id}3`, stars: 2, text: 'Strong smell when opened' },
      ],
    },
  })),
};

const long = (s: string) => `${s} `.repeat(30).trim();

const draft = (): ArticleDraft => ({
  slug: 'squishy-toys-compared',
  title: 'Squishy toys compared: which ones are worth it',
  metaDesc: 'We compared three squishy toys on AliExpress by price, ratings and what buyers wrote, and say who should skip them.',
  intro: long('Squishies are back. Searches in the UK started rising on 4 December.'),
  sections: [1, 2, 3].map((n) => ({ heading: `Part ${n}`, body: long('Buyers praise the slow rise and complain about the smell.') })),
  faq: [1, 2, 3].map(() => ({ q: 'Are squishies safe for toddlers?', a: 'Small pieces can come off, so keep them away from children under three.' })),
  keywords: ['squishy'],
  specLabels: ['Type', 'Size'],
  picks: ['a', 'b', 'c'].map((id) => ({
    productId: id,
    label: `Squishy ${id}`,
    badge: 'Softest',
    verdict: 'A soft, slow squishy for the price of a coffee.',
    specs: ['Foam', 'Small'],
    praise: [{ text: 'Soft', reviewIds: [`${id}1`, `${id}2`, 'made-up'] }],
    complaints: [{ text: 'Smell', reviewIds: [`${id}3`] }],
    quote: { reviewId: `${id}1`, text: 'my kids love it' },
  })),
});

test('a sound draft passes the gate', () => {
  const r = checkDraft(draft(), facts);
  assert.deepEqual(r.problems, []);
});

test('two sellers of one product, seen by their shared reviews, count once', () => {
  const l = (id: string, avgStars: number, texts: string[]) => ({ id, reviews: { ratingCount: 10, avgStars, sample: texts.map((text, i) => ({ id: id + i, stars: 5, text })) } });
  const a = ['Warms up fast and the cloth is soft.', 'The plug needed an adapter but it works well.', 'Good'];
  const kept = withoutTwins([l('1', 4.7, a), l('2', 4.9, a), l('3', 4.8, ['Good', 'Nice thick mat for the car in winter.'])]);
  assert.deepEqual(kept.map((x) => x.id), ['2', '3']);
});

test('the gate stops a draft that talks about our measurements', () => {
  const d = draft();
  d.intro += ' We have no daily price readings for this listing.';
  assert.match(checkDraft(d, facts).problems.join(' | '), /talks about our measurements/);
});

test('the gate stops invented numbers, unchecked claims, other shops and fake quotes', () => {
  const d = draft();
  d.intro += ' Over 90% of parents agree they are non-toxic, and cheaper than on Amazon.';
  d.picks[0].quote = { reviewId: 'a2', text: 'best toy ever made' };
  d.slug = 'gua-sha-face-sculpting-tools-compared';
  const p = checkDraft(d, facts).problems.join(' | ');
  assert.match(p, /numbers not in the measurements: 90/);
  assert.match(p, /non\[- \]\?toxic/);
  assert.match(p, /names another shop/);
  assert.match(p, /not a buyer's own words/);
  assert.match(p, /already a guide/);
});

test('the gate stops a thin draft and one in the wrong language', () => {
  const d = draft();
  d.sections = d.sections.slice(0, 1);
  d.faq = [];
  const p = checkDraft(d, { ...facts, lang: 'he' }).problems.join(' | ');
  assert.match(p, /1 sections, need 3/);
  assert.match(p, /0 questions/);
  assert.match(p, /not written in Hebrew/);
});

test('theme counts come from real reviews, and a single mention is dropped', () => {
  const t = countedThemes(draft().picks[0].praise, facts.listings[0].reviews!.sample, 'en');
  assert.deepEqual(t, [{ en: 'Soft (2 of 3)' }]);
  assert.deepEqual(countedThemes(draft().picks[0].complaints, facts.listings[0].reviews!.sample, 'en'), []);
});

test('the published guide takes prices and star counts from the measurements', () => {
  const post = toBlogPost(draft(), facts, '2026-12-05');
  assert.deepEqual(post.regions, ['uk']);
  assert.equal(post.comparison!.picks[0].price.en, '£2.50, 5 Dec');
  assert.deepEqual(post.comparison!.picks[1].reviews.histogram, [1, 1, 5, 20, 174]);
  assert.equal(post.comparison!.picks[0].reviews.positive, 2);
  assert.equal(post.relatedProducts[0].productId, 'a');
});

test('allowed numbers include prices, orders in thousands and the search rise', () => {
  const a = allowedNumbers(facts);
  for (const n of [2.5, 3.5, 2000, 2, 160, 2.6, 4, 2026]) assert.ok(a.has(n), String(n));
});

test('a model reply is read from its first JSON object and the slug cleaned', () => {
  const d = parseDraft('Here it is:\n{"slug":"Squishy Toys: Compared!","title":"x"}\nDone.');
  assert.equal(d?.slug, 'squishy-toys-compared');
  assert.equal(parseDraft('no json'), null);
});

test('listings: most ordered first, one per near-identical title', () => {
  const l = chooseListings([
    { id: '1', title: 'Mochi squishy cat toy pink', volume: 10, rating: 95, price: 2 },
    { id: '2', title: 'Mochi squishy cat toy pink big', volume: 50, rating: 95, price: 2 },
    { id: '3', title: 'Dumpling squishy', volume: 30, rating: 95, price: 2 },
  ]);
  assert.deepEqual(l.map((x) => x.id), ['2', '3']);
});

test('only shopping phrases rising 3x or more are added to the scan', () => {
  const known = new Set(['squishy']);
  assert.equal(worthScanning('dumpling squishy', Infinity, known), true);
  assert.equal(worthScanning('squishy', Infinity, known), false);
  assert.equal(worthScanning('labubu net worth', 900, known), false);
  assert.equal(worthScanning('needoh', 150, known), false);
  assert.equal(worthScanning('best christmas gifts 2026', 900, known), false);
});

test('a keyword taken off the list stops ranking on its old search readings', () => {
  const search = [{ geo: 'US', keyword: 'jack black', level: 1, growth: 2, starting: true, seenOn: '2026-12-12' }];
  const rank = (topics: string[]) => rankTopics({ region: 'us', topics, search, sales: [], buyers: [], coverage: [] }).map((t) => t.topic);
  assert.deepEqual(rank(['jack black']), ['jack black']);
  assert.deepEqual(rank(TOPICS), []);
});
