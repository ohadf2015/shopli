import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { CORRECTION } from '../../../lib/channel-correction';
import { cronRoute } from '../../../lib/cron-lease';
import { getRegion } from '../../../lib/regions';
import { editPhotoPost, fallbackChat } from '../../../lib/telegram';

/** Corrects one post that is already in the Israeli channel, and never sends one. Making the same edit again changes nothing. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });
  const chat = `@${getRegion('il').tgChannel}`;
  let edited = await editPhotoPost(chat, CORRECTION.messageId, CORRECTION.post);
  const spare = fallbackChat(chat);
  // Whether @handle or the numeric id works depends on how the bot was added.
  if (!edited.ok && spare) edited = await editPhotoPost(spare, CORRECTION.messageId, CORRECTION.post);
  console[edited.ok ? 'log' : 'error']('[TELEGRAM-CORRECTION]', CORRECTION.messageId, edited.ok ? 'corrected' : edited.error);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(edited.ok ? 200 : 502).json({ ok: edited.ok, error: edited.error });
}

export default cronRoute('telegram-correction', sweepRoute('telegram-correction', handler));
