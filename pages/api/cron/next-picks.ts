import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { authorized } from '../../../lib/admin-auth';
import { getProductsByIds, OFFERS_PER_CALL, type SearchProduct } from '../../../lib/aliexpress';
import { ensureTrialTable, isAdded, isPickable, PICK_REGIONS, PICK_TRIAL_UNTIL, PICKS_PER_REGION, rankPicks, seenElsewhere } from '../../../lib/next-picks';
import { ensureCopiesTable, saveProductCopy } from '../../../lib/product-copy';
import { ensureWatchedTable, watchProduct } from '../../../lib/trend-velocity';
import { cronRoute } from '../../../lib/cron-lease';

const DEADLINE_MS = 240_000;

/**
 * Adds products an assistant sent visitors to in another country (lib/next-picks.ts): a saved page copy and a
 * daily price reading, tagged 'pick'. As many others are drawn and left out, so the two can be compared.
 * `?dry=1` lists both without saving.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const sql = require('@neondatabase/serverless').neon(url);
  const dry = req.query.dry === '1';
  const started = Date.now();
  if (new Date(started).toISOString().slice(0, 10) >= PICK_TRIAL_UNTIL) return res.status(200).json({ ended: PICK_TRIAL_UNTIL });

  await Promise.all([ensureTrialTable(sql), ensureWatchedTable(sql), ensureCopiesTable(sql)]);
  const out: Record<string, { waiting: number; lookups: number; failed: number; added: number; leftOut: number; saved: number; titles?: { added: string[]; leftOut: string[] } }> = {};
  for (const region of PICK_REGIONS) {
    if (Date.now() - started > DEADLINE_MS) break;
    const [drawnToday, seen] = await Promise.all([
      sql`SELECT added, count(*)::int AS n FROM pick_trial WHERE region = ${region} AND drawn_on = CURRENT_DATE GROUP BY 1`,
      seenElsewhere(sql, region),
    ]);
    const room = (added: boolean) => PICKS_PER_REGION - Number(drawnToday.find((r: any) => r.added === added)?.n ?? 0);
    const open = { true: room(true), false: room(false) };
    const drawn: { true: SearchProduct[]; false: SearchProduct[] } = { true: [], false: [] };
    const arm = (id: string) => (isAdded(id) ? 'true' : 'false');
    const full = (a: 'true' | 'false') => drawn[a].length >= open[a];
    let waiting = rankPicks(seen, Infinity).picks.map((p) => p.id);
    const row = { waiting: waiting.length, lookups: 0, failed: 0, added: 0, leftOut: 0, saved: 0 };
    out[region] = row;

    // Both halves are looked up the same way, so a listing that has ended drops out of either.
    while (Date.now() - started < DEADLINE_MS) {
      waiting = waiting.filter((id) => !full(arm(id)));
      const ids = waiting.splice(0, OFFERS_PER_CALL);
      if (!ids.length) break;
      row.lookups++;
      const live = await getProductsByIds(ids, region, { throwOnFailure: true, atMost: OFFERS_PER_CALL }).catch(() => {
        row.failed++;
        return [] as SearchProduct[];
      });
      const byId = new Map(live.map((p) => [p.id, p]));
      for (const id of ids) {
        const p = byId.get(id);
        if (p && p.price > 0 && p.imageUrl && isPickable(p.title, p.originalTitle || '') && !full(arm(id))) drawn[arm(id)].push(p);
      }
    }
    row.added = drawn.true.length;
    row.leftOut = drawn.false.length;
    if (dry) {
      Object.assign(row, { titles: { added: drawn.true.map((p) => p.title), leftOut: drawn.false.map((p) => p.title) } });
      continue;
    }
    const all = [...drawn.true, ...drawn.false].map((p) => p.id);
    if (!all.length) continue;
    await sql`
      INSERT INTO pick_trial (product_id, region, added)
      SELECT id, ${region}, added FROM UNNEST(${all}::text[], ${all.map(isAdded)}::boolean[]) AS t(id, added)
      ON CONFLICT (product_id, region) DO NOTHING`;
    for (const p of drawn.true) {
      if (!(await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }, 'id', 'pick'))) continue;
      await saveProductCopy(region, p);
      row.saved++;
    }
  }

  const rows = Object.values(out);
  const total = (k: 'lookups' | 'failed' | 'added' | 'leftOut' | 'saved') => rows.reduce((n, r) => n + r[k], 0);
  const sum = { lookups: total('lookups'), failed: total('failed'), added: total('added'), leftOut: total('leftOut'), saved: total('saved') };
  console.log('[NEXT-PICKS]', JSON.stringify({ dry, regions: rows.length, ...sum }));
  const outage = (sum.lookups > 0 && sum.failed === sum.lookups) || (!dry && sum.added > 0 && sum.saved === 0);
  res.status(outage ? 502 : 200).json({ dry, regions: out, ms: Date.now() - started });
}

export default cronRoute('next-picks', sweepRoute('next-picks', handler));
