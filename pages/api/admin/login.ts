import type { NextApiRequest, NextApiResponse } from 'next';
import { CODE_MINUTES, STEP_COOKIE, finishSignIn, fromThisSite, passwordMatches, sessionCookies, startSignIn, stepCookie } from '../../../lib/admin-session';
import { isValidEmail, sendOwnerMail } from '../../../lib/mail';
import { overLimit, rateLimiter } from '../../../lib/rate-limit';

export const config = { api: { bodyParser: { sizeLimit: '2kb' } } };

/** Per address and server instance. Code tries and codes an hour are also counted in the database. */
const allow = rateLimiter(6, 1 / 30);

/** Two steps: the admin token, then the code sent to the owner's inbox. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const secret = process.env.ADMIN_TOKEN;
  if (!secret) return res.status(503).json({ error: 'ADMIN_TOKEN not configured' });
  if (!fromThisSite(req)) return res.status(403).json({ error: 'Sign in from the admin page.' });
  if (overLimit(allow, req, res, {})) return;
  try {
    if (req.body?.code !== undefined) {
      const session = await finishSignIn(req.cookies?.[STEP_COOKIE], req.body.code);
      if (!session) {
        console.warn('[ADMIN-LOGIN] code refused');
        return res.status(401).json({ error: 'That code is wrong or has expired.' });
      }
      res.setHeader('Set-Cookie', sessionCookies(session));
      return res.status(200).json({ signedIn: true });
    }
    if (!passwordMatches(req.body?.token, secret)) {
      console.warn('[ADMIN-LOGIN] token refused');
      return res.status(401).json({ error: 'That token is not right.' });
    }
    const owner = process.env.ADMIN_EMAIL?.trim();
    if (!isValidEmail(owner)) return res.status(503).json({ error: 'ADMIN_EMAIL not configured' });
    const step = await startSignIn();
    if (!step) return res.status(429).json({ error: 'Too many codes were sent in the last hour. Try again later.' });
    const country = String(req.headers['x-vercel-ip-country'] || 'an unknown country');
    const sent = await sendOwnerMail(
      owner,
      `${step.code} is your Shopli admin code`,
      `Your Shopli admin code is ${step.code}. It works once, for ${CODE_MINUTES} minutes, in the browser that asked for it.\n\n` +
        `Somebody entered the right admin token from ${country}. If that was not you, change ADMIN_TOKEN now and do not share this code.`,
    );
    if (!sent) return res.status(502).json({ error: 'The code could not be emailed. Try again.' });
    res.setHeader('Set-Cookie', stepCookie(step.id));
    return res.status(200).json({ codeSent: true });
  } catch (e: any) {
    console.error('[ADMIN-LOGIN]', e?.message || e);
    return res.status(500).json({ error: 'Sign-in is not working right now. Try again.' });
  }
}
