import type { NextApiRequest, NextApiResponse } from 'next';
import { randomUUID } from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { functions } from '../vercel.json';
import { authorized } from './admin-auth';

const MARGIN_S = 30;
const TAKE_MS = 5000;

/** How long a job may hold its lease: a little over the time Vercel lets it run, so a crashed run frees it. */
export function leaseSeconds(job: string): number {
  return ((functions as Record<string, { maxDuration: number }>)[`pages/api/cron/${job}.ts`]?.maxDuration ?? 300) + MARGIN_S;
}

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  return require('@neondatabase/serverless').neon(url);
}

/** Takes the job's lease in one statement. False while another run holds it. */
export async function takeLease(sql: any, job: string, holder: string, seconds: number): Promise<boolean> {
  const take = () => sql`
    INSERT INTO cron_leases (job, holder, taken_at, expires_at)
    VALUES (${job}, ${holder}, now(), now() + make_interval(secs => ${seconds}))
    ON CONFLICT (job) DO UPDATE SET holder = EXCLUDED.holder, taken_at = EXCLUDED.taken_at, expires_at = EXCLUDED.expires_at
    WHERE cron_leases.expires_at <= now()
    RETURNING holder`;
  const rows = await take().catch(async (e: any) => {
    if (e?.code !== '42P01') throw e;
    // Two first runs may create it at once; the loser's error is harmless.
    await sql`
      CREATE TABLE IF NOT EXISTS cron_leases (
        job TEXT PRIMARY KEY, holder TEXT NOT NULL, taken_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ NOT NULL
      )`.catch(() => undefined);
    return take();
  });
  return rows.length > 0;
}

/** Ends the lease now. The row stays, so taken_at and expires_at show when the last run started and finished. */
export async function releaseLease(sql: any, job: string, holder: string): Promise<void> {
  await sql`UPDATE cron_leases SET expires_at = now() WHERE job = ${job} AND holder = ${holder}`;
}

type Handler = (req: NextApiRequest, res: NextApiResponse) => unknown;

/** A cron route that runs one at a time: a call that arrives while another is running logs it and returns. */
export function cronRoute(job: string, handler: Handler, open: () => any = db) {
  return async (req: NextApiRequest, res: NextApiResponse): Promise<void> => {
    const secret = process.env.CRON_SECRET;
    const allowed = (!!secret && req.headers.authorization === `Bearer ${secret}`) || authorized(req);
    const sql = allowed ? open() : null;
    // The handler turns away a caller without the secret, who must not be able to hold up the real run.
    if (!sql) return void (await handler(req, res));

    const holder = randomUUID();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const taken = await Promise.race([
      takeLease(sql, job, holder, leaseSeconds(job)),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('no answer')), TAKE_MS); }),
    ])
      // A lease nobody could read is no reason to lose the day's run.
      .catch((e) => { console.error('[CRON] lease not read, running without it', job, String(e).slice(0, 200)); return true; })
      .finally(() => clearTimeout(timer));
    if (!taken) {
      console.warn('[CRON] skipped, still running', job);
      res.status(200).json({ skipped: 'still running' });
      return;
    }
    const run = (async () => {
      try {
        await handler(req, res);
      } finally {
        await releaseLease(sql, job, holder).catch((e) => console.error('[CRON] lease not released', job, String(e).slice(0, 200)));
      }
    })();
    // Vercel may stop the function once the answer is sent, before the lease is released.
    waitUntil(run.catch(() => undefined));
    await run;
  };
}
