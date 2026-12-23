import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NextApiRequest, NextApiResponse } from 'next';
import { cronRoute, leaseSeconds, takeLease } from '../lib/cron-lease';

/** cron_leases behind the driver's tagged-template call, on a clock the test moves. */
function leases() {
  const rows = new Map<string, { holder: string; expires: number }>();
  const state = { now: 0, exists: true };
  const sql = async (s: TemplateStringsArray, ...v: any[]): Promise<any[]> => {
    const q = s.join('?');
    if (q.includes('CREATE TABLE')) { state.exists = true; return []; }
    if (!state.exists) throw Object.assign(new Error('relation "cron_leases" does not exist'), { code: '42P01' });
    if (q.includes('INSERT INTO cron_leases')) {
      const [job, holder, seconds] = v;
      const held = rows.get(job);
      if (held && held.expires > state.now) return [];
      rows.set(job, { holder, expires: state.now + seconds });
      return [{ holder }];
    }
    const [job, holder] = v;
    const held = rows.get(job);
    if (held?.holder === holder) held.expires = state.now;
    return [];
  };
  return { sql, rows, state };
}

const cron = { headers: { authorization: 'Bearer s' }, query: {} } as unknown as NextApiRequest;
function answer() {
  const sent: { status: number; body: any } = { status: 0, body: null };
  const res = { status(c: number) { sent.status = c; return res; }, json(b: unknown) { sent.body = b; return res; } } as unknown as NextApiResponse;
  return { sent, res };
}
const secret = process.env.CRON_SECRET;
beforeEach(() => { process.env.CRON_SECRET = 's'; });
afterEach(() => { if (secret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = secret; });

test('a second run while one is going returns at once, says so, and the next one after it runs', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const { sql } = leases();
  let runs = 0;
  let finish = () => {};
  const route = cronRoute('refresh-prices', async (_req, res) => {
    runs++;
    await new Promise<void>((resolve) => { finish = resolve; });
    res.status(200).json({ ran: true });
  }, () => sql);
  const [first, second, third] = [answer(), answer(), answer()];
  const going = route(cron, first.res);
  await new Promise((r) => setImmediate(r));
  await route(cron, second.res);
  assert.deepEqual(second.sent, { status: 200, body: { skipped: 'still running' } });
  assert.deepEqual(warn.mock.calls[0].arguments, ['[CRON] skipped, still running', 'refresh-prices']);
  assert.equal(runs, 1);
  finish();
  await going;
  assert.deepEqual(first.sent.body, { ran: true });
  const after = route(cron, third.res);
  await new Promise((r) => setImmediate(r));
  finish();
  await after;
  assert.equal(runs, 2);
});

test('a lease left by a crashed run is taken over once it expires, and the crashed run cannot end the new one', async () => {
  const { sql, rows, state } = leases();
  assert.equal(await takeLease(sql, 'prewarm', 'crashed', 330), true);
  state.now = 329;
  assert.equal(await takeLease(sql, 'prewarm', 'next', 330), false);
  state.now = 330;
  assert.equal(await takeLease(sql, 'prewarm', 'next', 330), true);
  assert.equal(rows.get('prewarm')!.holder, 'next');
});

test('a run that throws frees its lease and still fails', async () => {
  const { sql, rows, state } = leases();
  const route = cronRoute('prewarm', async () => { throw new Error('boom'); }, () => sql);
  await assert.rejects(route(cron, answer().res), /boom/);
  assert.equal(rows.get('prewarm')!.expires, state.now);
});

test('the first run ever creates the table', async () => {
  const { sql, state } = leases();
  state.exists = false;
  assert.equal(await takeLease(sql, 'prewarm', 'a', 330), true);
  assert.equal(await takeLease(sql, 'prewarm', 'b', 330), false);
});

test('a lease that cannot be read does not cost the day its run', async (t) => {
  const error = t.mock.method(console, 'error', () => {});
  let ran = false;
  await cronRoute('prewarm', () => { ran = true; }, () => async () => { throw new Error('down'); })(cron, answer().res);
  assert.equal(ran, true);
  assert.match(String(error.mock.calls[0].arguments[0]), /lease not read/);
});

test('a caller without the secret never touches the lease', async () => {
  const { sql, rows } = leases();
  const { sent, res } = answer();
  await cronRoute('prewarm', (_req, r) => r.status(401).json({}), () => sql)({ headers: {}, query: {} } as unknown as NextApiRequest, res);
  assert.equal(sent.status, 401);
  assert.equal(rows.size, 0);
});

test('every scheduled job takes a lease under its own name that outlasts its time limit', () => {
  const config = JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8'));
  for (const { path } of config.crons) {
    const job = path.replace('/api/cron/', '');
    assert.match(readFileSync(join(process.cwd(), `pages/api/cron/${job}.ts`), 'utf8'), new RegExp(`export default cronRoute\\('${job}', `), job);
    const limit = config.functions[`pages/api/cron/${job}.ts`].maxDuration;
    assert.ok(leaseSeconds(job) > limit && leaseSeconds(job) <= limit + 60, job);
  }
});

test('runs of the product snapshot start further apart than one may last', () => {
  const config = JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8'));
  const minutes = config.crons.filter((c: any) => c.path === '/api/cron/watched-snapshot')
    .map((c: any) => { const [m, h] = c.schedule.split(' ').map(Number); return h * 60 + m; }).sort((a: number, b: number) => a - b);
  for (let i = 1; i < minutes.length; i++) assert.ok((minutes[i] - minutes[i - 1]) * 60 > leaseSeconds('watched-snapshot'));
});
