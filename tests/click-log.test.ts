import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClick, recordClick } from '../lib/click-log';
import { countsAsOffsiteClick, fromOurPage, personFollowedLink } from '../lib/offsite-click';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test('a noreferrer buy link from our page is not counted a second time by the redirect', () => {
  const host = 'www.tryshopli.com';
  assert.equal(fromOurPage({ host, 'sec-fetch-site': 'same-origin' }), true);
  assert.equal(fromOurPage({ host, referer: `https://${host}/il/product/1` }), true);
  for (const h of [{ host }, { host, 'sec-fetch-site': 'none' }, { host, 'sec-fetch-site': 'cross-site', referer: 'https://t.me/x' }, { host, referer: 'junk' }]) {
    assert.equal(fromOurPage(h), false, JSON.stringify(h));
  }
});

test('the redirect counts a person opening a buy link, not a script that sends a browser user agent', () => {
  // A person clicking a shared link in another app or site, or opening one they pasted.
  assert.equal(personFollowedLink({ 'sec-fetch-mode': 'navigate', 'sec-fetch-user': '?1' }), true);
  assert.equal(personFollowedLink({ 'sec-fetch-mode': 'navigate', referer: 'https://www.reddit.com/' }), true);
  // No Fetch Metadata at all: an HTTP client or link checker, whatever user agent it claims.
  assert.equal(personFollowedLink({}), false);
  assert.equal(personFollowedLink({ referer: 'https://www.reddit.com/' }), false);
  // A headless browser loading hrefs it scraped: a navigation with no click and no page behind it.
  assert.equal(personFollowedLink({ 'sec-fetch-mode': 'navigate' }), false);
  // Prefetches and non-navigation fetches.
  assert.equal(personFollowedLink({ 'sec-fetch-mode': 'navigate', 'sec-fetch-user': '?1', 'sec-purpose': 'prefetch' }), false);
  assert.equal(personFollowedLink({ 'sec-fetch-mode': 'no-cors', referer: 'https://x.com/' }), false);
});

test('assistants and agent links are counted as they are', () => {
  assert.equal(countsAsOffsiteClick({}, { agent: 'chatgpt', src: null }), true);
  assert.equal(countsAsOffsiteClick({}, { agent: null, src: 'agent' }), true);
  assert.equal(countsAsOffsiteClick({}, { agent: null, src: null }), false);
});

test('a Telegram buy link counts when a person tapped it, not when a checker followed the public post', () => {
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
  const counts = (headers: Parameters<typeof countsAsOffsiteClick>[0], ua?: string) => countsAsOffsiteClick(headers, { agent: null, src: 'telegram', ua });
  const opened = { 'sec-fetch-mode': 'navigate' };
  assert.equal(counts({ ...opened, 'sec-fetch-user': '?1' }, UA), true, 'a click that opens Chrome');
  assert.equal(counts({ ...opened, referer: 'https://t.me/' }, UA), true, 'the channel’s web page');
  assert.equal(counts(opened, IPHONE), true, 'Safari sends no click flag');
  assert.equal(counts(opened, MAC_SAFARI), true);
  assert.equal(counts(opened, UA), false, 'a desktop Chrome with no click behind it');
  assert.equal(counts({}, IPHONE), false, 'a script that claims to be a phone');
  assert.equal(counts({ ...opened, 'sec-purpose': 'prefetch' }, IPHONE), false);
  assert.equal(counts(opened), false);
});

test('a buy link copied off our pages is not a click when nothing stands behind it', () => {
  const click = { 'sec-fetch-mode': 'navigate', 'sec-fetch-user': '?1' };
  const bare = { agent: null, src: null };
  assert.equal(countsAsOffsiteClick(click, bare), false, 'opened from nowhere, click flag and all');
  assert.equal(countsAsOffsiteClick({ ...click, referer: 'https://tryshopli.com/' }, bare), false, 'claims a page of ours; that address only redirects to www');
  assert.equal(countsAsOffsiteClick({ ...click, referer: 'https://www.reddit.com/' }, bare), true, 'someone posted it on another site');
  assert.equal(countsAsOffsiteClick({ ...click, referer: 'https://nottryshopli.com/' }, bare), true);
  for (const src of ['agent', 'telegram', 'mall', 'tiktok', 'coupons']) assert.equal(countsAsOffsiteClick(click, { agent: null, src }), true, src);
  assert.equal(countsAsOffsiteClick({}, { agent: 'claude', src: null }), true);
});

test('parseClick keeps a plausible click and drops bots and junk', () => {
  const body = JSON.stringify({ product_id: '1005010155060255', path: '/il/product/1005010155060255', placement: 'pdp_sticky' });
  assert.deepEqual(parseClick(body, UA, 'IL'), { productId: '1005010155060255', path: '/il/product/1005010155060255', placement: 'pdp_sticky', country: 'IL' });
  assert.deepEqual(parseClick({ product_id: '1005010155060255', path: 'https://x', placement: '<b>' }, UA, undefined), { productId: '1005010155060255', path: '', placement: null, country: '' });
  for (const bad of ['{', {}, { product_id: 'x' }, null]) assert.equal(parseClick(bad, UA, 'IL'), null);
  assert.equal(parseClick(body, 'Googlebot/2.1', 'IL'), null);
});

test('parseClick keeps the PostHog session and visitor ids, and nothing that is not an id', () => {
  const ids = { product_id: '1005010155060255', path: '/us/product/1005010155060255', session_id: '01a24702-a8e8-7538-8fee-a93f23a0d518', distinct_id: '019fae47-af30-7ac6-bd7a-1cbe0bb76369' };
  const c = parseClick(ids, UA, 'US')!;
  assert.equal(c.sessionId, ids.session_id);
  assert.equal(c.distinctId, ids.distinct_id);
  const junk = parseClick({ ...ids, session_id: '<script>', distinct_id: 'x'.repeat(200) }, UA, 'US')!;
  assert.equal('sessionId' in junk, false);
  assert.equal('distinctId' in junk, false);
});

test('a failing click write never throws', async () => {
  await recordClick({ productId: '1', path: '', placement: null, country: '' }, async () => { throw new Error('down'); });
});
