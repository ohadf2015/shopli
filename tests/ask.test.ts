import test from 'node:test';
import assert from 'node:assert/strict';
import { createAskHandler, type AskStore } from '../pages/api/ask';
import { askPath, keepAnswer, keepAsk, myAnswer, myAsk, newAskToken, voterId } from '../lib/ask';
import { askCopy } from '../lib/ask-copy';
import { isAskToken, type AskAnswer } from '../lib/ask-store';
import { pageType } from '../lib/analytics';
import { REGIONS } from '../lib/regions';
import { shareLink } from '../lib/share-link';
import { stripTrackingParams } from '../lib/tracking-params';

const TOKEN = 'abcdefgh12345678';
const VOTER = 'voter00000000001';
const ANSWER = { token: TOKEN, voter: VOTER, product_id: '1005007169798612', region: 'il', yes: true };

function memoryStore() {
  const rows = new Map<string, AskAnswer>();
  const count = (token: string) => {
    const mine = [...rows.values()].filter((r) => r.token === token);
    return { yes: mine.filter((r) => r.yes).length, no: mine.filter((r) => !r.yes).length };
  };
  const store: AskStore = {
    read: async (token) => count(token),
    save: async (a) => { rows.set(`${a.token}:${a.voter}`, a); return count(a.token); },
  };
  return { store, rows };
}

async function call(handler: ReturnType<typeof createAskHandler>, method: string, input: any = {}, ip = '1.1.1.1') {
  const out: any = { headers: {} };
  const res: any = {
    setHeader: (k: string, v: string) => { out.headers[k] = v; },
    status: (code: number) => { out.status = code; return res; },
    json: (body: unknown) => { out.body = body; return res; },
  };
  await handler({ method, headers: { 'x-real-ip': ip }, query: method === 'GET' ? input : {}, body: method === 'POST' ? input : undefined } as any, res);
  return out;
}

function browser() {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
}

test('friends answer, and the shopper reads the count', async () => {
  const handler = createAskHandler(() => memory.store);
  const memory = memoryStore();
  assert.deepEqual((await call(handler, 'GET', { token: TOKEN })).body, { ok: true, yes: 0, no: 0 });
  await call(handler, 'POST', ANSWER);
  const second = await call(handler, 'POST', { ...ANSWER, voter: 'voter00000000002', yes: false });
  assert.deepEqual(second.body, { ok: true, yes: 1, no: 1 });
  const read = await call(handler, 'GET', { token: TOKEN });
  assert.deepEqual(read.body, { ok: true, yes: 1, no: 1 });
  assert.equal(read.headers['Cache-Control'], 'no-store');
});

test('an answer that is not whole is refused and not saved', async () => {
  const memory = memoryStore();
  const handler = createAskHandler(() => memory.store);
  const bad = [undefined, {}, { ...ANSWER, token: 'short' }, { ...ANSWER, voter: undefined }, { ...ANSWER, yes: 'yes' }, { ...ANSWER, region: 'zz' }, { ...ANSWER, product_id: '<b>' }];
  for (const [n, body] of bad.entries()) assert.equal((await call(handler, 'POST', body, `2.2.2.${n}`)).status, 400);
  assert.equal((await call(handler, 'GET', { token: [TOKEN] })).status, 400);
  assert.equal((await call(handler, 'DELETE')).status, 405);
  assert.equal(memory.rows.size, 0);
});

test('one address cannot pour in answers', async () => {
  const handler = createAskHandler(() => memoryStore().store);
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await call(handler, 'POST', ANSWER)).status);
  assert.deepEqual([codes.filter((c) => c === 200).length, codes.at(-1)], [10, 429]);
});

test('without a database, or with one that fails, nothing is claimed as saved', async () => {
  assert.equal((await call(createAskHandler(() => null), 'POST', ANSWER)).status, 503);
  const broken: AskStore = { read: async () => { throw new Error('down'); }, save: async () => { throw new Error('down'); } };
  const original = console.error;
  console.error = () => {};
  try {
    assert.equal((await call(createAskHandler(() => broken), 'POST', ANSWER)).status, 500);
  } finally {
    console.error = original;
  }
});

test('the browser remembers its question and its answers', () => {
  const store = browser();
  assert.equal(myAsk(store, 'il', '1'), null);
  keepAsk(store, 'il', '1', { token: TOKEN, sent: true });
  assert.deepEqual(myAsk(store, 'il', '1'), { token: TOKEN, sent: true });
  assert.equal(myAsk(store, 'eu', '1'), null);
  assert.equal(myAnswer(store, TOKEN), null);
  keepAnswer(store, TOKEN, false);
  assert.equal(myAnswer(store, TOKEN), false);
  assert.equal(voterId(store), voterId(store));
  assert.ok(isAskToken(voterId(store)));
  for (let i = 0; i < 60; i++) keepAsk(store, 'il', `p${i}`, { token: TOKEN, sent: false });
  assert.equal(myAsk(store, 'il', '1'), null);
  assert.ok(myAsk(store, 'il', 'p59'));
});

test('the link keeps its question when the share marks are taken off', () => {
  const token = newAskToken();
  assert.ok(isAskToken(token));
  const page = `https://www.tryshopli.com${askPath('il', '1005007169798612', token)}`;
  const url = new URL(shareLink(page, 'native'));
  assert.equal(stripTrackingParams(url), true);
  assert.equal(url.toString(), page);
  assert.equal(pageType(url.pathname), 'ask');
});

test('every language has every line, in its own words', () => {
  const english = askCopy('en');
  for (const { lang } of Object.values(REGIONS)) {
    const copy = askCopy(lang);
    for (const key of Object.keys(english) as Array<keyof typeof english>) {
      assert.ok(copy[key], `${lang} ${key}`);
      if (lang !== 'en') assert.notEqual(copy[key], english[key], `${lang} ${key}`);
      assert.doesNotMatch(copy[key], /[→·–—]/);
      if (lang === 'he') assert.doesNotMatch(copy[key], /[A-Za-z]/);
    }
  }
});
