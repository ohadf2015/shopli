import type { NextApiRequest, NextApiResponse } from 'next';
import { buildBlueskyPost, sendBlueskyPost, signIn } from '../../../lib/bluesky';
import { cronRoute } from '../../../lib/cron-lease';
import { channelPicks, readPickCandidates } from '../../../lib/picks';
import { getRegion } from '../../../lib/regions';
import { markSent, sentLately } from '../../../lib/telegram-log';

const REGION = 'us';
const CHANNEL = 'bsky:tryshopli';
const REPEAT_AFTER_DAYS = 14;

/** Three of the day's US picks on Bluesky. `?dry=1` returns the posts without signing in or sending. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });
  res.setHeader('Cache-Control', 'no-store');

  const dry = req.query.dry === '1';
  // Five posts at every timeout still end inside the 300 s limit.
  const count = Math.min(Math.max(parseInt(String(req.query.count || '3'), 10) || 3, 1), 5);
  const handle = process.env.BLUESKY_HANDLE;
  const password = process.env.BLUESKY_APP_PASSWORD;
  if (!dry && (!handle || !password)) {
    return res.status(200).json({ ok: true, result: 'skipped: BLUESKY_HANDLE or BLUESKY_APP_PASSWORD not set' });
  }

  try {
    const sentBefore = (await sentLately(CHANNEL, REPEAT_AFTER_DAYS)) ?? new Set<string>();
    const picks = channelPicks(await readPickCandidates(REGION), sentBefore, count);
    if (!picks.length) return res.status(200).json({ ok: true, result: 'skipped: no picks' });
    const posts = picks.map((p) => ({ id: p.productId, post: buildBlueskyPost(REGION, p, getRegion(REGION).currencySymbol) }));
    if (dry) return res.status(200).json({ ok: true, dry, previews: posts.map((p) => p.post) });

    const session = await signIn(handle!, password!);
    const errors: string[] = [];
    for (const { id, post } of posts) {
      const sent = await sendBlueskyPost(post, session);
      // A post that timed out may be on the account, so it counts as had.
      if (sent.ok || sent.timedOut) await markSent(CHANNEL, id);
      if (!sent.ok) errors.push(sent.error || 'unknown');
    }
    if (errors.length) console.error('[BLUESKY-DAILY]', errors.join('; '));
    const ok = errors.length < posts.length;
    return res.status(ok ? 200 : 500).json({ ok, result: ok ? `sent ${posts.length - errors.length}/${posts.length}` : `failed: ${errors[0]}`, ...(errors.length ? { errors } : {}) });
  } catch (e) {
    const result = `failed: ${String(e).slice(0, 200)}`;
    console.error('[BLUESKY-DAILY]', result);
    return res.status(500).json({ ok: false, result });
  }
}

export default cronRoute('bluesky-daily', handler);
