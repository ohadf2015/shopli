import './ali-env';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fetchProductReviews } from '../lib/reviews';
import { getProductReviews, getReviewCounts, getReviewsBatch } from '../lib/review-store';
import { popcornPick } from '../lib/popcorn';
import { deskRobotKind } from '../lib/desk-robot-build';
import { winterGearKind } from '../lib/winter-gear-build';
import { buildTrendBody } from '../lib/trend-page-build';
import { gatherFacts } from '../lib/trend-engine';
import { getTrendPage } from '../lib/trend-page-store';
import { pickTop } from '../lib/trend-pick';
import { blogPosts, shownPost } from '../lib/blog';
import { productMarkdown } from '../lib/product-markdown';
import { agentProduct } from '../lib/agent';

const HOST = 'feedback.aliexpress.com';
const realFetch = globalThis.fetch;
const saved = process.env.REVIEWS_FETCH;
let asked: string[] = [];

/** AliExpress answering every search with ten listings titled by the search words. */
function listings(url: string) {
  const q = new URL(url).searchParams;
  const ids = q.get('product_ids')?.split(',') ?? Array.from({ length: 10 }, (_, i) => String(1005007001230000 + i));
  const product = ids.map((id, i) => ({
    product_id: id,
    product_title: `${q.get('keywords') ?? 'popcorn pen'} ${['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliet'][i % 10]} set`,
    product_main_image_url: `https://ae01.alicdn.com/kf/${id}.jpg`,
    target_sale_price: String(20 + i),
    target_original_price: '40',
    target_sale_price_currency: q.get('target_currency') ?? 'USD',
    evaluate_rate: '97.0%',
    lastest_volume: 5000 + i,
  }));
  return { [`${(q.get('method') ?? '').replace(/\./g, '_')}_response`]: { resp_result: { resp_code: 200, result: { products: { product } } } } };
}

before(() => {
  globalThis.fetch = (async (input: any) => {
    const url = String(input?.url ?? input);
    asked.push(new URL(url).hostname);
    return Response.json(url.includes('aliexpress.com/sync') ? listings(url) : {});
  }) as typeof fetch;
});
after(() => { globalThis.fetch = realFetch; });
beforeEach(() => { asked = []; delete process.env.REVIEWS_FETCH; });
afterEach(() => { if (saved === undefined) delete process.env.REVIEWS_FETCH; else process.env.REVIEWS_FETCH = saved; });

const noRows = async () => [];
const topic: any = { topic: 'popcorn pen', region: 'us', search: null, sales: { products: 0 } };
const PATHS: Record<string, () => Promise<unknown>> = {
  'a direct read': () => fetchProductReviews('1005007001230000', 'us'),
  'product page, .md page and the Telegram job': () => getProductReviews('1005007001230000', 'il'),
  'popcorn page': () => popcornPick('us'),
  'desk robot page': () => deskRobotKind('companions', 'us'),
  'winter page': () => winterGearKind('heated-vests', 'us'),
  'trend pages job': () => buildTrendBody(noRows, { topic: 'popcorn pen', region: 'us', source: 'tiktok', dry: true }),
  'trend articles job': () => gatherFacts(noRows, topic, []),
};

for (const [name, run] of Object.entries(PATHS)) {
  test(`${name}: asks for reviews only with REVIEWS_FETCH=on`, { timeout: 60_000 }, async () => {
    await run();
    assert.ok(!asked.includes(HOST), 'switched off by default');
    process.env.REVIEWS_FETCH = 'yes';
    await run();
    assert.ok(!asked.includes(HOST), 'any other value is off too');
    process.env.REVIEWS_FETCH = 'on';
    await run();
    assert.ok(asked.includes(HOST), 'the path does reach the review call, so the checks above mean something');
  });
}

test('stored reviews are not read while the switch is off', async () => {
  assert.deepEqual(await getReviewsBatch('il', ['1005007001230000']), {});
  assert.deepEqual(await getReviewCounts('il', ['1005007001230000']), {});
});

test('the review address is in one file only', () => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  const naming = ['pages', 'components', 'lib', 'scripts', 'social', 'extension'].flatMap(walk)
    .filter((f) => /\.(tsx?|m?js)$/.test(f) && readFileSync(f, 'utf8').includes(`https://${HOST}`));
  assert.deepEqual(naming, ['lib/reviews.ts']);
});

test('a trend page stored with reviews is read back without them', async () => {
  const row = { slug: 'x', region: 'us', topic: 'x', status: 'live', created_on: '2026-12-01', live_on: '2026-12-01', refreshed_on: '2026-12-01', problems: [], body: { listings: [{ id: '1005007001230000', title: 'x', reviews: { averageStars: 4.8, ratingCount: 900, praise: 'Great' } }] } };
  const page = await getTrendPage('x', 'us', async () => [row]);
  assert.equal(page!.body.listings[0].reviews, null);
});

test('without reviews the top pick is decided by official feedback, orders and price', () => {
  const item = (id: string, price: number, rating: number, volume: number) => ({ id, price, rating, volume, reviews: null });
  assert.equal(pickTop([item('few', 10, 100, 3), item('good', 11, 97, 4000), item('fair', 9, 93, 9000), item('dear', 90, 99, 9000)])!.id, 'good');
  assert.equal(pickTop([item('low', 10, 80, 4000)]), null);
});

test('guides are shown without review digests, and the product .md without a review section', () => {
  const reviewed = blogPosts.find((p) => p.comparison?.picks.some((x) => x.reviews))!;
  assert.ok(shownPost(reviewed).comparison!.picks.every((x) => !('reviews' in x)));
  const p = agentProduct({ id: '1005007001230000', title: 'Lamp', price: 5, currency: 'USD', rating: 97, volume: 1200, imageUrl: '', affiliateLink: '' } as any, 'us');
  const md = productMarkdown('us', p, [], null);
  assert.match(md, /Positive buyer feedback: 97%/);
  assert.match(md, /Total orders: 1200/);
  assert.doesNotMatch(md, /What buyers say|★|Buyer rating|0 reviews/);
});
