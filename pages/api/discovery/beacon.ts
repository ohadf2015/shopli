import crypto from 'crypto';
import type { NextApiRequest, NextApiResponse } from 'next';
import { dailyBudget, parseBeacon, recordStats, type CatalogEntry } from '../../../lib/discovery-beacon';
import { getPickCandidates } from '../../../lib/picks';
import { today } from '../../../lib/discovery-learn';
import { isValidRegion } from '../../../lib/regions';

export const config = { api: { bodyParser: { sizeLimit: '16kb' } } };

const CATALOG_MS = 10 * 60 * 1000;
const catalogs = new Map<string, { at: number; value: Promise<Map<string, CatalogEntry>> }>();

function catalogFor(sql: any, region: string): Promise<Map<string, CatalogEntry>> {
  const hit = catalogs.get(region);
  if (hit && Date.now() - hit.at < CATALOG_MS) return hit.value;
  const value = Promise.all([
    sql`SELECT product_id, product_type, price FROM feed_products WHERE region = ${region} LIMIT 20000`,
    getPickCandidates(region).catch(() => []),
  ])
    .then(([rows, picks]: [Array<Record<string, any>>, Array<{ productId: string; dropPct: number }>]) => {
      const drops = new Map(picks.map((p) => [p.productId, p.dropPct]));
      return new Map(
        rows.map((r) => [
          String(r.product_id),
          { category: String(r.product_type || ''), price: Number(r.price) || 0, dropPct: drops.get(String(r.product_id)) ?? 0 },
        ])
      );
    })
    .catch((e) => {
      console.warn('discovery catalog read failed', region, String(e).slice(0, 300));
      catalogs.delete(region);
      return new Map<string, CatalogEntry>();
    });
  catalogs.set(region, { at: Date.now(), value });
  return value;
}

const salt = crypto.randomBytes(16);
const budget = dailyBudget();

function clientKey(req: NextApiRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0].trim() || req.socket?.remoteAddress || '';
  return crypto.createHash('sha256').update(salt).update(ip).digest('base64url');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  let body: any = req.body;
  try {
    if (typeof body === 'string') body = JSON.parse(body);
  } catch {
    return res.status(204).end();
  }
  const region = String(body?.region);
  if (!url || !isValidRegion(region)) return res.status(204).end();
  const key = clientKey(req);
  const left = budget.left(key, today());
  if (!left) return res.status(204).end();
  try {
    const { neon } = require('@neondatabase/serverless');
    const sql = neon(url);
    const parsed = parseBeacon(body, req.headers['user-agent'], req.headers['x-vercel-ip-country'], await catalogFor(sql, region), left);
    if (parsed?.accepted) {
      budget.spend(key, parsed.accepted);
      await recordStats(sql, parsed.rows);
    }
  } catch (e) {
    console.warn('discovery beacon failed', String(e).slice(0, 300));
  }
  return res.status(204).end();
}
