import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  buildPicksEmail,
  RESEND_GAP_MS,
  maskEmail,
  nextHistory,
  PicksSubscriber,
  planPicks,
  RawSignals,
  recentlySent,
  signalsFor,
} from '../lib/picks-mail';
import type { CatalogueRow } from '../lib/recommend';
import type { MailInput, MailResult } from '../lib/mail';
import { mailHealth } from '../pages/api/admin/mail-health';
import { MAIL_COPY } from '../lib/mail-copy';

const NOW = new Date('2026-12-10T08:00:00Z');
const ago = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

function row(n: number, over: Partial<CatalogueRow> = {}): CatalogueRow {
  return {
    product_id: String(1000 + n),
    title: `power bank model${n}`,
    price: 20 + n,
    currency: 'USD',
    image_url: `https://img.example/${n}.jpg`,
    product_type: 'Power banks',
    category_path: '',
    volume: 5000 - n,
    rating: 96,
    updated_at: ago(0.1),
    ...over,
  };
}
// Popular-only rows: featured-quality, nothing in common with the power banks.
const OTHER = ['garden hose', 'desk lamp', 'yoga mat', 'phone case', 'water bottle', 'hiking backpack', 'wall clock', 'rain jacket'];
const popular = (n: number) => row(100 + n, { title: OTHER[n], product_type: 'Home' });
const CATALOGUE = [...Array.from({ length: 12 }, (_, i) => row(i)), ...Array.from({ length: 8 }, (_, i) => popular(i))];

const SUB: PicksSubscriber = {
  id: 7,
  email: 'Ann@Example.com',
  region: 'us',
  country: 'US',
  consent_at: ago(30),
  confirmed_at: ago(30),
  distinct_id: 'ph_ann_123',
  wishlist_ids: ['1003'],
  picks_sent_at: null,
  picks_sent_ids: null,
};
const order = (product_id: string, over: Partial<RawSignals['orders'][number]> = {}) => ({
  distinct_id: 'ph_ann_123', product_id, created_at: ago(3), click_path: '/us/product/' + product_id, click_placement: 'pdp_main', ...over,
});
const RAW: RawSignals = {
  orders: [order('1001')],
  clicks: [{ distinct_id: 'ph_ann_123', product_id: '1002', at: ago(1) }, { distinct_id: 'someone_else', product_id: '1009', at: ago(1) }],
  watch: [{ email: 'ann@example.com', region: 'us', product_id: '1004' }, { email: 'ann@example.com', region: 'de', product_id: '1011' }],
};

test('seeds go bought, then clicked, then saved', () => {
  const { signals, exclude } = signalsFor(SUB, RAW);
  assert.deepEqual(signals, [
    { productId: '1001', kind: 'bought' },
    { productId: '1002', kind: 'clicked' },
    { productId: '1003', kind: 'saved' },
    { productId: '1004', kind: 'saved' },
  ]);
  assert.deepEqual(exclude.sort(), ['1001', '1002', '1003', '1004']);
});

test('a likely or same-checkout match is never claimed as a purchase', () => {
  for (const click_placement of ['same_country', 'same_checkout']) {
    const raw = { ...RAW, orders: [order('1001', { click_placement })], clicks: [] };
    const { signals } = signalsFor(SUB, raw);
    assert.ok(!signals.some((s) => s.kind === 'bought'), click_placement);
    const plan = planPicks(signals, CATALOGUE, new Map(), { exclude: [], spreadKey: 'k', now: NOW })!;
    const mail = buildPicksEmail('us', plan);
    assert.doesNotMatch(mail.text + mail.subject, /bought/);
  }
  const plan = planPicks(signalsFor(SUB, RAW).signals, CATALOGUE, new Map(), { exclude: [], spreadKey: 'k', now: NOW })!;
  assert.match(buildPicksEmail('us', plan).text, /^Because you bought power bank model1\.$/m);
});

test('picks leave out everything bought, clicked, saved or sent in the last eight weeks', () => {
  const { signals, exclude } = signalsFor(SUB, RAW);
  const history = [{ at: ago(14), ids: ['1005', '1006'] }, { at: ago(70), ids: ['1007'] }];
  const sent = recentlySent(history, NOW);
  assert.deepEqual(sent, ['1005', '1006']);
  const plan = planPicks(signals, CATALOGUE, new Map(), { exclude: [...exclude, ...sent], spreadKey: 'k', now: NOW })!;
  assert.equal(plan.tier, 'similar');
  const ids = plan.items.map((i) => i.productId);
  for (const id of ['1001', '1002', '1003', '1004', '1005', '1006']) assert.ok(!ids.includes(id), id);
  assert.ok(ids.includes('1007'), 'older sends may come back');
  assert.ok(ids.length <= 6);
});

test('no usable signal gets the popular picks under an honest heading', () => {
  const plan = planPicks([], CATALOGUE, new Map(), { exclude: [], spreadKey: 'k', now: NOW })!;
  assert.equal(plan.tier, 'popular');
  const mail = buildPicksEmail('us', plan);
  assert.equal(mail.subject, MAIL_COPY.en.popularSubject);
  assert.ok(mail.html.includes(MAIL_COPY.en.popularHeading));
  assert.doesNotMatch(mail.text + mail.subject, /for you|Because/i);
  assert.equal(buildPicksEmail('il', plan).subject, MAIL_COPY.he.popularSubject);
});

test('fewer than three picks means no email', () => {
  assert.equal(planPicks([], [row(0), row(1)], new Map(), { exclude: [], spreadKey: 'k', now: NOW }), null);
});

test('a seed missing from the catalogue comes from its stored copy, else it is skipped', () => {
  const copies = new Map([['2000', { title: 'power bank model99', price: 30, currency: 'USD', collection: 'Power banks' }]]);
  const plan = planPicks([{ productId: '2000', kind: 'clicked' }, { productId: '3000', kind: 'clicked' }], CATALOGUE, copies, { exclude: [], spreadKey: 'k', now: NOW })!;
  assert.deepEqual(plan.seeds.map((s) => s.id), ['2000']);
});

test('links go to the Shopli page with the email tags; prices only when known, never a discount', () => {
  const stale = CATALOGUE.map((r, i) => (i === 1 ? { ...r, updated_at: ago(5) } : r));
  const plan = planPicks([{ productId: '1000', kind: 'clicked' }], stale, new Map(), { exclude: [], spreadKey: 'k', now: NOW })!;
  const mail = buildPicksEmail('us', plan);
  const hrefs = [...mail.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(hrefs).size, plan.items.length);
  for (const h of hrefs) {
    const u = new URL(h);
    assert.match(u.pathname, /^\/us\/product\/\d+$/);
    assert.equal(u.searchParams.get('utm_source'), 'shopli-email');
    assert.equal(u.searchParams.get('utm_medium'), 'email');
    assert.equal(u.searchParams.get('utm_campaign'), 'picks');
    assert.doesNotMatch(u.hostname, /aliexpress|s\.click/);
  }
  assert.ok(!mail.text.includes('USD 21.00'), 'a stale price is not shown');
  assert.ok(mail.text.includes('USD 22.00'));
  assert.doesNotMatch(mail.html, /line-through|<s>|%/);
});

test('sent history keeps the last eight sends; emails are masked in previews', () => {
  let h = null;
  for (let i = 0; i < 10; i++) h = nextHistory(h, [String(i)], NOW);
  assert.equal(h!.length, 8);
  assert.deepEqual(h![0].ids, ['2']);
  assert.equal(maskEmail('ann@example.com'), 'a***@example.com');
});

test('a purchase is claimed only when the click was on that product page', () => {
  const via = (click_path: string | null, click_placement: string | null) =>
    signalsFor(SUB, { ...RAW, orders: [order('1001', { click_path, click_placement })], clicks: [] }).signals[0];
  assert.deepEqual(via('/us/product/1001', 'pdp_main'), { productId: '1001', kind: 'bought' });
  assert.deepEqual(via('/us', 'home_rail'), { productId: '1001', kind: 'clicked' }, 'a card click proves a look, not a purchase');
  assert.deepEqual(via('/us/product/1001999', 'pdp_main'), { productId: '1001', kind: 'clicked' });
});

test('a shared distinct_id gives neither subscriber the other one\'s purchase', () => {
  const { signals } = signalsFor({ ...SUB, distinct_owners: 2 }, RAW);
  assert.ok(signals.every((s) => s.kind === 'saved'));
});

test('saved items count only in the subscriber\'s own region', () => {
  const ids = signalsFor(SUB, RAW).signals.map((s) => s.productId);
  assert.ok(!ids.includes('1011'));
});

test('old row shapes do not throw', () => {
  for (const bad of [null, '1003', 1003, { a: 1 }, [1003, '1004']]) {
    signalsFor({ ...SUB, wishlist_ids: bad }, { orders: [], clicks: [], watch: [] });
    recentlySent(bad, NOW);
    nextHistory(bad, ['1'], NOW);
  }
  assert.deepEqual(signalsFor({ ...SUB, wishlist_ids: [1003] }, { orders: [], clicks: [], watch: [] }).signals, [{ productId: '1003', kind: 'saved' }]);
  assert.deepEqual(recentlySent([{ at: ago(1), ids: [5] }, { at: ago(1) }], NOW), ['5']);
});

test('a line break in a title cannot reach the subject; images only from the allowed hosts', () => {
  const cat = CATALOGUE.map((r) => (r.product_id === '1001' ? { ...r, title: 'power bank\r\nBcc: x@evil.test model1' } : r));
  const plan = planPicks([{ productId: '1001', kind: 'clicked' }], cat, new Map(), { exclude: [], spreadKey: 'k', now: NOW })!;
  const mail = buildPicksEmail('us', plan);
  assert.doesNotMatch(mail.subject, /[\r\n]/);
  assert.match(mail.subject, /^More like power bank Bcc: x@evil\.test/);
  const imgs = (rows: CatalogueRow[]) => {
    const p = planPicks([{ productId: '1000', kind: 'clicked' }], rows, new Map(), { exclude: [], spreadKey: 'k', now: NOW })!;
    return [...buildPicksEmail('us', p).html.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]);
  };
  assert.deepEqual(imgs(CATALOGUE), [], 'unknown hosts are dropped');
  const good = CATALOGUE.map((r) => ({ ...r, image_url: `https://ae01.alicdn.com/kf/${r.product_id}.jpg` }));
  assert.ok(imgs(good).length >= 3);
  assert.deepEqual(imgs(CATALOGUE.map((r) => ({ ...r, image_url: 'http://ae01.alicdn.com/x.jpg' }))), []);
});

// --- cron handler -----------------------------------------------------------

/** Keeps rows and applies the claim the way the SQL does. */
class FakeStore {
  rows: PicksSubscriber[];
  sentIds: unknown[] = [];
  checked: unknown[] = [];
  constructor(rows: PicksSubscriber[]) { this.rows = rows.map((r) => ({ ...r })); }
  private due(r: PicksSubscriber, now: Date) {
    return !r.picks_sent_at || now.getTime() - new Date(r.picks_sent_at).getTime() > RESEND_GAP_MS;
  }
  async dueSubscribers(limit: number, now: Date) {
    return this.rows.filter((r) => this.due(r, now)).slice(0, limit).map((r) => ({ ...r }));
  }
  async signals() { return RAW; }
  async markChecked(id: number | string, now: Date) { this.checked.push([id, now]); }
  async claim(id: number | string, now: Date) {
    const r = this.rows.find((x) => x.id === id)!;
    if (!this.due(r, now)) return false;
    r.picks_sent_at = now;
    return true;
  }
  async release(id: number | string, previous: Date | string | null) { this.rows.find((x) => x.id === id)!.picks_sent_at = previous; }
  async recordSent(id: number | string, history: unknown) { this.sentIds.push([id, history]); }
}

function harness(result: MailResult | ((m: MailInput) => Promise<MailResult>), subs: PicksSubscriber[] = [SUB], catalogue = async (_r: string): Promise<CatalogueRow[] | null> => CATALOGUE) {
  const store = new FakeStore(subs);
  const sent: MailInput[] = [];
  const { createPicksHandler } = require(path.join(process.cwd(), '.test-build/pages/api/cron/personal-picks.js'));
  const handler = createPicksHandler({
    openStore: async () => store,
    owner: async (req: any) => req.headers.cookie === 'owner',
    catalogue,
    copy: async () => null,
    hebrewTitles: async (_r: string, items: unknown[]) => items,
    send: async (m: MailInput) => { sent.push(m); return typeof result === 'function' ? result(m) : result; },
  });
  const run = async (query: Record<string, string> = {}, headers: Record<string, string> = { authorization: 'Bearer s' }, env: Record<string, string> = { CRON_SECRET: 's', ADMIN_TOKEN: 'admin' }) => {
    const saved = { ...process.env };
    delete process.env.CRON_SECRET;
    delete process.env.ADMIN_TOKEN;
    Object.assign(process.env, env);
    let status = 0;
    let body: any;
    const res = { setHeader() {}, status(c: number) { status = c; return res; }, json(b: unknown) { body = b; return res; } };
    try { await handler({ query, headers }, res); } finally { process.env = saved; }
    return { status, body };
  };
  return { run, store, sent };
}

test('a successful send claims the week and records the sent ids', async () => {
  const h = harness({ ok: true, id: 'x' });
  const { status, body } = await h.run();
  assert.equal(status, 200);
  assert.equal(body.sent, 1);
  assert.equal(h.sent[0].kind, 'marketing');
  assert.ok(h.store.rows[0].picks_sent_at);
  const [, history] = h.store.sentIds[0] as [unknown, Array<{ ids: string[] }>];
  assert.ok(history[0].ids.length >= 3);
  assert.equal((await h.run()).body.subscribers, 0, 'not due again this week');
});

test('overlapping runs mail a subscriber once', async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => { release = r; });
  const h = harness(async () => { await gate; return { ok: true, id: 'x' }; });
  // Both runs read the due list before either has claimed anyone.
  h.store.dueSubscribers = async () => [{ ...SUB }];
  const first = h.run();
  await new Promise((r) => setTimeout(r, 20));
  const second = await h.run();
  release();
  await first;
  assert.equal(h.sent.length, 1);
  assert.deepEqual(second.body.skipped, { sent_by_another_run: 1 });
});

test('one address in two regions gets one mail a run', async () => {
  const h = harness({ ok: true, id: 'x' }, [SUB, { ...SUB, id: 9, email: 'ann@example.com', region: 'uk' }]);
  await h.run();
  assert.equal(h.sent.length, 1);
});

test('a run-wide refusal answers 503 and marks nobody sent', async () => {
  const h = harness({ ok: false, reason: 'no_postal_address' }, [SUB, { ...SUB, id: 8, email: 'bo@example.com' }]);
  const r = await h.run();
  assert.equal(r.status, 503);
  assert.equal(r.body.error, 'no_postal_address');
  assert.equal(h.sent.length, 1, 'stops at the first run-wide refusal');
  assert.ok(h.store.rows.every((x) => !x.picks_sent_at), 'claims are given back');
  assert.equal(h.store.sentIds.length, 0);
});

test('a per-person refusal is a skip; failures make the run a 500 and give the claim back', async () => {
  const one = harness({ ok: false, reason: 'unsubscribed' });
  const r = await one.run();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.skipped, { unsubscribed: 1 });

  const failing = harness({ ok: false, reason: 'send_failed', status: 500, body: '' }, [SUB, { ...SUB, id: 8, email: 'bo@example.com' }]);
  const f = await failing.run();
  assert.equal(f.status, 500);
  assert.equal(f.body.failed, 2);
  assert.ok(failing.store.rows.every((x) => !x.picks_sent_at));
  assert.equal(failing.store.sentIds.length, 0);
});

test('one region\'s throwing catalogue does not stop the others', async () => {
  const h = harness({ ok: true, id: 'x' }, [{ ...SUB, region: 'de', email: 'de@example.com', id: 2 }, SUB], async (r) => {
    if (r === 'de') throw new Error('catalogue down');
    return CATALOGUE;
  });
  const { status, body } = await h.run();
  assert.equal(status, 500);
  assert.equal(body.failed, 1);
  assert.equal(body.sent, 1);
  assert.equal(h.sent[0].to.region, 'us');
});

test('the run stops taking subscribers at the deadline and says how many were left', async () => {
  const store = new FakeStore([SUB, { ...SUB, id: 8, email: 'bo@example.com' }]);
  const { createPicksHandler } = require(path.join(process.cwd(), '.test-build/pages/api/cron/personal-picks.js'));
  const handler = createPicksHandler({
    openStore: async () => store, catalogue: async () => CATALOGUE, copy: async () => null,
    hebrewTitles: async (_r: string, items: unknown[]) => items,
    send: async () => { await new Promise((r) => setTimeout(r, 30)); return { ok: true, id: 'x' }; },
    deadlineMs: 10,
  });
  let body: any;
  const res = { setHeader() {}, status() { return res; }, json(b: unknown) { body = b; return res; } };
  const saved = process.env.CRON_SECRET;
  process.env.CRON_SECRET = 's';
  try { await handler({ query: {}, headers: { authorization: 'Bearer s' } }, res); } finally { process.env.CRON_SECRET = saved; }
  assert.equal(body.sent, 1);
  assert.equal(body.left, 1);
});

test('without CRON_SECRET or ADMIN_TOKEN nothing gets in', async () => {
  const h = harness({ ok: true, id: 'x' });
  assert.equal((await h.run({}, { authorization: 'Bearer ' }, {})).status, 401);
  assert.equal((await h.run({}, { authorization: 'Bearer undefined' }, {})).status, 401);
  assert.equal((await h.run({ dry: '1' }, { 'x-admin-token': '' }, {})).status, 401);
  assert.equal((await h.run({ dry: '1' }, { 'x-admin-token': 'undefined' }, {})).status, 401);
  assert.equal(h.sent.length, 0);
});

test('the admin dry run previews with masked emails and sends or writes nothing', async () => {
  const h = harness({ ok: true, id: 'x' });
  assert.equal((await h.run({ dry: '1' }, {})).status, 401);
  assert.equal((await h.run({}, { 'x-admin-token': 'admin' })).status, 401, 'the admin token sends nothing');
  assert.equal((await h.run({ dry: '1' }, { 'x-admin-token': 'admin' })).status, 401, 'a preview says what people bought, so the token alone is refused');
  assert.equal((await h.run({}, { cookie: 'owner' })).status, 401, 'the owner may preview, not send');
  const { status, body } = await h.run({ dry: '1' }, { cookie: 'owner' });
  assert.equal(status, 200);
  assert.equal(h.sent.length, 0);
  assert.equal(h.store.sentIds.length, 0);
  assert.equal(h.store.checked.length, 0);
  assert.ok(!h.store.rows[0].picks_sent_at);
  const p = body.previews[0];
  assert.equal(p.email, 'A***@Example.com');
  assert.equal(p.tier, 'similar');
  assert.equal(p.seeds[0], 'power bank model1');
  assert.ok(p.picks.length >= 3);
  assert.ok(!JSON.stringify(body).includes('Ann@'));
});

// --- mail health -------------------------------------------------------------

test('mail health reports domains without leaking the key, the from-address or the postal address', async () => {
  const env = { RESEND_API_KEY: 're_SECRET123', RESEND_FROM_EMAIL: 'Shopli <deals@mail.tryshopli.com>', MAIL_POSTAL_ADDRESS: '1 Secret St', CRON_SECRET: 'cs' };
  const seen: string[] = [];
  const ok = await mailHealth(env, async (url, init) => {
    seen.push(`${init.method} ${url}`);
    return { ok: true, status: 200, text: async () => JSON.stringify({ data: [{ name: 'mail.tryshopli.com', status: 'verified', id: 'd1' }] }) };
  });
  assert.deepEqual(seen, ['GET https://api.resend.com/domains']);
  assert.deepEqual(ok, {
    fromDomain: 'mail.tryshopli.com',
    postalAddressSet: true,
    cronSecretSet: true,
    keySet: true,
    canListDomains: true,
    domains: [{ name: 'mail.tryshopli.com', status: 'verified' }],
    fromDomainVerified: true,
  });
  const restricted = await mailHealth(env, async () => ({ ok: false, status: 401, text: async () => '{"name":"restricted_api_key"}' }));
  assert.equal((restricted as { canListDomains?: boolean }).canListDomains, false);
  assert.equal((restricted as { resendStatus?: number }).resendStatus, 401);
  for (const r of [ok, restricted]) {
    const s = JSON.stringify(r);
    for (const secret of ['re_SECRET123', 'deals@', '1 Secret St', 'cs"']) assert.ok(!s.includes(secret), secret);
  }
});
