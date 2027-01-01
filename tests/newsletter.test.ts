import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  CONFIRMS_PER_HOUR,
  NewsletterStore,
  planSignup,
  SignupInput,
  SignupRow,
  StoredRow,
  signup,
} from '../lib/newsletter';
import { MAIL_COPY } from '../lib/mail-copy';
import { MailInput, MailResult, signToken } from '../lib/mail';

const NOW = new Date('2026-12-06T12:00:00Z');
const DEALS: SignupInput = {
  email: 'a@example.com',
  region: 'us',
  source: 'home',
  consentText: MAIL_COPY.en.consentDeals,
  marketing: true,
  wishlistIds: [],
  country: 'US',
  distinctId: null,
};
const ALERT: SignupInput = { ...DEALS, source: 'shopli_price_alert', consentText: MAIL_COPY.en.consentAlerts, marketing: false, wishlistIds: ['1000001'] };
const stored = (over: Partial<StoredRow>): StoredRow => ({
  id: 1,
  ...planSignup(null, ALERT, new Date('2026-12-01T00:00:00Z')),
  unsubscribed_at: null,
  ...over,
});

test('a deal sign-up on an address confirmed only for alerts waits for its own confirmation', () => {
  const row = planSignup(stored({ confirmed_at: '2026-12-01T01:00:00Z', confirm_sent_at: '2026-12-01T00:00:00Z' }), DEALS, NOW);
  assert.equal(row.consent_at, null);
  assert.equal(row.confirmed_at, '2026-12-01T01:00:00Z');
});

test('an alert sign-up never grants or wipes marketing consent', () => {
  assert.equal(planSignup(null, ALERT, NOW).consent_at, null);
  const marketed = stored({ consent_at: '2026-12-01T00:00:00Z', consent_text: MAIL_COPY.en.consentDeals, confirmed_at: '2026-12-01T01:00:00Z' });
  const row = planSignup(marketed, { ...ALERT, wishlistIds: ['1000002'] }, NOW);
  assert.equal(row.consent_at, '2026-12-01T00:00:00Z');
  assert.equal(row.consent_text, MAIL_COPY.en.consentDeals);
  assert.equal(row.confirmed_at, '2026-12-01T01:00:00Z');
  assert.deepEqual(row.wishlist_ids, ['1000001', '1000002']);
});

test('the first sign-up after unsubscribing starts over; later ones keep the pending confirmation', () => {
  const gone = stored({ consent_at: '2026-12-01T00:00:00Z', confirmed_at: '2026-12-01T01:00:00Z', unsubscribed_at: '2026-12-02T00:00:00Z' });
  const first = planSignup(gone, ALERT, NOW);
  assert.equal(first.subscribed_at, NOW);
  assert.equal(first.consent_at, null, 'old marketing consent was withdrawn');
  assert.equal(first.confirmed_at, null);
  const pending = { ...gone, ...first, confirm_sent_at: NOW };
  const second = planSignup(pending, DEALS, new Date(NOW.getTime() + 60_000));
  assert.equal(second.subscribed_at, NOW);
  assert.equal(second.consent_at, null, 'the email already out is not about deals');
  assert.equal(second.confirmed_at, null);
});

test('emails are stored lowercase', () => {
  assert.equal(planSignup(null, { ...DEALS, email: 'A@Example.COM' }, NOW).email, 'a@example.com');
});

/** In-memory store with exactly the methods the real code calls. */
class MemStore implements NewsletterStore {
  rows: StoredRow[] = [];
  lastHour = 0;
  confirmed: string[] = [];
  async find(email: string, region: string) {
    return this.rows.find((r) => r.email.toLowerCase() === email.toLowerCase() && r.region === region) ?? null;
  }
  async findById(id: string) {
    return this.rows.find((r) => String(r.id) === id) ?? null;
  }
  async save(row: SignupRow, id?: number | string) {
    const existing = this.rows.find((r) => r.id === id);
    if (existing) return Object.assign(existing, row);
    const created: StoredRow = { ...row, id: this.rows.length + 1, unsubscribed_at: null };
    this.rows.push(created);
    return created;
  }
  async confirmCounts(email: string) {
    const day = NOW.getTime() - 86_400_000;
    const email24h = this.rows.filter((r) => r.email === email && r.confirm_sent_at && new Date(r.confirm_sent_at).getTime() > day).length;
    return { email24h, changes24h: this.changed.size, lastHour: this.lastHour };
  }
  changed = new Set<number | string>();
  async claimChange(id: number | string) {
    return !this.changed.has(id) && !!this.changed.add(id);
  }
  async releaseChange(id: number | string) {
    this.changed.delete(id);
  }
  async claimConfirm(id: number | string) {
    const r = this.rows.find((x) => x.id === id);
    if (!r || r.confirm_sent_at) return false;
    r.confirm_sent_at = NOW;
    return true;
  }
  async releaseConfirm(id: number | string) {
    this.rows.find((x) => x.id === id)!.confirm_sent_at = null;
  }
  async confirm(id: string) {
    const row = await this.findById(id);
    if (!row || (row.unsubscribed_at && new Date(row.subscribed_at!) <= new Date(row.unsubscribed_at))) return null;
    this.confirmed.push(id);
    row.confirmed_at ??= NOW;
    row.unsubscribed_at = null;
    return row.region;
  }
  async unsubscribe(id: string) {
    return (await this.findById(id))?.region ?? null;
  }
}

function sender(result: MailResult = { ok: true, id: 'x' }) {
  const sent: MailInput[] = [];
  return { sent, send: async (m: MailInput) => { sent.push(m); return result; } };
}

test('one confirmation per address per day across regions', async () => {
  const store = new MemStore();
  const { sent, send } = sender();
  assert.equal(await signup(store, DEALS, { send, secret: 's', now: NOW }), 'sent');
  assert.equal(await signup(store, DEALS, { send, secret: 's', now: NOW }), 'pending');
  assert.equal(await signup(store, { ...DEALS, region: 'uk' }, { send, secret: 's', now: NOW }), 'not_sent');
  assert.equal(sent.length, 1);
  assert.equal(store.rows.length, 2, 'the capped sign-up is still stored');
});

test(`no more than ${CONFIRMS_PER_HOUR} confirmations an hour overall`, async () => {
  const store = new MemStore();
  store.lastHour = CONFIRMS_PER_HOUR;
  const { sent, send } = sender();
  assert.equal(await signup(store, DEALS, { send, secret: 's', now: NOW }), 'not_sent');
  assert.equal(sent.length, 0);
  store.lastHour = CONFIRMS_PER_HOUR - 1;
  assert.equal(await signup(store, DEALS, { send, secret: 's', now: NOW }), 'sent');
});

test('a failed or throwing confirmation still leaves the sign-up saved', async () => {
  const store = new MemStore();
  const failed = sender({ ok: false, reason: 'send_failed', status: 500, body: '' });
  assert.equal(await signup(store, DEALS, { send: failed.send, secret: 's', now: NOW }), 'not_sent');
  assert.equal(store.rows[0].confirm_sent_at, null, 'the claim is released so a later try can send');
  const throwing = async () => { throw new Error('boom'); };
  assert.equal(await signup(store, ALERT, { send: throwing, secret: 's', now: NOW }), 'not_sent');
  assert.equal(store.rows.length, 1);
});

function fakeRes() {
  const out = { status: 0, body: '' as any, cookie: undefined as string | undefined };
  const res = {
    setHeader(name: string, value: string) { if (name === 'Set-Cookie') out.cookie = value; },
    status(c: number) { out.status = c; return res; },
    send(b: unknown) { out.body = b; return res; },
    json(b: unknown) { out.body = b; return res; },
    end() { return res; },
  };
  return { out, res };
}

async function withSecret<T>(f: () => Promise<T>): Promise<T> {
  const saved = process.env.CRON_SECRET;
  process.env.CRON_SECRET = 's';
  try { return await f(); } finally { if (saved === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = saved; }
}

test('the confirm link: GET only asks, POST with a good token confirms, a bad token is 400', async () => {
  const { createConfirmHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter/confirm.js'));
  const store = new MemStore();
  await store.save(planSignup(null, DEALS, NOW));
  const handler = createConfirmHandler({ openStore: async () => store });
  const t = signToken(1, 'confirm', 's');
  await withSecret(async () => {
    const get = fakeRes();
    await handler({ method: 'GET', query: { t } }, get.res);
    assert.equal(get.out.status, 200);
    assert.match(String(get.out.body), /<form method="post"/);
    assert.deepEqual(store.confirmed, [], 'GET does not confirm');

    const post = fakeRes();
    await handler({ method: 'POST', query: { t } }, post.res);
    assert.equal(post.out.status, 200);
    assert.deepEqual(store.confirmed, ['1']);

    for (const bad of [undefined, signToken(1, 'unsubscribe', 's'), `${t}x`]) {
      const r = fakeRes();
      await handler({ method: 'POST', query: { t: bad } }, r.res);
      assert.equal(r.out.status, 400);
    }
    assert.deepEqual(store.confirmed, ['1']);
  });
});

test('the sign-up API tells the form whether a confirmation went out', async () => {
  const { createSignupHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter.js'));
  const store = new MemStore();
  const { send } = sender();
  const handler = createSignupHandler({ openStore: async () => store, send });
  const post = async (body: object) => {
    const r = fakeRes();
    await withSecret(() => handler({ method: 'POST', body, headers: { 'x-vercel-ip-country': 'il' } }, r.res));
    return r.out;
  };
  const deal = { email: 'B@Example.com', region: 'us', source: 'home', consent_text: MAIL_COPY.en.consentDeals };
  assert.deepEqual((await post(deal)).body, { ok: true, message: 'Subscribed!', confirmation: 'sent' });
  assert.equal(store.rows[0].email, 'b@example.com');
  assert.equal(store.rows[0].country, 'IL');
  assert.equal((await post({ ...deal, region: 'uk' })).body.confirmation, 'sent', 'the same answer, though one email a day is the limit');
  assert.equal((await post({ ...deal, consent_text: 'I agree' })).status, 400);
});

test('a price alert sign-up looks up its item for the confirm email and records its price; a deals sign-up does neither', async () => {
  const { createSignupHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter.js'));
  const store = new MemStore();
  const mails: Array<{ html: string; text: string }> = [];
  const seeded: unknown[][] = [];
  const looked: string[][] = [];
  const handler = createSignupHandler({
    openStore: async () => store,
    send: async (m: { html: string; text: string }) => { mails.push(m); return { ok: true, id: 'x' }; },
    lookup: async (ids: string[]) => { looked.push(ids); return [{ id: '1005012308444855', title: 'Deep wave wig', price: 37.79, currency: 'EUR', imageUrl: 'https://img.example/w.jpg' }]; },
    seed: async (...args: unknown[]) => { seeded.push(args); },
  });
  const post = async (body: object) => {
    const r = fakeRes();
    await withSecret(() => handler({ method: 'POST', body, headers: {} }, r.res));
    return r.out;
  };
  await post({ email: 'c@example.com', region: 'eu', source: 'shopli_price_alert', wishlist: true, items: ['1005012308444855'], consent_text: MAIL_COPY.en.consentAlerts });
  await post({ email: 'd@example.com', region: 'us', source: 'home', consent_text: MAIL_COPY.en.consentDeals });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(looked, [['1005012308444855']]);
  assert.ok(mails[0].html.includes('Deep wave wig'), 'the confirm email names the item');
  assert.ok(mails[0].text.includes('€34.02'), 'and the price the alert fires below');
  assert.ok(!mails[1].html.includes('Deep wave wig'));
  assert.equal(seeded.length, 1);
  assert.deepEqual(seeded[0].slice(0, 2), ['c@example.com', 'eu']);
  assert.equal((seeded[0][2] as Array<{ price: number }>)[0].price, 37.79);
  assert.equal(seeded[0][3], true);
});

test('a chosen price is confirmed only when it is saved, and refused when the item already costs that', async () => {
  const { createSignupHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter.js'));
  const item = { id: '1005012308444855', title: 'Deep wave wig', price: 37.79, currency: 'EUR' };
  const run = async (target_price: unknown, over: object = {}) => {
    const store = new MemStore();
    const mails: Array<{ text: string }> = [];
    const seeded: unknown[][] = [];
    const handler = createSignupHandler({
      openStore: async () => store,
      send: async (m: { text: string }) => { mails.push(m); return { ok: true, id: 'x' }; },
      lookup: async () => [item],
      stored: async () => null,
      seed: async (...args: unknown[]) => { seeded.push(args); return true; },
      ...over,
    });
    const r = fakeRes();
    const body = { email: 'c@example.com', region: 'eu', source: 'shopli_price_alert', wishlist: true, items: [item.id], consent_text: MAIL_COPY.en.consentAlerts, target_price };
    await withSecret(() => handler({ method: 'POST', body, headers: {} }, r.res));
    return { ...r.out, mails, seeded, rows: store.rows };
  };
  const ok = await run(36.5);
  assert.equal(ok.status, 200);
  assert.equal(ok.seeded[0][4], 36.5);
  assert.ok(ok.mails[0].text.includes(MAIL_COPY.en.confirmAlertTarget.replace('{price}', '€36.50')), ok.mails[0].text);

  const high = await run(37.79);
  assert.equal(high.status, 409);
  assert.equal(high.body.price, 37.79);
  assert.equal(high.mails.length + high.rows.length, 0, 'nothing is stored or sent');

  assert.equal((await run('abc')).status, 400);
  assert.equal((await run(30, { lookup: async () => [] })).status, 503, 'no known price: say so');
  assert.equal((await run(30, { lookup: async () => [], stored: async () => item })).status, 200, 'our saved copy stands in');
  const unsaved = await run(30, { seed: async () => false });
  assert.equal(unsaved.status, 503, 'not saved: never say it is');
  assert.equal(unsaved.mails.length, 0, 'nor send a confirm email that says so');
});

test('a full list keeps the item just signed up for', () => {
  const full = stored({ wishlist_ids: Array.from({ length: 50 }, (_, i) => String(1000100 + i)) });
  const ids = planSignup(full, { ...ALERT, wishlistIds: ['2000001'] }, NOW).wishlist_ids!;
  assert.equal(ids.length, 50);
  assert.ok(ids.includes('2000001'));
});

const OWNED = { confirmed_at: '2026-12-01T01:00:00Z', confirm_sent_at: '2026-12-01T00:00:00Z', country: 'US', distinct_id: 'd1' };
const WIG = '1005012308444855';

/** The real sign-up and confirm handlers over one stored row. */
function forms(row: Partial<StoredRow>) {
  const { createSignupHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter.js'));
  const { createConfirmHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter/confirm.js'));
  const store = new MemStore();
  store.rows.push(stored({ ...OWNED, ...row }));
  const mails: MailInput[] = [];
  const seeded: unknown[][] = [];
  const seed = async (...args: unknown[]) => { seeded.push(args); return true; };
  const signupForm = createSignupHandler({
    openStore: async () => store,
    send: async (m: MailInput) => { mails.push(m); return { ok: true, id: 'x' }; },
    lookup: async (ids: string[]) => ids.map((id) => ({ id, title: 'Wig', price: 40, currency: 'USD' })),
    seed,
  });
  const confirmForm = createConfirmHandler({ openStore: async () => store, seed });
  let cookie: string | undefined;
  return {
    store, mails, seeded,
    async post(body: object) {
      const r = fakeRes();
      await withSecret(() => signupForm({ method: 'POST', body: { email: 'a@example.com', region: 'us', ...body }, headers: { 'x-vercel-ip-country': 'FR', cookie } }, r.res));
      await new Promise((done) => setImmediate(done));
      return r.out;
    },
    async follow(mail: MailInput) {
      const t = decodeURIComponent(/confirm\?t=([^\s"&]+)/.exec(mail.text)![1]);
      const r = fakeRes();
      await withSecret(() => confirmForm({ method: 'POST', query: { t }, headers: {} }, r.res));
      cookie = r.out.cookie?.split(';')[0];
      return r.out;
    },
  };
}
const alertFor = (id: string, over: object = {}) => ({ source: 'shopli_price_alert', items: [id], consent_text: MAIL_COPY.en.consentAlerts, ...over });
const deals = { source: 'home', consent_text: MAIL_COPY.en.consentDeals, distinct_id: 'd2' };

test('deal alerts on a confirmed address start from the mailed link and leave its price alerts running', async () => {
  const f = forms({});
  await f.post(deals);
  const row = f.store.rows[0];
  assert.equal(row.confirmed_at, OWNED.confirmed_at);
  assert.equal(row.consent_at, null);
  assert.equal(row.country, 'US');
  assert.equal(row.distinct_id, 'd1');
  assert.equal(f.mails.length, 1);
  assert.equal((await f.follow(f.mails[0])).status, 200);
  assert.ok(row.consent_at);
  assert.equal(row.consent_text, MAIL_COPY.en.consentDeals);
});

test('new items join a confirmed list, but a full list changes only from the mailed link', async () => {
  const f = forms({ wishlist_ids: ['1000001', '1000002', '1000003'] });
  const more = Array.from({ length: 50 }, (_, i) => String(2000000 + i));
  await f.post({ source: 'shopli_wishlist', items: more, consent_text: MAIL_COPY.en.consentAlerts });
  assert.deepEqual(f.store.rows[0].wishlist_ids, ['1000001', '1000002', '1000003']);
  await f.follow(f.mails[0]);
  assert.deepEqual(f.store.rows[0].wishlist_ids, more);

  const g = forms({});
  await g.post(alertFor(WIG, { target_price: 30 }));
  assert.deepEqual(g.store.rows[0].wishlist_ids, ['1000001', WIG]);
  assert.equal(g.seeded[0][4], 30);
  assert.equal(g.mails.length, 0);
});

test('a new price for a watched item is kept from the mailed link, then in one step from that browser', async () => {
  const f = forms({ wishlist_ids: [WIG] });
  await f.post(alertFor(WIG));
  assert.ok(f.seeded.every((s) => s[3] === false), 'the recorded price stays');
  f.seeded.length = 0;
  await f.post(alertFor(WIG, { target_price: 20 }));
  assert.equal(f.seeded.length, 0);
  await f.follow(f.mails[0]);
  assert.equal(f.seeded[0][4], 20);
  const again = await f.post(alertFor(WIG, { target_price: 25 }));
  assert.equal(f.seeded[1][4], 25);
  assert.equal(again.body.confirmation, 'confirmed');
  assert.equal(f.mails.length, 1);
});

test('a mailed change does nothing after unsubscribing', async () => {
  const f = forms({});
  await f.post(deals);
  f.store.rows[0].unsubscribed_at = new Date();
  assert.equal((await f.follow(f.mails[0])).status, 400);
  assert.equal(f.store.rows[0].consent_at, null);
});

test('every accepted address gets the same answer', async () => {
  const f = forms({});
  const known = await f.post(alertFor(WIG));
  assert.deepEqual(await f.post({ ...alertFor(WIG), email: 'new@example.com' }), known);
  assert.deepEqual(await f.post({ ...alertFor(WIG), email: 'new@example.com' }), known);
});

test('one visitor cannot use up the confirmation emails of the hour', async () => {
  const { createSignupHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter.js'));
  const store = new MemStore();
  let mails = 0;
  const handler = createSignupHandler({ openStore: async () => store, send: async () => { mails++; return { ok: true, id: 'x' }; } });
  const from = async (ip: string, n: number) => {
    const r = fakeRes();
    await withSecret(() => handler({ method: 'POST', body: { ...deals, region: 'us', email: `p${n}@example.com` }, headers: { 'x-real-ip': ip } }, r.res));
    return r.out.status;
  };
  const codes: number[] = [];
  for (let i = 0; i < 60; i++) codes.push(await from('1.1.1.1', i));
  assert.ok(mails < CONFIRMS_PER_HOUR / 2, `${mails} emails`);
  assert.ok(codes.includes(429));
  const before = mails;
  assert.equal(await from('2.2.2.2', 100), 200);
  assert.equal(mails, before + 1);
});
