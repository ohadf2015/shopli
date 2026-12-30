import type { NextApiRequest, NextApiResponse } from 'next';
import { sweepRoute } from '../../../lib/ali-limiter';
import { CHANNEL_PICTURE, CORRECTION } from '../../../lib/channel-correction';
import { cronRoute } from '../../../lib/cron-lease';
import { getRegion } from '../../../lib/regions';
import { editPhotoPost, fallbackChat, setChannelPicture } from '../../../lib/telegram';

type Done = { ok: boolean; error?: string; timedOut?: boolean };

/** Corrects one post that is already in the Israeli channel and sets the channel's picture. Runs once: Telegram announces every new picture. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });
  const chat = `@${getRegion('il').tgChannel}`;
  const spare = fallbackChat(chat);
  // Whether @handle or the numeric id works depends on how the bot was added.
  const onChannel = async (what: string, step: (chatId: string) => Promise<Done>) => {
    let done = await step(chat);
    if (!done.ok && !done.timedOut && spare) done = await step(spare);
    console[done.ok ? 'log' : 'error']('[TELEGRAM-CORRECTION]', what, done.ok ? 'done' : done.error);
    return done;
  };
  const post = await onChannel(`post ${CORRECTION.messageId}`, (id) => editPhotoPost(id, CORRECTION.messageId, CORRECTION.post));
  const picture = await onChannel('picture', (id) => setChannelPicture(id, CHANNEL_PICTURE));
  res.setHeader('Cache-Control', 'no-store');
  return res.status(post.ok && picture.ok ? 200 : 502).json({ post, picture });
}

export default cronRoute('telegram-correction', sweepRoute('telegram-correction', handler));
