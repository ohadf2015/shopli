import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import type { GetServerSideProps, NextApiRequest } from 'next';

/** `__Host-`: the browser takes it only over https, for this exact host, never from a subdomain. */
export const SESSION_COOKIE = '__Host-shopli_admin';
/** Ties the emailed code to the browser that gave the token. */
export const STEP_COOKIE = '__Host-shopli_admin_step';
export const SESSION_HOURS = 24;
export const CODE_MINUTES = 10;
export const CODE_TRIES = 5;
export const CODES_PER_HOUR = 5;

type Cookies = Partial<Record<string, string>>;

const same = (a: string, b: string) => {
  const hash = (s: string) => crypto.createHash('sha256').update(s).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
};
export const passwordMatches = (given: unknown, secret: string) => typeof given === 'string' && same(given, secret);

/** What the table keeps in place of an id or a code. Keyed with the admin token, so changing it signs every browser out. */
const keyed = (value: string) => crypto.createHmac('sha256', process.env.ADMIN_TOKEN || '').update(`shopli-admin.${value}`).digest('hex');
const newId = () => crypto.randomBytes(32).toString('base64url');
const isId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(v);

function db(): any {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL not configured');
  return require('@neondatabase/serverless').neon(url);
}

async function ensureTable(sql: any): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS admin_sign_ins (
      id_hash    TEXT PRIMARY KEY,
      kind       TEXT NOT NULL,
      code_hash  TEXT,
      tries      INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      expires_at TIMESTAMPTZ NOT NULL
    )`;
}

/** A code for the owner's inbox and the id for this browser, or null when too many were asked for in the last hour. */
export async function startSignIn(sql: any = db()): Promise<{ id: string; code: string } | null> {
  await ensureTable(sql);
  await sql`DELETE FROM admin_sign_ins WHERE expires_at < now() - interval '1 hour'`;
  const id = newId();
  const code = String(crypto.randomInt(1e8)).padStart(8, '0');
  const rows = await sql`
    INSERT INTO admin_sign_ins (id_hash, kind, code_hash, expires_at)
    SELECT ${keyed(id)}, 'code', ${keyed(`${id}.${code}`)}, now() + make_interval(mins => ${CODE_MINUTES})
    WHERE (SELECT count(*) FROM admin_sign_ins WHERE kind = 'code' AND created_at > now() - interval '1 hour') < ${CODES_PER_HOUR}::int
    RETURNING id_hash`;
  return rows.length ? { id, code } : null;
}

/** The new session's id when the code is right, in time and unused; null otherwise. Every try is counted before it is checked. */
export async function finishSignIn(id: unknown, code: unknown, sql: any = db()): Promise<string | null> {
  if (!isId(id) || typeof code !== 'string') return null;
  const [row] = await sql`
    UPDATE admin_sign_ins SET tries = tries + 1
    WHERE id_hash = ${keyed(id)} AND kind = 'code' AND expires_at > now() AND tries < ${CODE_TRIES}
    RETURNING code_hash`;
  if (!row || !same(row.code_hash, keyed(`${id}.${code.replace(/\s/g, '')}`))) return null;
  const session = newId();
  // One statement, so two requests with the same code cannot both get a session.
  const made = await sql`
    WITH used AS (DELETE FROM admin_sign_ins WHERE id_hash = ${keyed(id)} AND kind = 'code' RETURNING 1)
    INSERT INTO admin_sign_ins (id_hash, kind, expires_at)
    SELECT ${keyed(session)}, 'session', now() + make_interval(hours => ${SESSION_HOURS}) FROM used
    RETURNING id_hash`;
  return made.length ? session : null;
}

/** Ends the owner's sessions in every browser. */
export async function endSessions(sql: any = db()): Promise<void> {
  await sql`DELETE FROM admin_sign_ins WHERE kind = 'session'`;
}

/** Throws when the database cannot be asked, so an outage is refused without being read as signed out. */
async function signedIn(cookies: Cookies | undefined, sql?: any): Promise<boolean> {
  const id = cookies?.[SESSION_COOKIE];
  if (!process.env.ADMIN_TOKEN || !isId(id)) return false;
  // No table yet means nobody has ever signed in.
  const rows = await (sql ?? db())`SELECT 1 AS ok FROM admin_sign_ins WHERE id_hash = ${keyed(id)} AND kind = 'session' AND expires_at > now()`
    .catch((e: any) => { if (e?.code === '42P01') return []; throw e; });
  return rows.length > 0;
}

const cookie = (name: string, value: string, maxAge: number) => `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
export const stepCookie = (id: string) => cookie(STEP_COOKIE, id, CODE_MINUTES * 60);
export const sessionCookies = (id: string) => [cookie(SESSION_COOKIE, id, SESSION_HOURS * 3600), cookie(STEP_COOKIE, '', 0)];
export const endedCookie = () => cookie(SESSION_COOKIE, '', 0);

/** A browser names the page that sent a POST, so another site cannot post with the owner's cookie. */
export function fromThisSite(req: IncomingMessage): boolean {
  try {
    return !!req.headers.origin && new URL(req.headers.origin).host === req.headers.host;
  } catch {
    return false;
  }
}

/**
 * For everything private: only a browser that signed in with the token and the emailed code.
 * The token on its own is refused here. Scripts and cron routes keep `authorized`, and hold no private data.
 */
export async function ownerOnly(req: NextApiRequest): Promise<boolean> {
  const reads = !req.method || req.method === 'GET' || req.method === 'HEAD';
  return (reads || fromThisSite(req)) && signedIn(req.cookies);
}

export interface AdminPageProps { signedIn: boolean; down?: boolean }

/** Every admin page: a visitor who is not signed in gets the sign-in form at /admin and nothing else. */
export const adminPage: GetServerSideProps<AdminPageProps> = async ({ req, res, resolvedUrl }: { req: IncomingMessage & { cookies: Cookies }; res: ServerResponse; resolvedUrl: string }) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  try {
    if (await signedIn(req.cookies)) return { props: { signedIn: true } };
  } catch (e: any) {
    console.error('[ADMIN-SESSION]', e?.message || e);
    return { props: { signedIn: false, down: true } };
  }
  if (resolvedUrl.split('?')[0] !== '/admin') return { redirect: { destination: '/admin', permanent: false } };
  return { props: { signedIn: false } };
};
