import { AsyncLocalStorage } from 'node:async_hooks';
import { waitUntil } from '@vercel/functions';
import { capped } from './api-cache';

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
    return await context.run(sweep, () => run(sweep));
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

export function countCall(refused: boolean): void {
  refusedInARow = refused ? refusedInARow + 1 : 0;
  pending.calls++;
  if (refused) pending.refused++;
  if (pending.calls >= FLUSH_CALLS || Date.now() - flushedAt > FLUSH_MS) flush();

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

const pending = { calls: 0, refused: 0 };
let flushedAt = 0;
let seen: { day: string; calls: number; at: number } | null = null;
let ensured = false;
const today = () => new Date().toISOString().slice(0, 10);

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  return require('@neondatabase/serverless').neon(url);
}

function flush(sql: any = db()): void {
  flushedAt = Date.now();
  if (!sql) return;
  const { calls, refused } = pending;
  pending.calls = pending.refused = 0;
  waitUntil(addCalls(sql, calls, refused).catch((e) => console.warn('api call count not stored', String(e).slice(0, 200))));
}

/** Adds to the day's shared count, which every instance reads, and returns it. */
export async function addCalls(sql: any, calls: number, refused: number): Promise<number> {
  if (!ensured) {
    await sql`CREATE TABLE IF NOT EXISTS ali_api_calls (day DATE PRIMARY KEY, calls INTEGER NOT NULL DEFAULT 0, refused INTEGER NOT NULL DEFAULT 0)`;
    ensured = true;
  }
  const day = today();
  const rows = await sql`
    INSERT INTO ali_api_calls (day, calls, refused) VALUES (${day}::date, ${calls}, ${refused})
    ON CONFLICT (day) DO UPDATE SET calls = ali_api_calls.calls + EXCLUDED.calls, refused = ali_api_calls.refused + EXCLUDED.refused
    RETURNING calls`;
  seen = { day, calls: Number(rows[0]?.calls) || 0, at: Date.now() };
  return seen.calls;
}

/** The day's calls across all instances, at most a minute old. 0 when the count cannot be read. */
export async function callsToday(sql: any = db()): Promise<number> {
  if (seen?.day === today() && Date.now() - seen.at < 60_000) return seen.calls;
  if (!sql) return 0;
  const calls = await capped(addCalls(sql, 0, 0), null, 1500);
  if (calls == null) seen = { day: today(), calls: seen?.day === today() ? seen.calls : 0, at: Date.now() };
  return seen?.calls ?? 0;
}
