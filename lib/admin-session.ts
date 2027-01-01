import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import type { GetServerSideProps, NextApiRequest } from 'next';
import { authorized } from './admin-auth';

/** `__Host-`: the browser takes it only over https, for this exact host, never from a subdomain. */
export const SESSION_COOKIE = '__Host-shopli_admin';
export const SESSION_DAYS = 7;

const sign = (expires: string, secret: string) =>
  crypto.createHmac('sha256', secret).update(`shopli-admin-session.${expires}`).digest('base64url');

const same = (a: string, b: string) => {
  const hash = (s: string) => crypto.createHash('sha256').update(s).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
};

/** Signed with the admin token, so changing the token signs everyone out. */
export function newSession(secret: string, now = Date.now()): string {
  const expires = String(now + SESSION_DAYS * 86400000);
  return `${expires}.${sign(expires, secret)}`;
}

export function validSession(value: string | undefined, secret: string | undefined, now = Date.now()): boolean {
  if (!value || !secret) return false;
  const [expires, mac, extra] = value.split('.');
  if (!/^\d{13}$/.test(expires) || !mac || extra !== undefined) return false;
  return same(mac, sign(expires, secret)) && Number(expires) > now;
}

export const passwordMatches = (given: unknown, secret: string) => typeof given === 'string' && same(given, secret);

const cookie = (value: string, maxAge: number) => `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
export const sessionCookie = (secret: string) => cookie(newSession(secret), SESSION_DAYS * 86400);
export const endedCookie = () => cookie('', 0);

/** A browser names the page that sent a POST, so another site cannot post with the owner's cookie. */
export function fromThisSite(req: IncomingMessage): boolean {
  try {
    return !!req.headers.origin && new URL(req.headers.origin).host === req.headers.host;
  } catch {
    return false;
  }
}

const signedIn = (req: { cookies?: Partial<Record<string, string>> }) => validSession(req.cookies?.[SESSION_COOKIE], process.env.ADMIN_TOKEN);

/**
 * For the routes the admin pages call: the token header our scripts send, or a signed-in browser.
 * Cron and script-only routes keep `authorized`, so a browser session can never start a job.
 */
export function adminAllowed(req: NextApiRequest): boolean {
  if (authorized(req)) return true;
  const reads = !req.method || req.method === 'GET' || req.method === 'HEAD';
  return signedIn(req) && (reads || fromThisSite(req));
}

export interface AdminPageProps { signedIn: boolean }

/** Every admin page: signed-out visitors are served the sign-in form and nothing else. */
export const adminPage: GetServerSideProps<AdminPageProps> = async ({ req, res }: { req: IncomingMessage & { cookies: Partial<Record<string, string>> }; res: ServerResponse }) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return { props: { signedIn: signedIn(req) } };
};
