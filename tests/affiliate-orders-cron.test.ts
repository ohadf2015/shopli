import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fetchOrders, RECENT_WINDOW_DAYS, SYNC_WINDOW_DAYS, type SyncOptions, type SyncResult } from '../lib/affiliate-orders';
import { syncCronHandler } from '../lib/affiliate-orders-cron';

function fakeRes() {
  const out: { status?: number; body?: any; headers: Record<string, string> } = { headers: {} };
  const res: any = {
    status(code: number) { out.status = code; return res; },
    json(body: any) { out.body = body; return res; },
    setHeader(k: string, v: string) { out.headers[k] = v; },
  };
  return { res, out };
}

const OK: SyncResult = { ok: true, written: 0, byStatus: {}, fetched: {}, clickJoin: 'ok', clicks: 0, attributed: 0, errors: [] };

test('the hourly sync asks for the recent window and the daily one for the full window', async () => {
  process.env.CRON_SECRET = 's3cret';
  const seen: SyncOptions[] = [];
  const sync = async (o: SyncOptions) => { seen.push(o); return OK; };
  for (const days of [RECENT_WINDOW_DAYS, SYNC_WINDOW_DAYS]) {
    const { res, out } = fakeRes();
    await syncCronHandler(days, sync)({ headers: { authorization: 'Bearer s3cret' }, query: {} } as any, res);
    assert.equal(out.status, 200);
  }
  assert.deepEqual(seen.map((o) => o.windowDays), [RECENT_WINDOW_DAYS, SYNC_WINDOW_DAYS]);
  assert.equal(seen[0].dryRun, false);
});

test('the sync route refuses a call without the cron secret and reports a failed run as 502', async () => {
  process.env.CRON_SECRET = 's3cret';
  let calls = 0;
  const sync = async () => { calls++; return { ...OK, ok: false, errors: ['x'] }; };
  const denied = fakeRes();
  await syncCronHandler(RECENT_WINDOW_DAYS, sync)({ headers: {}, query: {} } as any, denied.res);
  assert.equal(denied.out.status, 401);
  assert.equal(calls, 0);
  const failed = fakeRes();
  await syncCronHandler(RECENT_WINDOW_DAYS, sync)({ headers: { authorization: 'Bearer s3cret' }, query: { dry: '1' } } as any, failed.res);
  assert.equal(failed.out.status, 502);
});

test('the recent window starts a few days back, so today and yesterday in Pacific time are both read', async () => {
  const starts: string[] = [];
  await fetchOrders(new Date('2026-12-15T18:00:00Z'), async (_m, p) => {
    starts.push(p.start_time);
    return { aliexpress_affiliate_order_list_response: { resp_result: { resp_code: 405 } } };
  }, RECENT_WINDOW_DAYS);
  assert.equal(starts.length, 4);
  assert.equal(starts[0], '2026-12-12 10:00:00');
});

test('orders sync every hour, and never in the hour-minute slot of the full daily run', () => {
  const cfg = JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8'));
  const recent = cfg.crons.filter((c: any) => c.path === '/api/cron/affiliate-orders-recent');
  const full = cfg.crons.filter((c: any) => c.path === '/api/cron/affiliate-orders');
  assert.equal(recent.length, 1);
  assert.equal(full.length, 1);
  const [minute, hour] = recent[0].schedule.split(' ');
  assert.equal(hour, '*');
  assert.notEqual(minute, full[0].schedule.split(' ')[0]);
  assert.ok(cfg.functions['pages/api/cron/affiliate-orders-recent.ts']);
});
