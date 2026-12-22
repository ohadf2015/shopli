import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildMessage, MailEnv, MailFetch, MailKind, Recipient, sendMail, signToken, verifyToken } from '../lib/mail';
import { consentScope, MAIL_COPY } from '../lib/mail-copy';
import type { WatchRow, WatchStore } from '../lib/price-watch';

const ENV: MailEnv = {
  RESEND_API_KEY: 'k',
  RESEND_FROM_EMAIL: 'Shopli <deals@example.com>',
  CRON_SECRET: 'secret',
  MAIL_POSTAL_ADDRESS: '1 Example St, Tel Aviv',
};
const CONFIRMED: Recipient = {
  id: 7,
  email: 'a@example.com',
  region: 'us',
  country: 'US',
  subscribed_at: '2026-12-01T00:00:00Z',
  consent_at: '2026-12-01T00:00:00Z',
  confirmed_at: '2026-12-01T01:00:00Z',
  confirm_sent_at: '2026-12-01T00:00:00Z',
};
const MAIL = { subject: 'New picks', html: '<p>hi</p>', text: 'hi' };

function fakeFetch(status = 200, body = '{"id":"re_1"}') {
  const calls: Array<{ url: string; payload: any }> = [];
  const f: MailFetch = async (url, init) => {
    calls.push({ url, payload: JSON.parse(init.body) });
    return { ok: status < 300, status, text: async () => body };
  };
  return { f, calls };
}

async function send(to: Recipient, kind: MailKind, env: MailEnv = ENV, subject = MAIL.subject) {
  const { f, calls } = fakeFetch();
  const r = await sendMail({ to, kind, ...MAIL, subject }, { fetch: f, env });
  return { r, calls };
}

test('a token round-trips and rejects tampering, the wrong purpose and the wrong key', () => {
  const t = signToken(42, 'unsubscribe', 's');
  assert.equal(verifyToken(t, 'unsubscribe', 's'), '42');
  assert.equal(verifyToken(t.replace(/^42/, '43'), 'unsubscribe', 's'), null);
  const sig = t.split('.')[1];
  assert.equal(verifyToken(`42.${sig[0] === 'A' ? 'B' : 'A'}${sig.slice(1)}`, 'unsubscribe', 's'), null);
  assert.equal(verifyToken(t, 'confirm', 's'), null);
  assert.equal(verifyToken(t, 'unsubscribe', 'other'), null);
  assert.equal(verifyToken(t, 'unsubscribe', undefined), null);
  assert.equal(verifyToken(undefined, 'unsubscribe', 's'), null);
  assert.equal(verifyToken(`${t}x`, 'unsubscribe', 's'), null);
});

test('every refusal reason, and nothing reaches Resend when refused', async () => {
  const cases: Array<[Recipient, MailKind, MailEnv, string]> = [
    [{ ...CONFIRMED, email: 'Name <a@example.com>' }, 'alert', ENV, 'invalid_email'],
    [{ ...CONFIRMED, unsubscribed_at: '2026-12-02T00:00:00Z' }, 'alert', ENV, 'unsubscribed'],
    [CONFIRMED, 'confirm', ENV, 'already_confirmed'],
    [{ ...CONFIRMED, confirmed_at: null }, 'confirm', ENV, 'confirm_already_sent'],
    [{ ...CONFIRMED, consent_at: null }, 'marketing', ENV, 'no_consent'],
    [{ ...CONFIRMED, confirmed_at: null }, 'marketing', ENV, 'not_confirmed'],
    [{ ...CONFIRMED, confirmed_at: null }, 'alert', ENV, 'not_confirmed'],
    [CONFIRMED, 'marketing', { ...ENV, MAIL_POSTAL_ADDRESS: '' }, 'no_postal_address'],
    [CONFIRMED, 'alert', { ...ENV, RESEND_API_KEY: undefined }, 'not_configured'],
    [CONFIRMED, 'alert', { ...ENV, CRON_SECRET: undefined }, 'not_configured'],
  ];
  for (const [to, kind, env, reason] of cases) {
    const { r, calls } = await send(to, kind, env);
    assert.deepEqual(r, { ok: false, reason }, reason);
    assert.equal(calls.length, 0, reason);
  }
});

test('an unsubscribed address is never sent anything', async () => {
  const gone = { ...CONFIRMED, unsubscribed_at: '2026-12-02T00:00:00Z' };
  for (const kind of ['confirm', 'alert', 'marketing'] as const) {
    const { r, calls } = await send({ ...gone, confirmed_at: null, confirm_sent_at: null }, kind);
    assert.equal(r.ok, false);
    assert.equal(calls.length, 0, kind);
  }
});

test('a sign-up after unsubscribing gets exactly one confirmation', async () => {
  const back = { ...CONFIRMED, confirmed_at: null, confirm_sent_at: null, unsubscribed_at: '2026-12-02T00:00:00Z', subscribed_at: '2026-12-03T00:00:00Z' };
  assert.equal((await send(back, 'confirm')).r.ok, true);
  assert.equal((await send(back, 'alert')).r.ok, false, 'still unsubscribed until the link is clicked');
});

test('marketing is refused for every country while MAIL_POSTAL_ADDRESS is unset', async () => {
  for (const country of ['IL', 'US', 'DE', null]) {
    const { r } = await send({ ...CONFIRMED, country }, 'marketing', { ...ENV, MAIL_POSTAL_ADDRESS: undefined });
    assert.deepEqual(r, { ok: false, reason: 'no_postal_address' });
  }
});

test('Israeli marketing subjects start with the word for advertisement', async () => {
  const subjectFor = async (to: Recipient, subject = MAIL.subject, kind: MailKind = 'marketing') =>
    (await send(to, kind, ENV, subject)).calls[0].payload.subject;
  assert.equal(await subjectFor({ ...CONFIRMED, country: 'IL' }), 'פרסומת: New picks');
  assert.equal(await subjectFor({ ...CONFIRMED, country: null, region: 'il' }), 'פרסומת: New picks');
  assert.equal(await subjectFor({ ...CONFIRMED, country: 'US', region: 'il' }), 'New picks');
  assert.equal(await subjectFor({ ...CONFIRMED, country: 'IL' }, 'פרסומת: מבצע'), 'פרסומת: מבצע');
  assert.equal(await subjectFor({ ...CONFIRMED, country: 'IL' }, MAIL.subject, 'alert'), 'New picks', 'alerts are not ads');
});

test('a built message carries the unsubscribe headers, a visible link and, for marketing, the sender', () => {
  const msg = buildMessage({ to: CONFIRMED, kind: 'marketing', ...MAIL }, ENV);
  const url = msg.headers['List-Unsubscribe'].slice(1, -1);
  assert.match(url, /^https:\/\/.+\/api\/newsletter\/unsubscribe\?t=7\./);
  assert.equal(verifyToken(new URL(url).searchParams.get('t'), 'unsubscribe', ENV.CRON_SECRET), '7');
  assert.equal(msg.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.ok(msg.html.includes(`href="${url}"`));
  assert.ok(msg.text.includes(url));
  assert.ok(msg.html.includes('1 Example St, Tel Aviv') && msg.text.includes('1 Example St, Tel Aviv'));
  const alert = buildMessage({ to: CONFIRMED, kind: 'alert', ...MAIL }, ENV);
  assert.ok(alert.headers['List-Unsubscribe'] && alert.html.includes(url));
  assert.ok(!alert.text.includes('Tel Aviv'), 'the sender address is only required on marketing');
});

test('a failed send returns Resend status and body', async () => {
  const { f } = fakeFetch(422, '{"message":"bad from"}');
  const r = await sendMail({ to: CONFIRMED, kind: 'alert', ...MAIL }, { fetch: f, env: ENV });
  assert.deepEqual(r, { ok: false, reason: 'send_failed', status: 422, body: '{"message":"bad from"}' });
  const thrown = await sendMail({ to: CONFIRMED, kind: 'alert', ...MAIL }, {
    fetch: async () => { throw new Error('timeout'); },
    env: ENV,
  });
  assert.deepEqual(thrown, { ok: false, reason: 'send_failed', status: 0, body: 'timeout' });
});

test('only the deal-alerts sentence grants marketing consent', () => {
  for (const copy of Object.values(MAIL_COPY)) {
    assert.equal(consentScope(copy.consentDeals), 'deals');
    assert.equal(consentScope(copy.consentAlerts), 'alerts');
    assert.ok(!/[—–]/.test(copy.consentDeals + copy.consentAlerts), 'no dashes');
  }
  assert.equal(consentScope('I agree'), null);
});

test('the price-drop cron answers 500 when every send fails', async () => {
  const { createPriceDropHandler } = require(path.join(process.cwd(), '.test-build/pages/api/cron/price-drop.js'));
  const rows = new Map<string, WatchRow>();
  const store: WatchStore = {
    loadSubscribers: async () => [
      { ...CONFIRMED, id: 1, email: 'a@example.com', wishlistIds: ['1000001'] },
      { ...CONFIRMED, id: 2, email: 'b@example.com', wishlistIds: ['1000001'] },
    ],
    loadWatch: async (email) => new Map([...rows.values()].filter((r) => r.email === email).map((r) => [r.product_id, r])),
    upsertWatch: async (row) => { rows.set(`${row.email}|${row.product_id}`, row); },
  };
  for (const email of ['a@example.com', 'b@example.com']) {
    rows.set(`${email}|1000001`, { email, region: 'us', product_id: '1000001', baseline_price: 100, last_price: 100, last_checked_at: null, alerted_at: null });
  }
  const reported: Array<{ event: string; props: Record<string, unknown> }> = [];
  const handler = createPriceDropHandler({
    openStore: async () => store,
    fetchPrices: async () => [{ id: '1000001', title: 'Lamp', price: 50, currency: 'USD' }],
    report: async (events: Array<{ event: string; props: Record<string, unknown> }>) => { reported.push(...events); return true; },
  });
  const saved = { ...process.env };
  const realFetch = global.fetch;
  Object.assign(process.env, { CRON_SECRET: 's', DATABASE_URL: 'postgres://unused', RESEND_API_KEY: 'k', RESEND_FROM_EMAIL: 'x@example.com' });
  global.fetch = (async () => new Response('{"message":"down"}', { status: 503 })) as typeof fetch;
  let status = 0;
  let body: any;
  const res = { setHeader() {}, status(c: number) { status = c; return this; }, json(b: unknown) { body = b; return this; } };
  try {
    await handler({ query: {}, headers: { authorization: 'Bearer s' } }, res);
  } finally {
    global.fetch = realFetch;
    process.env = saved;
  }
  assert.equal(status, 500);
  assert.equal(body.ok, false);
  assert.equal(body.sendFailures, 2);
  assert.equal(body.emailsSent, 0);
  assert.deepEqual(reported.map((e) => e.event), ['price_drop_run'], 'a failed run still shows in PostHog');
  assert.equal(reported[0].props.send_failures, 2);
});
