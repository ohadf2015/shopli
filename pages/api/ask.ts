import type { NextApiRequest, NextApiResponse } from 'next';
import { neon } from '@neondatabase/serverless';
import { AskAnswer, AskTally, isAskToken, readAsk, saveAnswer } from '../../lib/ask-store';
import { isValidRegion } from '../../lib/regions';
import { OWN_DATA_LIMIT, overLimit, rateLimiter } from '../../lib/rate-limit';

export interface AskStore {
  read: (token: string) => Promise<AskTally>;
  save: (answer: AskAnswer) => Promise<AskTally>;
}

function neonStore(): AskStore | null {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  const sql = neon(url);
  return { read: (token) => readAsk(sql, token), save: (answer) => saveAnswer(sql, answer) };
}

/** The answer in a request body, or null when any part of it is not one this site sends. */
function answerFrom(body: any): AskAnswer | null {
  const { token, voter, product_id: productId, region, yes } = body ?? {};
  if (!isAskToken(token) || !isAskToken(voter) || typeof yes !== 'boolean') return null;
  if (typeof productId !== 'string' || !/^[\w-]{1,40}$/.test(productId)) return null;
  if (typeof region !== 'string' || !isValidRegion(region)) return null;
  return { token, voter, productId, region, yes };
}

/** GET ?token= counts the answers to one question. POST saves one friend's answer and returns the new count. */
export function createAskHandler(openStore: () => AskStore | null) {
  const allow = rateLimiter(OWN_DATA_LIMIT.burst, OWN_DATA_LIMIT.perSecond);
  const allowAnswer = rateLimiter(10, 0.2);

  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ ok: false });
    if (overLimit(req.method === 'POST' ? allowAnswer : allow, req, res, { ok: false })) return;

    const answer = req.method === 'POST' ? answerFrom(req.body) : null;
    const token = req.method === 'GET' ? req.query.token : answer?.token;
    if (!isAskToken(token)) return res.status(400).json({ ok: false });

    try {
      const store = openStore();
      if (!store) return res.status(503).json({ ok: false });
      const tally = answer ? await store.save(answer) : await store.read(token);
      return res.status(200).json({ ok: true, ...tally });
    } catch (e) {
      console.error('[ask]', String(e).slice(0, 300));
      return res.status(500).json({ ok: false });
    }
  };
}

export default createAskHandler(neonStore);
