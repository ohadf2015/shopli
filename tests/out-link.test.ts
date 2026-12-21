import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outHref, goTarget, isBotUserAgent, assistantAgent } from '../lib/out-link';
import { parseClick } from '../lib/click-log';

const SCLICK = 'https://s.click.aliexpress.com/e/_oABC123';

test('AliExpress links route through /api/go and back out unchanged', () => {
  const href = outHref(SCLICK);
  assert.ok(href.startsWith('/api/go?u='));
  const u = new URL(href, 'https://www.tryshopli.com').searchParams.get('u');
  assert.equal(goTarget(u), SCLICK);
});

test('non-AliExpress, http and junk links are not redirected', () => {
  for (const bad of ['https://evil.com/x', 'https://aliexpress.com.evil.com/', 'http://s.click.aliexpress.com/e/x', 'javascript:alert(1)', '', '#']) {
    assert.equal(goTarget(bad), null, bad);
  }
  assert.equal(outHref('#'), '#');
  assert.equal(outHref('/il/product/1'), '/il/product/1');
});

test('crawlers are refused, real browsers pass', () => {
  for (const ua of [undefined, '', 'Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36', 'meta-externalagent/1.1', 'python-requests/2.31', 'TelegramBot (like TwitterBot)']) {
    assert.equal(isBotUserAgent(ua), true, String(ua));
  }
  for (const ua of ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36']) {
    assert.equal(isBotUserAgent(ua), false, ua);
  }
});

test('assistants buying for a person pass the buy redirect; their crawlers do not', () => {
  const chatgptUser = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot';
  assert.equal(isBotUserAgent(chatgptUser), true, 'the crawler check alone refuses it');
  assert.equal(assistantAgent(chatgptUser), 'chatgpt');
  assert.equal(assistantAgent('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)'), 'claude');
  assert.equal(assistantAgent('Mozilla/5.0 (compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)'), 'perplexity');
  const chrome = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  assert.equal(assistantAgent(chrome, '"https://chatgpt.com"'), 'chatgpt');
  assert.equal(assistantAgent(chrome, 'https://evil.example'), null);
  assert.equal(assistantAgent(chrome, 'chatgpt.com.evil.example'), null);
  for (const crawler of ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot', 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)', 'Googlebot/2.1']) {
    assert.equal(assistantAgent(crawler), null, crawler);
  }
  assert.equal(parseClick({ product_id: '1005007168533726' }, chatgptUser, 'US'), null);
  assert.equal(parseClick({ product_id: '1005007168533726' }, chatgptUser, 'US', true)?.productId, '1005007168533726');
});

test('a tracked buy link carries the product id, so a copy opened elsewhere still names the product', async () => {
  const link = 'https://s.click.aliexpress.com/e/_oAbCdEf';
  assert.equal(outHref(link, '1005012308444855'), `/api/go?u=${encodeURIComponent(link)}&pid=1005012308444855`);
  // No id, or a bad one, leaves the link as it was.
  assert.equal(outHref(link), `/api/go?u=${encodeURIComponent(link)}`);
  assert.equal(outHref(link, 'abc'), `/api/go?u=${encodeURIComponent(link)}`);
  // An item URL already goes out by id.
  assert.equal(outHref('https://www.aliexpress.com/item/1005007001234567.html', '1005007001234567'), '/api/go?id=1005007001234567');
});

test('an offsite click records what the request says about who opened it', async () => {
  const { requestSignals, offsiteClickEvents } = await import('../lib/offsite-click');
  const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  assert.deepEqual(requestSignals({ 'sec-fetch-user': '?1' }, phone), { fetch_user: true, has_referer: false, ua_mobile: true, ua_browser: 'safari' });
  const desktop = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36';
  assert.deepEqual(requestSignals({ referer: 'https://example.org/' }, desktop), { fetch_user: false, has_referer: true, ua_mobile: false, ua_browser: 'chrome' });
  assert.equal(requestSignals({}, undefined).ua_browser, 'none');
  const ev = offsiteClickEvents({ via: 'direct', linkHost: 's.click.aliexpress.com', signals: requestSignals({ 'sec-fetch-user': '?1' }, phone) });
  assert.equal(ev.posthog.properties.fetch_user, true);
  assert.equal(ev.posthog.properties.ua_browser, 'safari');
});
