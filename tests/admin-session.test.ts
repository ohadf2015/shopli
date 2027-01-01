import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SESSION_COOKIE, SESSION_DAYS, adminPage, newSession, validSession } from '../lib/admin-session';
import { isAdminPath } from '../lib/admin-path';

const SECRET = 'a-long-admin-token';
const API = join(process.cwd(), 'pages/api/admin');
const routes = readdirSync(API).map((f) => f.replace(/\.ts$/, ''));
const load = (path: string) => require(join(process.cwd(), '.test-build', path)).default;
const env = { ...process.env };

beforeEach(() => { process.env.ADMIN_TOKEN = SECRET; process.env.CRON_SECRET = 'cron'; delete process.env.DATABASE_URL; delete process.env.NEON_DATABASE_URL; });
afterEach(() => { process.env = { ...env }; });

async function call(handler: any, req: any) {
  const out: any = { status: 200, headers: {}, body: undefined };
  const res: any = {
    setHeader(k: string, v: string) { out.headers[k] = v; return res; },
    status(c: number) { out.status = c; return res; },
    json(b: unknown) { out.body = b; return res; },
    send(b: unknown) { out.body = b; return res; },
    end() { return res; },
  };
  await handler({ method: 'GET', headers: {}, query: {}, cookies: {}, ...req }, res);
  return out;
}
const cookies = () => ({ [SESSION_COOKIE]: newSession(SECRET) });
const HERE = { host: 'shop.test', origin: 'https://shop.test' };

test('a session is good until it expires, and only as it was signed', () => {
  const now = Date.now();
  const s = newSession(SECRET, now);
  assert.equal(validSession(s, SECRET, now), true);
  assert.equal(validSession(s, SECRET, now + SESSION_DAYS * 86400000 + 1), false, 'expired');
  const [exp, mac] = s.split('.');
  for (const bad of [`${Number(exp) + 1000}.${mac}`, `${exp}.${mac.slice(0, -1)}`, `${exp}.`, `${s}.x`, exp, '', undefined, SECRET]) assert.equal(validSession(bad, SECRET, now), false, String(bad));
  assert.equal(validSession(s, 'a-new-admin-token', now), false, 'a changed token signs everyone out');
  assert.equal(validSession(s, undefined, now), false);
  assert.ok(!s.includes(SECRET));
});

test('every admin route refuses a caller with no credentials', async () => {
  assert.ok(routes.length >= 15);
  for (const r of routes.filter((x) => x !== 'login')) {
    for (const method of ['GET', 'POST']) {
      const out = await call(load(`pages/api/admin/${r}.js`), { method, headers: HERE });
      assert.equal(out.status, 401, `${method} ${r}`);
    }
  }
});

test('a browser session opens the pages\' own routes and no job or script route', async () => {
  const opened: string[] = [];
  for (const r of routes.filter((x) => x !== 'login' && x !== 'logout')) {
    const out = await call(load(`pages/api/admin/${r}.js`), { cookies: cookies() });
    if (out.status !== 401) opened.push(r);
  }
  assert.deepEqual(opened.sort(), ['ali-calls', 'earnings', 'import', 'learning', 'overview', 'signups', 'trend-monitor']);
  for (const job of ['indexnow', 'google-trends', 'personal-picks']) {
    assert.equal((await call(load(`pages/api/cron/${job}.js`), { cookies: cookies() })).status, 401, job);
  }
});

test('the token header still works for our scripts', async () => {
  const out = await call(load('pages/api/admin/import.js'), { headers: { 'x-admin-token': SECRET } });
  assert.equal(out.status, 200);
  assert.ok(out.body.template);
});

test('another site cannot post with the owner\'s cookie', async () => {
  const post = (headers: any) => call(load('pages/api/admin/import.js'), { method: 'POST', cookies: cookies(), headers, body: { csv: '' } });
  assert.equal((await post({ host: 'shop.test', origin: 'https://evil.test' })).status, 401);
  assert.equal((await post({ host: 'shop.test' })).status, 401);
  assert.equal((await post(HERE)).status, 400, 'from our own page it reaches the check on the file');
});

test('signing in sets a cookie scripts cannot read, and repeated guesses are stopped', async () => {
  const login = load('pages/api/admin/login.js');
  const go = (ip: string, token: unknown, headers: any = HERE) => call(login, { method: 'POST', headers: { ...headers, 'x-real-ip': ip }, body: { token } });
  const ok = await go('1.1.1.1', SECRET);
  assert.equal(ok.status, 200);
  const set = ok.headers['Set-Cookie'];
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(set.includes(part), part);
  assert.ok(!set.includes(SECRET));
  assert.equal(validSession(set.split(';')[0].slice(SESSION_COOKIE.length + 1), SECRET), true);
  assert.equal((await go('1.1.1.2', SECRET, { host: 'shop.test', origin: 'https://evil.test' })).status, 403);
  const tries = [];
  for (let i = 0; i < 6; i++) tries.push((await go('1.1.1.3', i ? 'guess' : undefined)).status);
  assert.deepEqual(tries, [401, 401, 401, 401, 401, 429]);
  assert.equal((await go('1.1.1.3', SECRET)).status, 429, 'the right token waits too');
});

test('signing out clears the cookie', async () => {
  const out = await call(load('pages/api/admin/logout.js'), { method: 'POST', headers: HERE, cookies: cookies() });
  assert.equal(out.status, 200);
  assert.match(out.headers['Set-Cookie'], /=; Path=\/; Max-Age=0;/);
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
  assert.deepEqual(await adminPage({ req: { headers: {}, cookies: {} }, res } as any), { props: { signedIn: false } });
  assert.deepEqual(await adminPage({ req: { headers: {}, cookies: cookies() }, res } as any), { props: { signedIn: true } });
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
