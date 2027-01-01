import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  CONFIRMS_PER_HOUR,
  MailClaim,
  MAILS_PER_DAY,
  NewsletterStore,
  SENDER_PER_HOUR,
  planSignup,
  SignupInput,
  SignupRow,
  StoredRow,
  signup,
} from '../lib/newsletter';
import { Confirmation, MAIL_COPY, signupMessage } from '../lib/mail-copy';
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
  confirmed_at: null,
  confirm_sent_at: null,
  unsubscribed_at: null,
  version: '1',
  ...over,
});

test('a deal sign-up on an address confirmed only for alerts waits for its own confirmation', () => {
  const row = planSignup(stored({ confirmed_at: '2026-12-01T01:00:00Z', confirm_sent_at: '2026-12-01T00:00:00Z' }), DEALS, NOW);
  assert.equal(row.consent_at, null);
});

test('an alert sign-up never grants or wipes marketing consent', () => {
  assert.equal(planSignup(null, ALERT, NOW).consent_at, null);
  const marketed = stored({ consent_at: '2026-12-01T00:00:00Z', consent_text: MAIL_COPY.en.consentDeals, confirmed_at: '2026-12-01T01:00:00Z' });
  const row = planSignup(marketed, { ...ALERT, wishlistIds: ['1000002'] }, NOW);
  assert.equal(row.consent_at, '2026-12-01T00:00:00Z');
  assert.equal(row.consent_text, MAIL_COPY.en.consentDeals);
  assert.deepEqual(row.wishlist_ids, ['1000001', '1000002']);
});

test('the first sign-up after unsubscribing starts over; later ones keep the pending confirmation', () => {
  const gone = stored({ consent_at: '2026-12-01T00:00:00Z', confirmed_at: '2026-12-01T01:00:00Z', unsubscribed_at: '2026-12-02T00:00:00Z' });
  const first = planSignup(gone, ALERT, NOW);
  assert.equal(first.subscribed_at, NOW);
  assert.equal(first.consent_at, null, 'old marketing consent was withdrawn');
  const pending = { ...gone, ...first, confirmed_at: null, confirm_sent_at: NOW };
  const second = planSignup(pending, DEALS, new Date(NOW.getTime() + 60_000));
  assert.equal(second.subscribed_at, NOW);
  assert.equal(second.consent_at, null, 'the email already out is not about deals');
});

test('emails are stored lowercase', () => {
  assert.equal(planSignup(null, { ...DEALS, email: 'A@Example.COM' }, NOW).email, 'a@example.com');
});

const older = (a: unknown, b: unknown) => new Date(a as string) <= new Date(b as string);

/** In-memory store with exactly the methods the real code calls, and the same rules as its SQL. */
class MemStore implements NewsletterStore {
  rows: StoredRow[] = [];
  log: Array<MailClaim & { id: string; at: number }> = [];
  asks: string[] = [];
  clock = 0;
  elsewhere = 0;
  confirmed: string[] = [];
  async find(email: string, region: string) {
    return this.copy(this.rows.find((r) => r.email.toLowerCase() === email.toLowerCase() && r.region === region));
  }
  async findById(id: string) {
    return this.copy(this.rows.find((r) => String(r.id) === id));
  }
  private copy = (r?: StoredRow) => (r ? { ...r } : null);
  private write(r: StoredRow, over: Partial<StoredRow>) {
    return this.copy(Object.assign(r, over, { version: String(Number(r.version) + 1) }));
  }
  async insert(row: SignupRow) {
    if (this.rows.some((r) => r.email === row.email && r.region === row.region)) return null;
    this.rows.push({ ...row, id: this.rows.length + 1, confirmed_at: null, confirm_sent_at: null, unsubscribed_at: null, version: '1' });
    return this.copy(this.rows.at(-1));
  }
  async update(row: SignupRow, was: StoredRow) {
    const r = this.rows.find((x) => x.id === was.id)!;
    if (r.version !== was.version) return null;
    const { email, region, source, wishlist_ids, country, distinct_id, subscribed_at, consent_at, consent_text } = row;
    const restart = r.unsubscribed_at && older(r.subscribed_at, r.unsubscribed_at);
    return this.write(r, { email, region, source, wishlist_ids, country, distinct_id, subscribed_at, consent_at, consent_text, ...(restart ? { confirmed_at: null, confirm_sent_at: null } : {}) });
  }
  private full = () => this.log.length + this.elsewhere >= CONFIRMS_PER_HOUR;
  async takeRoom(sender: string) {
    if (this.full() || this.asks.filter((a) => a === sender).length >= SENDER_PER_HOUR) return false;
    this.asks.push(sender);
    return true;
  }
  async claimMail(m: MailClaim) {
    if (this.full() || (m.owner && this.log.filter((l) => l.sender === m.sender).length >= SENDER_PER_HOUR)) return 'full';
    const mine = this.log.filter((l) => l.email === m.email);
    if (mine.filter((l) => l.sender === m.sender && l.kind === m.kind && !(m.since && older(l.at, m.since))).length >= MAILS_PER_DAY[m.kind]) return null;
    if (!m.owner && mine.length >= MAILS_PER_DAY.address) return null;
    const id = `c${Math.random()}`;
    this.log.push({ ...m, id, at: new Date(NOW).getTime() + this.clock });
    return id;
  }
  async releaseMail(claim: string) {
    this.log = this.log.filter((l) => l.id !== claim);
  }
  async markMailed(id: number | string) {
    this.write(this.rows.find((x) => x.id === id)!, { confirm_sent_at: NOW });
  }
  async confirm(id: string, deals: string | null, list?: { ids: string[]; was: StoredRow }) {
    const r = this.rows.find((x) => String(x.id) === id);
    if (!r || (r.unsubscribed_at && older(r.subscribed_at, r.unsubscribed_at)) || (list && list.was.version !== r.version)) return null;
    this.confirmed.push(id);
    const fresh = !r.confirmed_at || !r.consent_at;
    const consent = deals && fresh ? { consent_at: NOW, consent_text: deals } : !r.confirmed_at && r.consent_at ? { consent_at: null, consent_text: null } : {};
    return this.write(r, { confirmed_at: r.confirmed_at ?? NOW, unsubscribed_at: null, ...consent, ...(list ? { wishlist_ids: list.ids.length ? list.ids : null } : {}) });
  }
  async unsubscribe(id: string) {
    return (await this.findById(id))?.region ?? null;
  }
}

function sender(result: MailResult = { ok: true, id: 'x' }) {
  const sent: MailInput[] = [];
  return { sent, send: async (m: MailInput) => { sent.push(m); return result; } };
}

test('an address gets a few confirmations a day, in any region', async () => {
  const store = new MemStore();
  const { sent, send } = sender();
  const ask = async (region: string) => (await signup(store, { ...DEALS, region }, { send, secret: 's', now: NOW }))?.confirmation;
  assert.deepEqual([await ask('us'), await ask('us'), await ask('uk')], ['sent', 'sent', 'sent']);
  assert.deepEqual([await ask('us'), await ask('de')], ['pending', 'not_sent']);
  assert.equal(sent.length, MAILS_PER_DAY.confirm);
  assert.equal(store.rows.length, 3, 'the capped sign-up is still stored');
});

test(`no more than ${CONFIRMS_PER_HOUR} confirmations an hour overall`, async () => {
  const store = new MemStore();
  store.elsewhere = CONFIRMS_PER_HOUR;
  const { sent, send } = sender();
  assert.equal((await signup(store, DEALS, { send, secret: 's', now: NOW }))?.confirmation, 'not_sent');
  assert.equal(sent.length, 0);
  store.elsewhere = CONFIRMS_PER_HOUR - 1;
  assert.equal((await signup(store, DEALS, { send, secret: 's', now: NOW }))?.confirmation, 'sent');
});

test('a failed or throwing confirmation still leaves the sign-up saved', async () => {
  const store = new MemStore();
  const failed = sender({ ok: false, reason: 'send_failed', status: 500, body: '' });
  assert.equal((await signup(store, DEALS, { send: failed.send, secret: 's', now: NOW }))?.confirmation, 'not_sent');
  assert.equal(store.rows[0].confirm_sent_at, null);
  assert.equal(store.log.length, 0, 'the claim is released so a later try can send');
  const throwing = async () => { throw new Error('boom'); };
  assert.equal((await signup(store, ALERT, { send: throwing, secret: 's', now: NOW }))?.confirmation, 'not_sent');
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
  await store.insert(planSignup(null, DEALS, NOW));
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
  assert.equal((await post({ ...deal, region: 'uk' })).body.confirmation, 'sent');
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
function forms(row: Partial<StoredRow>, result: MailResult = { ok: true, id: 'x' }) {
  const { createSignupHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter.js'));
  const { createConfirmHandler } = require(path.join(process.cwd(), '.test-build/pages/api/newsletter/confirm.js'));
  const store = new MemStore();
  store.rows.push(stored({ ...OWNED, ...row }));
  const mails: MailInput[] = [];
  const seeded: unknown[][] = [];
  const seed = async (...args: unknown[]) => { seeded.push(args); return true; };
  const titles = async (ids: string[]) => new Map(ids.filter((id) => id === WIG).map((id) => [id, 'Deep wave wig']));
  const signupForm = createSignupHandler({
    openStore: async () => store,
    send: async (m: MailInput) => { mails.push(m); return result; },
    lookup: async (ids: string[]) => ids.map((id) => ({ id, title: 'Wig', price: 40, currency: 'USD' })),
    seed,
    titles,
  });
  const confirmForm = createConfirmHandler({ openStore: async () => store, seed, titles });
  let cookie: string | undefined;
  return {
    store, mails, seeded, page: '',
    async post(body: object, ip = '1.1.1.1') {
      const r = fakeRes();
      await withSecret(() => signupForm({ method: 'POST', body: { email: 'a@example.com', region: 'us', ...body }, headers: { 'x-vercel-ip-country': 'FR', 'x-real-ip': ip, cookie } }, r.res));
      await new Promise((done) => setImmediate(done));
      return r.out;
    },
    async follow(mail: MailInput) {
      const t = decodeURIComponent(/confirm\?t=([^\s"&]+)/.exec(mail.text)![1]);
      const page = fakeRes();
      await withSecret(() => confirmForm({ method: 'GET', query: { t }, headers: {} }, page.res));
      this.page = String(page.out.body);
      const r = fakeRes();
      const deals = /&amp;deals=1/.test(this.page) ? '1' : undefined;
      await withSecret(() => confirmForm({ method: 'POST', query: { t, deals }, headers: {} }, r.res));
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

test('new items join a confirmed list, but one that is full drops an item only from the mailed link', async () => {
  const f = forms({ wishlist_ids: ['1000001', '1000002', '1000003'] });
  const more = Array.from({ length: 50 }, (_, i) => String(2000000 + i));
  await f.post({ source: 'shopli_wishlist', items: more, consent_text: MAIL_COPY.en.consentAlerts });
  assert.deepEqual(f.store.rows[0].wishlist_ids, ['1000001', '1000002', '1000003', ...more.slice(0, 47)], 'what fits is added at once');
  assert.equal(f.seeded.flatMap((x) => x[2] as unknown[]).length, 8);
  assert.equal(f.mails.length, 1);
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

const HE = MAIL_COPY.he;
const inMail = (m: MailInput, text: string) => m.html.includes(text) && m.text.includes(text);

test('the change mail and its page say what is being approved, in the language of the region', async () => {
  const f = forms({});
  await f.post(deals);
  await f.follow(f.mails[0]);
  assert.ok(f.mails[0].text.includes(MAIL_COPY.en.consentDeals) && f.page.includes('new deals and price drops'));

  const g = forms({ region: 'il', wishlist_ids: [WIG] });
  await g.post({ region: 'il', source: 'home', consent_text: HE.consentDeals });
  await g.follow(g.mails[0]);
  assert.equal(g.mails[0].subject, HE.change.title);
  assert.ok(inMail(g.mails[0], HE.consentDeals) && g.page.includes(HE.consentDeals));
  assert.equal(g.store.rows[0].consent_text, HE.consentDeals);

  const h = forms({ region: 'il', wishlist_ids: [WIG, '1000002'] });
  await h.post({ region: 'il', source: 'shopli_wishlist', items: Array.from({ length: 49 }, (_, i) => String(2000000 + i)), consent_text: HE.consentAlerts });
  await h.follow(h.mails[0]);
  for (const text of [HE.change.added, HE.change.item('2000048'), HE.change.dropped, 'Deep wave wig']) assert.ok(inMail(h.mails[0], text) && h.page.includes(text), text);
  assert.ok(!h.page.includes(HE.change.item('1000002')), 'an item that stays is not listed');
  assert.ok(!h.page.includes(HE.change.alsoConfirms));

  const k = forms({ wishlist_ids: [WIG] });
  await k.post(alertFor(WIG, { target_price: 20 }));
  await k.follow(k.mails[0]);
  assert.ok(inMail(k.mails[0], '$20.00') && k.page.includes('Deep wave wig') && k.page.includes('$20.00'));
});

test('approving another change does not approve deal alerts a stranger planted before the address was confirmed', async () => {
  const planted = { confirmed_at: null, consent_at: '2026-12-01T00:00:00Z', consent_text: MAIL_COPY.en.consentDeals };
  const f = forms({ ...planted, wishlist_ids: [WIG] });
  await f.post(alertFor(WIG, { target_price: 20 }));
  await f.follow(f.mails[0]);
  const row = f.store.rows[0];
  assert.ok(row.confirmed_at);
  assert.deepEqual([row.consent_at, row.consent_text], [null, null]);
  assert.ok(f.page.includes('confirms your address'));

  const g = forms({ confirmed_at: null });
  await g.post(deals);
  await g.follow(g.mails[0]);
  assert.ok(g.store.rows[0].confirmed_at && g.store.rows[0].consent_at, 'deals approved by name are kept');

  const h = forms({ ...planted, confirmed_at: OWNED.confirmed_at, wishlist_ids: [WIG] });
  await h.post(alertFor(WIG, { target_price: 20 }));
  await h.follow(h.mails[0]);
  assert.equal(h.store.rows[0].consent_at, planted.consent_at, 'an address confirmed before keeps what it had');
});

test('confirming a deal-alerts sign-up shows its sentence, and consent counts only from there', async () => {
  const f = forms({});
  await f.post({ ...deals, email: 'new@example.com' });
  const row = f.store.rows[1];
  assert.ok(f.mails[0].text.includes(MAIL_COPY.en.consentDeals));
  await f.follow(f.mails[0]);
  assert.ok(f.page.includes('new deals and price drops'));
  assert.equal(row.consent_at, NOW);

  const unseen = new MemStore();
  await unseen.insert(planSignup(null, DEALS, NOW));
  assert.equal((await unseen.confirm('1', null))!.consent_at, null);
});

test('sign-ups at the same moment all count, and stay within the mail limit', async () => {
  const store = new MemStore();
  const { sent, send } = sender();
  const ask = (id: string) => signup(store, { ...ALERT, wishlistIds: [id] }, { send, secret: 's', now: NOW, from: '1.1.1.1' });
  await Promise.all(['1000001', '1000002', '1000003', '1000004'].map(ask));
  assert.equal(store.rows.length, 1);
  assert.deepEqual([...store.rows[0].wishlist_ids!].sort(), ['1000001', '1000002', '1000003', '1000004']);
  assert.equal(sent.length, MAILS_PER_DAY.confirm);
  assert.ok(store.rows[0].confirm_sent_at);
});

test('a sign-up does not undo a confirmation that came in while it ran', async () => {
  const store = new MemStore();
  store.rows.push(stored({ confirm_sent_at: '2026-12-01T00:00:00Z' }));
  const find = store.find.bind(store);
  let first = true;
  store.find = async (...a) => {
    const row = await find(...a);
    if (first) { first = false; await store.confirm('1', null); }
    return row;
  };
  const { send } = sender();
  const done = await signup(store, { ...ALERT, wishlistIds: ['1000002'] }, { send, secret: 's', now: NOW });
  assert.equal(done?.confirmation, 'confirmed');
  assert.ok(store.rows[0].confirmed_at);
  assert.deepEqual(store.rows[0].wishlist_ids, ['1000001', '1000002']);
});

test('a stranger cannot use up the mails an address needs to confirm or change its sign-up', async () => {
  const f = forms({});
  f.store.rows.length = 0;
  for (let i = 0; i < 6; i++) await f.post({ ...deals, region: 'uk' }, '9.9.9.9');
  await f.post(deals);
  assert.equal(f.mails.length, MAILS_PER_DAY.confirm + 1);
  const g = forms({ wishlist_ids: [WIG] });
  for (let i = 0; i < 6; i++) await g.post(alertFor(WIG, { target_price: 20 + i }), '9.9.9.9');
  assert.equal(g.mails.length, MAILS_PER_DAY.change);
  await g.post(deals);
  assert.equal(g.mails.length, MAILS_PER_DAY.change + 1);
  const pending = forms({ confirmed_at: null });
  await pending.post(alertFor('1000009'));
  assert.equal(pending.mails.length, 1, 'somebody else asked first: the owner still gets a mail');
});

test('coming back the same day after unsubscribing gets a new confirmation', async () => {
  const store = new MemStore();
  const { sent, send } = sender();
  const ask = (ms: number) => signup(store, ALERT, { send, secret: 's', from: '1.1.1.1', now: new Date(new Date(NOW).getTime() + ms) });
  for (let i = 0; i < MAILS_PER_DAY.confirm; i++) await ask(0);
  sent.length = 1;
  await store.confirm('1', null);
  store.rows[0].unsubscribed_at = new Date(new Date(NOW).getTime() + 1000).toISOString();
  store.clock = 2000;
  assert.equal((await ask(2000))?.confirmation, 'sent');
  assert.equal(store.rows[0].confirmed_at, null);
  assert.equal(sent.length, 2);
});

const answer = async (f: ReturnType<typeof forms>, body: object, ip?: string) => (await f.post(body, ip)).body.confirmation;

test('a visitor is told when no mail could go out, and known and new addresses get the same answer', async () => {
  const addresses = ['a@example.com', 'new@example.com', 'other@example.com'];
  const f = forms({});
  f.store.elsewhere = CONFIRMS_PER_HOUR;
  for (const email of addresses) assert.equal(await answer(f, { ...alertFor(WIG), email }), 'not_sent');
  assert.equal(f.mails.length, 0);
  assert.equal(f.store.rows.length, 3, 'the sign-up is kept');

  // What one network has left depends on how often it asked, never on whose address it asked about.
  for (const email of addresses.slice(0, 2)) {
    const g = forms({});
    const got = [];
    for (let i = 0; i < SENDER_PER_HOUR + 1; i++) got.push(await answer(g, { ...alertFor(WIG), email }));
    assert.deepEqual(got, [...Array(SENDER_PER_HOUR).fill('sent'), 'not_sent'], email);
    assert.equal(await answer(g, { ...alertFor(WIG), email }, '2.2.2.2'), 'sent');
  }

  const h = forms({}, { ok: false, reason: 'send_failed', status: 429, body: '' });
  assert.equal(await answer(h, { ...alertFor(WIG), email: 'new@example.com' }), 'not_sent');
  const broken = forms({});
  broken.store.takeRoom = async () => { throw new Error('down'); };
  for (const email of addresses) assert.equal(await answer(broken, { ...alertFor(WIG), email }), 'not_sent');
});

test('a new item first in the request does not reset the price of an item already followed', async () => {
  const f = forms({ wishlist_ids: [WIG] });
  await f.post({ ...alertFor('1000009'), items: ['1000009', WIG] });
  const reset = f.seeded.filter((s) => s[3] === true).flatMap((s) => (s[2] as Array<{ id: string }>).map((p) => p.id));
  const kept = f.seeded.filter((s) => s[3] === false).flatMap((s) => (s[2] as Array<{ id: string }>).map((p) => p.id));
  assert.deepEqual([reset, kept], [['1000009'], [WIG]]);
});

test('what an owner hears about their own mail says nothing about an address somebody asked about in between', async () => {
  const run = async (email: string) => {
    const f = forms({});
    f.store.rows.push(stored({ ...OWNED, id: 2, email: 'known@example.com' }));
    await f.post(deals);
    await f.follow(f.mails[0]);
    f.store.log = [];
    const startAgain = () => { f.store.rows[0].unsubscribed_at = new Date(); return answer(f, deals); };
    const heard = [];
    for (let i = 0; i < SENDER_PER_HOUR - 1; i++) heard.push(await startAgain());
    heard.push(await answer(f, { ...alertFor(WIG), email }));
    for (let i = 0; i < 2; i++) heard.push(await startAgain());
    heard.push(await answer(f, { ...alertFor(WIG), email }));
    return heard;
  };
  const known = await run('known@example.com');
  assert.deepEqual(known, [...Array(SENDER_PER_HOUR + 1).fill('sent'), 'not_sent', 'sent']);
  assert.deepEqual(await run('new@example.com'), known);
});

const told = (confirmation: Confirmation) => Object.values(MAIL_COPY).flatMap((copy) => (['alerts', 'deals'] as const).map((scope) => ({ copy, scope, text: signupMessage(copy, confirmation, scope) })));
const saysSaved = ({ copy, text }: ReturnType<typeof told>[number]) => text.toLowerCase().includes(copy.form.alertSaved.split('.')[0].toLowerCase());
const newPrice = (target_price: number) => alertFor(WIG, { target_price });

test('"sent": a new price waiting for its click is never called saved', async () => {
  const f = forms({ wishlist_ids: [WIG] });
  assert.equal(await answer(f, newPrice(20)), 'sent');
  assert.equal(f.seeded.length, 0);
  assert.equal(f.mails.length, 1);
  assert.deepEqual(told('sent').filter(saysSaved), []);
});

test('"pending": a new price past the day\'s mails is never called saved', async () => {
  const f = forms({ wishlist_ids: [WIG], confirmed_at: null });
  await f.post(deals);
  await f.follow(f.mails[0]);
  Object.assign(f.store.rows[0], { confirmed_at: null });
  f.seeded.length = 0;
  for (let i = 0; i < MAILS_PER_DAY.change; i++) assert.equal(await answer(f, newPrice(20 + i)), 'sent');
  assert.equal(await answer(f, newPrice(30)), 'pending');
  assert.equal(f.seeded.length, 0);
  assert.deepEqual(told('pending').filter(saysSaved), []);
});

test('"confirmed": an alert is called saved only once its price is', async () => {
  const f = forms({ wishlist_ids: [WIG] });
  await f.post(newPrice(20));
  await f.follow(f.mails[0]);
  f.seeded.length = 0;
  assert.equal(await answer(f, newPrice(25)), 'confirmed');
  assert.equal(f.seeded[0][4], 25);
  assert.ok(told('confirmed').filter((t) => t.scope === 'alerts').every(saysSaved));
});

test('"not_sent": a new price that was dropped is never called saved, and the form says to try again', async () => {
  const f = forms({ wishlist_ids: [WIG] }, { ok: false, reason: 'send_failed', status: 429, body: '' });
  assert.equal(await answer(f, newPrice(20)), 'not_sent');
  assert.equal(f.seeded.length, 0);
  assert.deepEqual(told('not_sent').filter(saysSaved), []);
  assert.ok(told('not_sent').every((t) => t.text === t.copy.form.notSent));
});
