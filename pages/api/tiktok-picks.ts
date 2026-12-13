import type { NextApiRequest, NextApiResponse } from 'next';
import { TIKTOK_WINDOW_DAYS } from '../../lib/tiktok-picks';
import { todaysTiktokPicks } from '../../lib/tiktok-picks-store';

/** Today's TikTok video products; the first read of the day chooses them, so the video and /tiktok always match. */
export default async function handler(_req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const picks = await todaysTiktokPicks();
    res.status(200).json({ windowDays: TIKTOK_WINDOW_DAYS, picks });
  } catch (e) {
    res.status(503).json({ error: e instanceof Error ? e.message : 'unavailable' });
  }
}
