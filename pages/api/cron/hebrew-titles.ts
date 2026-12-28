import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { sweepRoute } from '../../../lib/ali-limiter';
import { getOffers, OFFERS_PER_CALL } from '../../../lib/aliexpress';
import {
  addsNothingNew,
  cleanGeneratedTitle,
  getProductsMissingHebrewTitles,
  parseGeneratedTitles,
  saveHebrewTitles,
} from '../../../lib/hebrew-titles';
import { cronRoute } from '../../../lib/cron-lease';
import { askModel, modelRoutes, type ModelRoute } from '../../../lib/title-model';

/**
 * Batch writer behind lib/hebrew-titles.ts: rewrites the AliExpress API's
 * literal machine-translated Hebrew titles into short natural ones with an
 * LLM, one table row per product. Runs after the daily trend snapshot (which
 * is what keeps feed_products, the work queue, filled).
 *
 * Wired to Vercel Cron (see vercel.json), same CRON_SECRET bearer contract as
 * the trend-snapshot cron. Also runnable by hand:
 *   curl -H "Authorization: Bearer $CRON_SECRET" \
 *     "https://www.tryshopli.com/api/cron/hebrew-titles?batches=5"
 *
 * Models: Vercel AI Gateway first (the function's own OIDC token), then
 * OpenRouter. `?dry=1` returns the titles without saving them and also
 * accepts the admin token, so a change can be read before it reaches a page.
 */

// The gateway allows 5 requests a minute per model, so each request carries as many titles as one product lookup.
const BATCH_SIZE = OFFERS_PER_CALL;
const RATE_PAUSE_MS = 15_000;
const MAX_EMPTY = 4;
// Leaves headroom under the function's 300s ceiling; each LLM call is 5-15s.
const DEADLINE_MS = 240_000;

/** The sellers' own titles. A name is still written without one, so a refused call costs nothing but the check. */
async function englishTitles(ids: string[]): Promise<Map<string, string>> {
  const found = ids.length ? await getOffers(ids, 'us').catch(() => null) : null;
  return new Map((found ?? []).map((p) => [p.id, p.title]));
}

async function generateBatch(
  available: ModelRoute[],
  items: Array<{ id: string; title: string; productType: string }>,
  english: Map<string, string>,
): Promise<{ answered: boolean; titles: Array<{ id: string; title: string; sourceTitle: string }> }> {
  const prompt = `You write short, natural Hebrew product titles for an Israeli shopping site.
Each input title is a machine-translated AliExpress listing title (keyword-stuffing run through literal translation). "english", when given, is the seller's own title: where the two differ, the English one says what the product is. A mat, case, holder or other accessory is named as the accessory ("Tent Vestibule Mat" is מחצלת לאוהל, not אוהל). Rewrite each as a clean Hebrew title of 2-6 words: what the product actually is, plus the brand if one appears. No sizes, no voltages, no marketing words, no repeated keywords. Latin brand names stay in Latin script. Use correct, natural Hebrew (e.g. פרנץ׳ פרס, מטחנת קפה חשמלית).
Return ONLY a JSON array: [{"id":"...","title":"..."}]

Input:
${JSON.stringify(items.map((i) => ({ id: i.id, title: i.title, english: english.get(i.id), category: i.productType })))}`;

  let rows: ReturnType<typeof parseGeneratedTitles> = [];
  for (const route of available) {
    rows = parseGeneratedTitles(await askModel(route, prompt));
    if (rows.length) break;
  }
  const byId = new Map(items.map((i) => [i.id, i]));
  const out: Array<{ id: string; title: string; sourceTitle: string }> = [];
  for (const row of rows) {
    const item = byId.get(String(row.id));
    if (!item) continue;
    const title = cleanGeneratedTitle(row.title, item.title, english.get(item.id));
    if (title && addsNothingNew(title, `${item.title} ${english.get(item.id) ?? ''}`)) out.push({ id: item.id, title, sourceTitle: item.title });
  }
  return { answered: rows.length > 0, titles: out };
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  const dry = req.query.dry === '1';
  if (req.headers.authorization !== `Bearer ${secret}` && !(dry && authorized(req))) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  const available = modelRoutes(req.headers['x-vercel-oidc-token']);
  if (!available.length) return res.status(503).json({ error: 'No AI Gateway token or OpenRouter key' });

  if (dry) {
    const candidates = await getProductsMissingHebrewTitles(BATCH_SIZE);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ ok: true, dry, candidates: candidates.length, ...(await generateBatch(available, candidates, await englishTitles(candidates.map((c) => c.id)))) });
  }

  const maxBatches = Math.max(1, Math.min(100, parseInt(String(req.query.batches || '100'), 10) || 100));
  const started = Date.now();
  let batches = 0;
  let saved = 0;
  let examined = 0;
  // No answer several times running means more than a rate limit: stop rather than burn the deadline.
  let emptyStreak = 0;
  // Read once and walk it, so a title the gate rejects is not asked for again in this run.
  const queue = await getProductsMissingHebrewTitles(maxBatches * BATCH_SIZE);

  let english = new Map<string, string>();
  while (examined < queue.length && Date.now() - started < DEADLINE_MS) {
    const candidates = queue.slice(examined, examined + BATCH_SIZE);
    // Asked once per batch, not again when the model has to be.
    if (!emptyStreak) english = await englishTitles(candidates.map((c) => c.id));
    const { answered, titles } = await generateBatch(available, candidates, english).catch(() => ({ answered: false, titles: [] }));
    batches++;
    if (answered) {
      saved += await saveHebrewTitles(titles);
      examined += candidates.length;
      emptyStreak = 0;
    } else {
      // Most often the rate limit: wait and ask for the same titles again.
      if (++emptyStreak >= MAX_EMPTY) break;
      await new Promise((r) => setTimeout(r, RATE_PAUSE_MS));
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  // Titles the gate rejects are not a failure; a model that never answered is.
  const ok = queue.length === 0 || examined > 0;
  return res.status(ok ? 200 : 502).json({ ok, batches, examined, saved, ms: Date.now() - started });
}

export default cronRoute('hebrew-titles', sweepRoute('hebrew-titles', handler));
