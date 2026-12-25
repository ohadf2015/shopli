import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { CLEAN_LANGS, readCleanTitles, saveCleanTitles, titleProblem, titlePrompt, type CleanLang } from '../../../lib/clean-titles';
import { cronRoute } from '../../../lib/cron-lease';
import { parseGeneratedTitles } from '../../../lib/hebrew-titles';
import { channelPicks, readPickCandidates, type Pick } from '../../../lib/picks';
import { rankPicks } from '../../../lib/ranking';
import { getRegion } from '../../../lib/regions';
import { sentLately } from '../../../lib/telegram-log';
import { askModel, modelRoutes, type ModelRoute } from '../../../lib/title-model';

const BATCH_SIZE = 25;
const RATE_PAUSE_MS = 15_000;
const MAX_TRIES = 3;
// The last try may start here: three models at 60 s each still end inside the 300 s limit.
const DEADLINE_MS = 110_000;

/** What the Pinterest feed shows today, and the products the channel's next post can take. */
async function todaysPicks(region: CleanLang): Promise<Pick[]> {
  const candidates = await readPickCandidates(region);
  const channel = getRegion(region).tgChannel;
  const sent = (channel && (await sentLately(`@${channel}`, 14))) || new Set<string>();
  const wanted = [...channelPicks(candidates, sent, 10), ...rankPicks(candidates, { limit: 25, maxPerCategory: 3 })];
  return [...new Map(wanted.map((p) => [p.productId, p])).values()];
}

async function nameBatch(lang: CleanLang, routes: ModelRoute[], items: Pick[]) {
  const prompt = titlePrompt(lang, items.map((p) => ({ id: p.productId, title: p.title, category: p.category })));
  const titles: Array<{ id: string; title: string; sourceTitle: string }> = [];
  const rejected: Array<{ id: string; title: unknown; why: string }> = [];
  for (const route of routes) {
    const rows = parseGeneratedTitles(await askModel(route, prompt));
    if (!rows.length) continue;
    for (const row of rows) {
      const item = items.find((p) => p.productId === String(row.id));
      if (!item || titles.some((t) => t.id === item.productId)) continue;
      const why = titleProblem(lang, row.title, (row as { type?: unknown }).type, item.title);
      if (why) rejected.push({ id: item.productId, title: row.title, why });
      else titles.push({ id: item.productId, title: row.title as string, sourceTitle: item.title });
    }
    return { answered: true, titles, rejected };
  }
  return { answered: false, titles, rejected };
}

/** Short names for the day's Spanish and Italian picks. `?dry=1` returns them without saving and also takes the admin token. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  const dry = req.query.dry === '1';
  if (req.headers.authorization !== `Bearer ${secret}` && !(dry && authorized(req))) return res.status(401).json({ error: 'unauthorized' });
  const routes = modelRoutes(req.headers['x-vercel-oidc-token']);
  if (!routes.length) return res.status(503).json({ error: 'No AI Gateway token or OpenRouter key' });

  const started = Date.now();
  const results: Record<string, unknown> = {};
  let failed = false;
  for (const lang of CLEAN_LANGS) {
    try {
      const picks = await todaysPicks(lang);
      const have = await readCleanTitles(lang, picks);
      const queue = picks.filter((p) => !have.has(p.productId));
      const names: Array<{ id: string; title: string; sourceTitle: string }> = [];
      const rejected: Array<{ id: string; title: unknown; why: string }> = [];
      let unanswered = 0;
      for (let at = 0; at < queue.length; at += BATCH_SIZE) {
        let answered = false;
        for (let tries = 0; !answered && tries < MAX_TRIES && Date.now() - started < DEADLINE_MS; tries++) {
          if (tries) await new Promise((r) => setTimeout(r, RATE_PAUSE_MS));
          const batch = await nameBatch(lang, routes, queue.slice(at, at + BATCH_SIZE));
          answered = batch.answered;
          rejected.push(...batch.rejected);
          names.push(...batch.titles);
          if (!dry) await saveCleanTitles(lang, batch.titles);
        }
        if (!answered) unanswered += Math.min(BATCH_SIZE, queue.length - at);
      }
      if (unanswered) failed = true;
      results[lang] = { picks: picks.length, had: have.size, named: names.length, rejected, ...(unanswered ? { unanswered } : {}), ...(dry ? { names } : {}) };
    } catch (e) {
      failed = true;
      results[lang] = { error: String(e).slice(0, 200) };
    }
  }
  if (failed) console.error('[CLEAN-TITLES]', JSON.stringify(results).slice(0, 1000));
  res.setHeader('Cache-Control', 'no-store');
  return res.status(failed ? 500 : 200).json({ ok: !failed, dry, results, ms: Date.now() - started });
}

export default cronRoute('clean-titles', handler);
