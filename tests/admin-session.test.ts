import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CODE_TRIES, CODES_PER_HOUR, SESSION_COOKIE, STEP_COOKIE, adminPage } from '../lib/admin-session';
import { isAdminPath } from '../lib/admin-path';

const SECRET = 'a-long-admin-token';
const OWNER = 'owner@example.com';
const routes = readdirSync(join(process.cwd(), 'pages/api/admin')).map((f) => f.replace(/\.ts$/, ''));
const PRIVATE = ['ali-calls', 'earnings', 'import', 'learning', 'logout', 'overview', 'next-picks', 'signups'];
const load = (path: string) => require(join(process.cwd(), '.test-build', path)).default;
const env = { ...process.env };
const realFetch = globalThis.fetch;

type Row = { id_hash: string; kind: string; code_hash: string | null; tries: number; created: number; expires: number };
let table: Row[];
let mails: any[];
let dbDown = false;
let mailDown = false;

/** Answers the sign-in statements the way Postgres does; any other query gets no rows. */
function answer(q: string, p: any[]): any[] {
  const live = (r: Row) => r.expires > Date.now();
  if (q.includes('INTO cron_leases')) return [{ holder: 'this run' }];
  if (q.includes('SELECT 1 AS ok')) return table.some((r) => r.id_hash === p[0] && r.kind === 'session' && live(r)) ? [{ ok: 1 }] : [];
  if (q.includes('UPDATE admin_sign_ins')) {
    const r = table.find((x) => x.id_hash === p[0] && x.kind === 'code' && live(x) && x.tries < Number(p[1]));
    if (!r) return [];
    r.tries++;
    return [{ code_hash: r.code_hash }];
  }
  if (q.includes('WITH used')) {
    const at = table.findIndex((r) => r.id_hash === p[0] && r.kind === 'code');
    if (at < 0) return [];
    table.splice(at, 1);
    table.push({ id_hash: p[1], kind: 'session', code_hash: null, tries: 0, created: Date.now(), expires: Date.now() + Number(p[2]) * 3600000 });
    return [{ id_hash: p[1] }];
  }
  if (q.includes("INSERT INTO admin_sign_ins (id_hash, kind, code_hash")) {
    if (table.filter((r) => r.kind === 'code').length >= Number(p[3])) return [];
    table.push({ id_hash: p[0], kind: 'code', code_hash: p[1], tries: 0, created: Date.now(), expires: Date.now() + Number(p[2]) * 60000 });
    return [{ id_hash: p[0] }];
  }
  if (q.includes("DELETE FROM admin_sign_ins WHERE kind = 'session'")) table = table.filter((r) => r.kind !== 'session');
  return [];
}

beforeEach(() => {
  table = []; mails = []; dbDown = false; mailDown = false;
  Object.assign(process.env, { ADMIN_TOKEN: SECRET, ADMIN_EMAIL: OWNER, CRON_SECRET: 'cron', RESEND_API_KEY: 'k', RESEND_FROM_EMAIL: 'hello@example.com', DATABASE_URL: 'postgres://u:p@ep-fake.localhost.test/db' });
  delete process.env.NEON_DATABASE_URL;
  globalThis.fetch = (async (input: any, init: any) => {
    const url = String(input?.url ?? input);
    if (url.includes('api.resend.com')) {
      if (mailDown) return new Response('{}', { status: 500 });
      mails.push(JSON.parse(init.body));
      return new Response('{"id":"m"}');
    }
    if (!url.endsWith('/sql')) return new Response('{}', { status: 503 });
    if (dbDown) return new Response('{"message":"down"}', { status: 500 });
    const { query, params } = JSON.parse(init.body);
    const rows = answer(query, params ?? []);
    const names = Object.keys(rows[0] ?? {});
    return new Response(JSON.stringify({ command: 'SELECT', rowCount: rows.length, rowAsArray: true, fields: names.map((name) => ({ name, dataTypeID: 25 })), rows: rows.map((r) => names.map((n) => r[n])) }));
  }) as typeof fetch;
});
afterEach(() => { process.env = { ...env }; globalThis.fetch = realFetch; });

const HERE = { host: 'shop.test', origin: 'https://shop.test' };
async function call(handler: any, req: any) {
  const out: any = { status: 200, headers: {}, body: undefined };
  const res: any = {
    setHeader(k: string, v: unknown) { out.headers[k] = v; return res; },
    status(c: number) { out.status = c; return res; },
    json(b: unknown) { out.body = b; return res; },
    send(b: unknown) { out.body = b; return res; },
    end() { return res; },
  };
  await handler({ method: 'GET', headers: {}, query: {}, cookies: {}, ...req }, res);
  return out;
}
const api = (r: string, req: any = {}) => call(load(`pages/api/admin/${r}.js`), req);

let ip = 0;
/** Each call comes from a new address unless one is given, so only the test about guessing meets that limit. */
const login = (body: any, cookies = {}, more: any = {}) => api('login', { method: 'POST', headers: { ...HERE, 'x-real-ip': `10.0.0.${++ip}`, ...more }, cookies, body });
const valueOf = (set: string) => set.split(';')[0].split('=')[1];
const codeIn = (mail: any) => /code is (\d{8})\./.exec(mail.text)![1];

async function askCode() {
  const out = await login({ token: SECRET });
  assert.equal(out.status, 200);
  return { step: { [STEP_COOKIE]: valueOf(out.headers['Set-Cookie']) }, code: codeIn(mails[mails.length - 1]), out };
}
async function signIn() {
  const { step, code } = await askCode();
  const out = await login({ code }, step);
  assert.equal(out.status, 200);
  return { cookies: { [SESSION_COOKIE]: valueOf(out.headers['Set-Cookie'][0]) }, set: out.headers['Set-Cookie'][0] as string, step, code };
}

test('the token alone signs nobody in: it only sends a code to the owner', async () => {
  const { step, out } = await askCode();
  assert.deepEqual(out.body, { codeSent: true });
  assert.ok(!String(out.headers['Set-Cookie']).includes(`${SESSION_COOKIE}=`));
  assert.deepEqual(mails[0].to, [OWNER]);
  assert.match(mails[0].text, /If that was not you, change ADMIN_TOKEN/);
  assert.equal((await api('overview', { cookies: { [SESSION_COOKIE]: step[STEP_COOKIE] } })).status, 401, 'the first cookie is no session');
  assert.ok(!JSON.stringify(out).includes(codeIn(mails[0])), 'the code is only in the email');
});

test('private data refuses the bare token, and opens for the owner', async () => {
  for (const r of PRIVATE) assert.equal((await api(r, { headers: { 'x-admin-token': SECRET } })).status, 401, r);
  const { cookies } = await signIn();
  for (const r of PRIVATE) assert.notEqual((await api(r, { cookies })).status, 401, r);
  assert.ok((await api('import', { cookies })).body.template);
});

test('somebody who has the token cannot make a session of their own', async () => {
  const expires = String(Date.now() + 86400000);
  const signed = `${expires}.${createHmac('sha256', SECRET).update(`shopli-admin-session.${expires}`).digest('base64url')}`;
  for (const forged of [signed, SECRET, 'a'.repeat(43), '']) assert.equal((await api('signups', { cookies: { [SESSION_COOKIE]: forged } })).status, 401, forged);
});

test('a code works once, in the browser that asked for it', async () => {
  const { step, code } = await askCode();
  assert.equal((await login({ code })).status, 401, 'no first step');
  assert.equal((await login({ code }, { [STEP_COOKIE]: 'b'.repeat(43) })).status, 401, 'another browser');
  assert.equal((await login({ code: ['x'] }, step)).status, 401);
  assert.equal((await login({ code }, step)).status, 200);
  assert.equal((await login({ code }, step)).status, 401, 'used');
});

test('a code dies after its time or too many wrong tries, and only a few are sent an hour', async () => {
  const late = await askCode();
  table[0].expires = Date.now() - 1;
  assert.equal((await login({ code: late.code }, late.step)).status, 401, 'late');
  const { step, code } = await askCode();
  const wrong = code === '00000000' ? '00000001' : '00000000';
  for (let i = 0; i < CODE_TRIES; i++) assert.equal((await login({ code: wrong }, step)).status, 401);
  assert.equal((await login({ code }, step)).status, 401, 'the right code after too many wrong ones');
  for (let i = 2; i < CODES_PER_HOUR; i++) await askCode();
  assert.equal((await login({ token: SECRET })).status, 429);
  assert.equal(mails.length, CODES_PER_HOUR);
});

test('signing in sets a cookie scripts cannot read, and the table holds neither it nor the code', async () => {
  const { set, cookies, code } = await signIn();
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(set.includes(part), part);
  const stored = JSON.stringify(table);
  assert.ok(!stored.includes(cookies[SESSION_COOKIE]) && !stored.includes(code));
});

test('a session ends when it is old, when the token changes and when the owner signs out anywhere', async () => {
  const a = await signIn();
  const b = await signIn();
  process.env.ADMIN_TOKEN = 'a-new-admin-token';
  assert.equal((await api('overview', { cookies: a.cookies })).status, 401, 'changed token');
  process.env.ADMIN_TOKEN = SECRET;
  assert.equal((await api('logout', { method: 'POST', headers: HERE, cookies: a.cookies })).status, 200);
  assert.equal((await api('import', { cookies: b.cookies })).status, 401, 'the other browser too');
  const c = await signIn();
  table.find((r) => r.kind === 'session')!.expires = Date.now() - 1;
  assert.equal((await api('import', { cookies: c.cookies })).status, 401, 'old');
});

test('guesses from one address are stopped, and another site cannot start a sign-in', async () => {
  const tries = [];
  for (let i = 0; i < 7; i++) tries.push((await login({ token: i ? 'guess' : undefined }, {}, { 'x-real-ip': '9.9.9.9' })).status);
  assert.deepEqual(tries, [401, 401, 401, 401, 401, 401, 429]);
  assert.equal((await login({ token: SECRET }, {}, { origin: 'https://evil.test' })).status, 403);
  assert.equal(mails.length, 0);
});

test('with no owner address, no mail or no database, nobody gets in', async () => {
  delete process.env.ADMIN_EMAIL;
  assert.equal((await login({ token: SECRET })).status, 503);
  assert.equal((await login({ token: 'wrong' })).status, 401, 'setup is told only to a caller with the token');
  process.env.ADMIN_EMAIL = OWNER;
  mailDown = true;
  const unsent = await login({ token: SECRET });
  assert.equal(unsent.status, 502);
  assert.equal(unsent.headers['Set-Cookie'], undefined);
  const { cookies } = await (mailDown = false, signIn());
  dbDown = true;
  assert.equal((await login({ token: SECRET })).status, 500);
  await assert.rejects(api('signups', { cookies }));
});

test('another site cannot post with the owner\'s cookie', async () => {
  const { cookies } = await signIn();
  const post = (headers: any) => api('import', { method: 'POST', cookies, headers, body: { csv: '' } });
  assert.equal((await post({ host: 'shop.test', origin: 'https://evil.test' })).status, 401);
  assert.equal((await post({ host: 'shop.test' })).status, 401);
  assert.equal((await post(HERE)).status, 400, 'from our own page it reaches the check on the file');
});

test('every admin route refuses a stranger, and a session starts no job', async () => {
  assert.ok(routes.length >= 15);
  const { cookies } = await signIn();
  for (const r of routes.filter((x) => x !== 'login')) {
    for (const method of ['GET', 'POST']) assert.equal((await api(r, { method, headers: HERE })).status, 401, `${method} ${r}`);
    if (!PRIVATE.includes(r) && r !== 'trend-monitor') assert.equal((await api(r, { cookies })).status, 401, `session on ${r}`);
  }
  for (const job of ['indexnow', 'google-trends', 'personal-picks']) assert.equal((await call(load(`pages/api/cron/${job}.js`), { cookies })).status, 401, job);
});

test('the picks preview, which says what people bought, needs the full sign-in', async () => {
  const picks = load('pages/api/cron/personal-picks.js');
  assert.equal((await call(picks, { query: { dry: '1' }, headers: { 'x-admin-token': SECRET } })).status, 401);
  const { cookies } = await signIn();
  assert.equal((await call(picks, { query: { dry: '1' }, cookies })).status, 200);
  assert.equal((await call(picks, { cookies })).status, 401, 'a session cannot start the send');
});

test('our own scripts still read the trend monitor with the token', async () => {
  assert.equal((await api('trend-monitor', { headers: { 'x-admin-token': SECRET } })).status, 200);
});

test('every admin page decides on the server whether to show more than the sign-in form', async () => {
  const pages = readdirSync(join(process.cwd(), 'pages/admin'));
  for (const f of pages) {
    const src = readFileSync(join(process.cwd(), 'pages/admin', f), 'utf8');
    assert.match(src, /export const getServerSideProps = adminPage;/, f);
    assert.match(src, /<AdminShell signedIn=\{signedIn\}/, f);
  }
  const headers: Record<string, string> = {};
  const res = { setHeader: (k: string, v: string) => { headers[k] = v; } };
  const visit = (cookies: any, resolvedUrl: string) => adminPage({ req: { headers: {}, cookies }, res, resolvedUrl } as any);
  assert.deepEqual(await visit({}, '/admin?x=1'), { props: { signedIn: false } });
  assert.deepEqual(await visit({}, '/admin/signups'), { redirect: { destination: '/admin', permanent: false } });
  const { cookies } = await signIn();
  assert.deepEqual(await visit(cookies, '/admin/signups'), { props: { signedIn: true } });
  dbDown = true;
  assert.deepEqual(await visit(cookies, '/admin/signups'), { props: { signedIn: false, down: true } });
  assert.equal(headers['Cache-Control'], 'private, no-store');
});

test('admin pages load no analytics', () => {
  assert.ok(isAdminPath('/admin') && isAdminPath('/admin/signups'));
  assert.ok(!isAdminPath('/administer') && !isAdminPath('/[region]'));
  assert.match(readFileSync('pages/_app.tsx', 'utf8'), /isAdminPath\(props\.router\.pathname\) \? <props\.Component/);
  assert.match(readFileSync('pages/_document.tsx', 'utf8'), /\{!admin && \(\s*<>\s*\{\/\* PostHog analytics/);
  assert.ok(!existsSync('pages/api/admin/price-alerts.ts'));
});

test('the admin content policy names no other company', async () => {
  const rules = await require(join(process.cwd(), 'next.config.js')).base.headers();
  const csp = rules.find((r: any) => r.source === '/admin/:path*').headers.find((h: any) => h.key === 'Content-Security-Policy').value;
  assert.doesNotMatch(csp, /https:/);
  assert.match(csp, /frame-ancestors 'none'/);
});
