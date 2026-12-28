import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest, type NextFetchEvent } from 'next/server';
import { middleware } from '../middleware';
import { assistantFrom, homeRegion } from '../lib/home-page';

const CHROME = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
const SITE = 'https://www.tryshopli.com';
const ODD = '1005011559076103';
const EVEN = '1005011559076102';
const realFetch = globalThis.fetch;
const realSecret = process.env.CRON_SECRET;
let calls: string[] = [];
let answer: () => Promise<Response>;

beforeEach(() => {
  process.env.CRON_SECRET = 'test';
  calls = [];
  answer = async () => Response.json({ held: true });
  globalThis.fetch = (async (url: URL | string) => {
    const u = new URL(String(url));
    calls.push(`${u.pathname}?${u.searchParams}`);
    return u.pathname === '/api/products/held' ? answer() : new Response('{}');
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  if (realSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = realSecret;
});

const open = async (path: string, country: string, headers: Record<string, string> = {}) => {
  const res = await middleware(
    new NextRequest(SITE + path, { headers: { 'user-agent': CHROME, 'x-vercel-ip-country': country, ...headers } }),
    { waitUntil: () => {} } as unknown as NextFetchEvent,
  );
  return { to: res.headers.get('location'), status: res.status, landed: calls.filter((c) => c.startsWith('/api/products/watch')) };
};

test('a ChatGPT visitor in France opens the French page of a product we hold there, tags kept', async () => {
  const r = await open(`/eu/product/${ODD}?utm_source=chatgpt.com`, 'FR');
  assert.equal(r.status, 307);
  assert.equal(r.to, `${SITE}/fr/product/${ODD}?utm_source=chatgpt.com&utm_content=home_page`);
  assert.deepEqual(r.landed, [], 'the arrival is recorded once, by the page they are sent to');
  const next = await open(new URL(r.to!).pathname + new URL(r.to!).search, 'FR');
  assert.equal(next.to, null);
  assert.deepEqual(next.landed, [`/api/products/watch?region=fr&id=${ODD}&src=chatgpt`]);
});

test('a US listing number becomes the one the other regions sell it under', async () => {
  const r = await open('/us/product/3256811372761351?utm_source=chatgpt.com', 'DE');
  assert.equal(new URL(r.to!).pathname, '/de/product/1005011559076103');
});

test('the visitor stays where they landed when the page is not held, or nobody could say in time', async () => {
  const stays = async (a: typeof answer) => {
    answer = a;
    calls = [];
    const r = await open(`/eu/product/${ODD}?utm_source=chatgpt.com`, 'ES');
    assert.equal(r.to, null);
    assert.equal(r.landed.length, 1);
  };
  await stays(async () => Response.json({ held: false }));
  await stays(async () => new Response('no', { status: 500 }));
  await stays(async () => { throw new Error('timeout'); });
});

test('nobody else is moved, and no check is made for them', async () => {
  const none = async (path: string, country: string, headers?: Record<string, string>) => {
    calls = [];
    assert.equal((await open(path, country, headers)).to, null, `${path} ${country}`);
    assert.equal(calls.some((c) => c.startsWith('/api/products/held')), false, `${path} ${country}`);
  };
  const tagged = `/eu/product/${ODD}?utm_source=chatgpt.com`;
  await none(`/eu/product/${EVEN}?utm_source=chatgpt.com`, 'FR');
  await none(`/eu/product/${ODD}`, 'FR');
  await none(tagged, 'NL');
  await none(tagged, 'US');
  await none(tagged, 'GB');
  await none(tagged, 'FR', { 'user-agent': 'Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)' });
  await none(tagged, 'FR', { 'x-nextjs-data': '1' });
  // They chose the English page from the French one, whose address still carries the ChatGPT tag.
  await none(`/eu/product/${ODD}`, 'FR', { referer: `${SITE}/fr/product/${ODD}?utm_source=chatgpt.com` });
});

test('an assistant is read from the tag or the site that sent the visit, never from our own address', () => {
  const host = 'www.tryshopli.com';
  assert.equal(assistantFrom('chatgpt.com', null, host), 'chatgpt');
  assert.equal(assistantFrom('openai', null, host), 'chatgpt');
  assert.equal(assistantFrom(null, 'https://www.perplexity.ai/', host), 'perplexity');
  assert.equal(assistantFrom(null, 'https://www.google.com/', host), null);
  assert.equal(assistantFrom(null, `https://${host}/eu?utm_source=chatgpt.com`, host), null);
  assert.equal(homeRegion('IT', 'eu', ODD), 'it');
  assert.equal(homeRegion(null, 'eu', ODD), null);
});
