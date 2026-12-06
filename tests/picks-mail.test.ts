import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  buildPicksEmail,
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
  watch: [{ email: 'ann@example.com', product_id: '1004' }],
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
  assert.equal(hrefs.length, plan.items.length);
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

// --- cron handler -----------------------------------------------------------

function harness(result: MailResult, subs: PicksSubscriber[] = [SUB]) {
  const marked: unknown[] = [];
  const sent: MailInput[] = [];
  const store = {
    dueSubscribers: async () => subs,
    signals: async () => RAW,
    markSent: async (...args: unknown[]) => { marked.push(args); },
  };
  const { createPicksHandler } = require(path.join(process.cwd(), '.test-build/pages/api/cron/personal-picks.js'));
  const handler = createPicksHandler({
    openStore: async () => store,
    catalogue: async () => CATALOGUE,
    copy: async () => null,
    hebrewTitles: async (_r: string, items: unknown[]) => items,
    send: async (m: MailInput) => { sent.push(m); return result; },
  });
  const run = async (query: Record<string, string> = {}, headers: Record<string, string> = { authorization: 'Bearer s' }) => {
    const saved = { ...process.env };
    Object.assign(process.env, { CRON_SECRET: 's', ADMIN_TOKEN: 'admin' });
    let status = 0;
    let body: any;
    const res = { setHeader() {}, status(c: number) { status = c; return res; }, json(b: unknown) { body = b; return res; } };
    try { await handler({ query, headers }, res); } finally { process.env = saved; }
    return { status, body };
  };
  return { run, marked, sent };
}

test('a successful send records picks_sent_at and the sent ids', async () => {
  const h = harness({ ok: true, id: 'x' });
  const { status, body } = await h.run();
  assert.equal(status, 200);
  assert.equal(body.sent, 1);
  assert.equal(h.sent[0].kind, 'marketing');
  assert.equal(h.marked.length, 1);
  const [, history] = h.marked[0] as [unknown, Array<{ ids: string[] }>];
  assert.ok(history[0].ids.length >= 3);
});

test('a refused or failed send writes nothing, and failures make the run a 500', async () => {
  const refused = harness({ ok: false, reason: 'no_postal_address' });
  const r = await refused.run();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.refused, { no_postal_address: 1 });
  assert.equal(refused.marked.length, 0);

  const failing = harness({ ok: false, reason: 'send_failed', status: 500, body: '' }, [SUB, { ...SUB, id: 8, email: 'bo@example.com' }]);
  const f = await failing.run();
  assert.equal(f.status, 500);
  assert.equal(f.body.failed, 2);
  assert.equal(failing.marked.length, 0);
});

test('subscribers mailed in the last six days are skipped', async () => {
  const h = harness({ ok: true, id: 'x' }, [{ ...SUB, picks_sent_at: ago(2) }]);
  const { body } = await h.run();
  assert.deepEqual(body.skipped, { sent_this_week: 1 });
  assert.equal(h.sent.length, 0);
});

test('the admin dry run previews with masked emails and sends or writes nothing', async () => {
  const h = harness({ ok: true, id: 'x' });
  assert.equal((await h.run({ dry: '1' }, {})).status, 401);
  assert.equal((await h.run({}, { 'x-admin-token': 'admin' })).status, 401, 'the admin token only opens the dry run');
  const { status, body } = await h.run({ dry: '1' }, { 'x-admin-token': 'admin' });
  assert.equal(status, 200);
  assert.equal(h.sent.length, 0);
  assert.equal(h.marked.length, 0);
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
