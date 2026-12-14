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
