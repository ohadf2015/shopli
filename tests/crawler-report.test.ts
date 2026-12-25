import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { NextRequest, type NextFetchEvent } from 'next/server';
import { middleware } from '../middleware';
import { tagged } from '../lib/call-source';
import { skipPrefetchForCrawlers } from '../lib/crawler-prefetch';

const OAI = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)';
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const realFetch = globalThis.fetch;
let sent: Array<{ path: string; status?: number; ip?: string }> = [];
beforeEach(() => {
  sent = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (!String(url).endsWith('/api/bot-hit')) return realFetch(url, init);
    sent.push(JSON.parse(String(init?.body)));
    return new Response('{}');
  }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; });

test('middleware reports a page a crawler asked for, a link it followed included, but not pages loaded ahead', () => {
  const visit = (headers: Record<string, string>) =>
    middleware(new NextRequest('https://www.tryshopli.com/eu/trending?a=1', { headers }), { waitUntil: () => {} } as unknown as NextFetchEvent);
  visit({ 'user-agent': OAI, 'x-real-ip': '1.2.3.4' });
  visit({ 'user-agent': OAI, 'x-nextjs-data': '1', 'x-real-ip': '5.6.7.8' });
  visit({ 'user-agent': OAI, 'x-nextjs-data': '1', purpose: 'prefetch' });
  visit({ 'user-agent': OAI, 'x-nextjs-data': '1', 'x-middleware-prefetch': '1' });
  visit({ 'user-agent': CHROME });
  assert.deepEqual(sent.map((s) => [s.path, s.status, s.ip]), ['1.2.3.4', '5.6.7.8'].map((ip) => ['/eu/trending', undefined, ip]));
});

async function servedWith(status: number, headers: Record<string, string>): Promise<void> {
  const page = tagged('pdp', async (_ctx: unknown) => ({ props: {} }));
  const server = createServer(async (req, res) => {
    await page({ req, res, resolvedUrl: '/eu/product/1?x=1' });
    res.statusCode = status;
    res.end('page');
  }).listen(0);
  await new Promise((r) => server.once('listening', r));
  await (await realFetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, { headers })).text();
  await new Promise((r) => server.close(r));
}

test('a page reports the status a crawler was answered with, errors included', async () => {
  for (const status of [200, 404, 500]) await servedWith(status, { 'user-agent': OAI, 'x-real-ip': '1.2.3.4' });
  await servedWith(200, { 'user-agent': CHROME });
  await servedWith(200, { 'user-agent': OAI, 'x-nextjs-data': '1', purpose: 'prefetch' });
  await servedWith(204, { 'user-agent': OAI, 'x-nextjs-data': '1', 'x-real-ip': '1.2.3.4' });
  assert.deepEqual(sent.map((s) => [s.path, s.status, s.ip]), [200, 404, 500, 204].map((s) => ['/eu/product/1', s, '1.2.3.4']));
});

test('linked pages are loaded ahead for a visitor, never for a crawler', async () => {
  for (const [ua, loads] of [[OAI, 0], ['Mozilla/5.0 (compatible; Claude-User/1.0)', 0], ['Mozilla/5.0 (compatible; Perplexity-User/1.0)', 0], ['Mozilla/5.0 (compatible; Google-NotebookLM)', 0], [CHROME, 1]] as const) {
    let count = 0;
    const singleton = { ready: (cb: () => void) => cb(), router: { prefetch: async (_href: string) => { count++; } } };
    skipPrefetchForCrawlers(singleton, ua);
    await singleton.router.prefetch('/eu/trending');
    assert.equal(count, loads, ua);
  }
  assert.match(readFileSync('pages/_app.tsx', 'utf8'), /^if \(typeof window !== 'undefined'\) skipPrefetchForCrawlers\(Router, navigator\.userAgent\);$/m);
});
