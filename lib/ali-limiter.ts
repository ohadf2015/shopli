import { AsyncLocalStorage } from 'node:async_hooks';
import { waitUntil } from '@vercel/functions';
import { capped } from './api-cache';
import { callOrigin, cronSource, withOrigin, type CallOrigin } from './call-source';

/** Refusals in a row that pause a sweep. */
export const REFUSALS_TO_PAUSE = 12;
/** A sweep refused again after each of these pauses stops for the run. */
export const PAUSES_MS = [10_000, 20_000];
const MAX_BACKOFF_MS = 30_000;
const FLUSH_CALLS = 25;
const FLUSH_MS = 10_000;

/** Calls a day (UTC) after which sweeps stop. Page views and buy clicks are counted but never blocked. */
export const DAILY_CALLS = Number(process.env.ALIEXPRESS_DAILY_CALLS) || 120_000;

export const STOPPED = { error_response: { code: 'ApiCallLimit', msg: 'sweep stopped' } };

/** True when AliExpress refused the call for calling too often, as opposed to failing. */
export function isLimitError(body: any): boolean {
  const e = body?.error_response;
  return !!e && /CallLimit|call limited|exceeds the limit/i.test(`${e.code} ${e.sub_code} ${e.msg}`);
}

/** Exponential wait with jitter, never shorter than the ban AliExpress names in its answer. */
export function backoffMs(attempt: number, body?: any, random = Math.random): number {
  const ban = Number(/last (\d+) second/i.exec(String(body?.error_response?.msg ?? ''))?.[1] ?? 0) * 1000;
  return Math.min(MAX_BACKOFF_MS, Math.max(ban, 1000 * 2 ** attempt) + Math.round(random() * 600));
}

export interface Sweep {
  name: string;
  calls: number;
  refused: number;
  inARow: number;
  pauses: number;
  resumeAt: number;
  stopped: false | 'refused' | 'budget';
  sleep: (ms: number) => Promise<void>;
}

const context = new AsyncLocalStorage<Sweep>();
export const currentSweep = (): Sweep | undefined => context.getStore();

const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

/** Runs a background job whose AliExpress calls pause and then stop together when refused, and stop at the daily budget. */
export async function asSweep<T>(name: string, run: (sweep: Sweep) => Promise<T>, sleep = wait): Promise<T> {
  const sweep: Sweep = { name, calls: 0, refused: 0, inARow: 0, pauses: 0, resumeAt: 0, stopped: false, sleep };
  try {
    return await withOrigin(cronSource(name), false, () => context.run(sweep, () => run(sweep)));
  } finally {
    if (sweep.calls || sweep.stopped) {
      const { calls, refused, pauses, stopped } = sweep;
      console[stopped ? 'error' : 'log']('[ALI-SWEEP]', JSON.stringify({ name, calls, refused, pauses, stopped }));
    }
  }
}

/** A cron route whose AliExpress calls run as one sweep. */
export const sweepRoute = <A extends any[]>(name: string, handler: (...args: A) => unknown) =>
  (...args: A) => asSweep(name, async () => handler(...args));

/** False when the current sweep may not make another call; waits out a pause first. */
export async function sweepMayCall(): Promise<boolean> {
  const sweep = currentSweep();
  if (!sweep) return true;
  if (!sweep.stopped && (await callsToday()) >= DAILY_CALLS) sweep.stopped = 'budget';
  while (!sweep.stopped && sweep.resumeAt > Date.now()) {
    const until = sweep.resumeAt;
    await sweep.sleep(until - Date.now());
    if (sweep.resumeAt === until) sweep.resumeAt = 0;
  }
  return !sweep.stopped;
}

let refusedInARow = 0;
/** Refused this many times running: retrying is pointless, so page views ask once each until a call gets through. */
export const refusedForNow = () => refusedInARow >= 20;

export function countCall(apiMethod: string, refused: boolean): void {
  refusedInARow = refused ? refusedInARow + 1 : 0;
  const method = apiMethod.replace(/^aliexpress\.affiliate\./, '');
  const { source, bot } = callOrigin();
  const key = `${method} ${source} ${bot}`;
  const count = pending.get(key) ?? { method, source, bot, calls: 0, refused: 0 };
  count.calls++;
  if (refused) count.refused++;
  pending.set(key, count);
  if (++pendingCalls >= FLUSH_CALLS || Date.now() - flushedAt > FLUSH_MS) waitUntil(flushCalls());

  const sweep = currentSweep();
  if (!sweep) return;
  sweep.calls++;
  if (!refused) {
    sweep.inARow = 0;
    return;
  }
  sweep.refused++;
  sweep.inARow++;
  if (sweep.inARow < REFUSALS_TO_PAUSE || sweep.stopped || sweep.resumeAt > Date.now()) return;
  sweep.inARow = 0;
  if (sweep.pauses >= PAUSES_MS.length) sweep.stopped = 'refused';
  else sweep.resumeAt = Date.now() + PAUSES_MS[sweep.pauses++];
}

export interface CallCount extends CallOrigin { method: string; calls: number; refused: number }

const pending = new Map<string, CallCount>();
let pendingCalls = 0;
let flushedAt = 0;
let seen: { day: string; calls: number; at: number } | null = null;
let ensured: Promise<void> | null = null;
const today = () => new Date().toISOString().slice(0, 10);

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  return require('@neondatabase/serverless').neon(url);
}

/** Stores what this instance has counted since the last flush. Never throws: a lost count costs nobody their page. */
export async function flushCalls(sql: any = db()): Promise<void> {
  flushedAt = Date.now();
  if (!sql) return;
  const counts = [...pending.values()];
  const calls = pendingCalls;
  pending.clear();
  pendingCalls = 0;
  await addCalls(sql, counts).catch((e) => console.warn('api call count not stored', JSON.stringify({ calls, error: String(e).slice(0, 200) })));
}

/** Creates the table, or moves one keyed by day alone to a row per label. Two instances may run it at once. */
export function ensureCallsTable(sql: any): Promise<void> {
  ensured ??= Promise.resolve(sql`
    DO $$
    BEGIN
      IF (SELECT cardinality(conkey) FROM pg_constraint WHERE conrelid = to_regclass('ali_api_calls') AND contype = 'p') = 4 THEN
        RETURN;
      END IF;
      PERFORM pg_advisory_xact_lock(hashtext('ali_api_calls'));
      CREATE TABLE IF NOT EXISTS ali_api_calls (day DATE NOT NULL, calls INTEGER NOT NULL DEFAULT 0, refused INTEGER NOT NULL DEFAULT 0);
      ALTER TABLE ali_api_calls
        ADD COLUMN IF NOT EXISTS method TEXT NOT NULL DEFAULT 'unknown',
        ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'unknown',
        ADD COLUMN IF NOT EXISTS bot BOOLEAN NOT NULL DEFAULT false;
      IF (SELECT cardinality(conkey) FROM pg_constraint WHERE conrelid = 'ali_api_calls'::regclass AND contype = 'p') IS DISTINCT FROM 4 THEN
        ALTER TABLE ali_api_calls DROP CONSTRAINT IF EXISTS ali_api_calls_pkey, ADD CONSTRAINT ali_api_calls_pkey PRIMARY KEY (day, method, source, bot);
      END IF;
    END $$`).then(() => undefined, (e) => {
    ensured = null;
    throw e;
  });
  return ensured;
}

/** Adds to the day's shared counts, which every instance reads, and returns the day's calls under all labels. */
export async function addCalls(sql: any, counts: CallCount[]): Promise<number> {
  await ensureCallsTable(sql);
  const day = today();
  const added = counts.reduce((sum, c) => sum + c.calls, 0);
  // Sorted, so two instances adding to the same labels lock them in the same order.
  const rows = await sql`
    WITH added AS (
      INSERT INTO ali_api_calls (day, method, source, bot, calls, refused)
      SELECT ${day}::date, t.* FROM UNNEST(
        ${counts.map((c) => c.method)}::text[], ${counts.map((c) => c.source)}::text[], ${counts.map((c) => c.bot)}::boolean[],
        ${counts.map((c) => c.calls)}::int[], ${counts.map((c) => c.refused)}::int[]
      ) AS t(method, source, bot, calls, refused)
      ORDER BY method, source, bot
      ON CONFLICT (day, method, source, bot) DO UPDATE SET calls = ali_api_calls.calls + EXCLUDED.calls, refused = ali_api_calls.refused + EXCLUDED.refused
    )
    SELECT COALESCE(sum(calls), 0) + ${added}::int AS calls FROM ali_api_calls WHERE day = ${day}::date`;
  return remember(day, rows);
}

function remember(day: string, rows: any[]): number {
  seen = { day, calls: Number(rows[0]?.calls) || 0, at: Date.now() };
  return seen.calls;
}

/** The day's calls across all instances and labels, at most a minute old. 0 when the count cannot be read. */
export async function callsToday(sql: any = db()): Promise<number> {
  const day = today();
  if (seen?.day === day && Date.now() - seen.at < 60_000) return seen.calls;
  if (!sql) return 0;
  const read = async () => remember(day, await sql`SELECT COALESCE(sum(calls), 0) AS calls FROM ali_api_calls WHERE day = ${day}::date`);
  const calls = await capped(read(), null, 1500);
  if (calls == null) seen = { day, calls: seen?.day === day ? seen.calls : 0, at: Date.now() };
  return seen?.calls ?? 0;
}
