// Deals newsletter: email capture for Shopli, stored in Neon Postgres.
// The table self-creates on first use so a fresh DB never 500s.

import { neon } from '@neondatabase/serverless';
import { confirmMail, isValidEmail, Recipient, sendMail } from './mail';
import { ensureWatchTable } from './price-watch';

export interface SignupResult {
  ok: boolean;
  message: string;
}

export interface SignupInput {
  email: string;
  region: string;
  source: string;
  /** The consent sentence the visitor saw; null on a one-tap save with a remembered address. */
  consentText: string | null;
  /** True only for the deal-alerts form, the one sign-up that consents to marketing mail. */
  marketing: boolean;
  wishlistIds: string[];
  country: string | null;
  distinctId: string | null;
}

/** Keep only plausible AliExpress numeric ids, capped so the column stays small. */
export function sanitizeWishlistIds(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  const out: string[] = [];
  for (const raw of items) {
    const id = String(raw ?? '').trim();
    if (/^\d{6,20}$/.test(id) && !out.includes(id)) out.push(id);
    if (out.length >= 50) break;
  }
  return out;
}

type Sql = ReturnType<typeof neon>;

export function newsletterSql(): Sql | null {
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  return dbUrl ? neon(dbUrl) : null;
}

let tableReady = false;

export async function ensureNewsletterTable(sql: Sql) {
  if (tableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS shopli_newsletter (
      id BIGSERIAL PRIMARY KEY,
      email TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'eu',
      source TEXT NOT NULL DEFAULT 'shopli_web',
      subscribed_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS shopli_newsletter_email_region_idx
    ON shopli_newsletter (email, region)
  `;
  await sql`
    ALTER TABLE shopli_newsletter
      ADD COLUMN IF NOT EXISTS wishlist_ids JSONB,
      ADD COLUMN IF NOT EXISTS country TEXT,
      ADD COLUMN IF NOT EXISTS consent_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS consent_text TEXT,
      ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS confirm_sent_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS unsubscribed_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS distinct_id TEXT,
      ADD COLUMN IF NOT EXISTS picks_sent_at TIMESTAMPTZ
  `;
  tableReady = true;
}

export async function handleNewsletterSignup(input: SignupInput): Promise<SignupResult> {
  if (!isValidEmail(input.email)) return { ok: false, message: 'Invalid email address' };
  const sql = newsletterSql();
  if (!sql) {
    console.log(`[NEWSLETTER] no DATABASE_URL, dropping signup (${input.region})`);
    return { ok: false, message: 'Service unavailable' };
  }

  try {
    await ensureNewsletterTable(sql);
    // Unsubscribing withdrew the old consent and confirmation, so the first sign-up after it starts over.
    const rows = (await sql`
      INSERT INTO shopli_newsletter
        (email, region, source, wishlist_ids, country, consent_at, consent_text, distinct_id)
      VALUES (
        ${input.email},
        ${input.region},
        ${input.source},
        ${input.wishlistIds.length ? JSON.stringify(input.wishlistIds) : null},
        ${input.country},
        ${input.marketing ? new Date() : null},
        ${input.consentText},
        ${input.distinctId}
      )
      ON CONFLICT (email, region) DO UPDATE SET
        wishlist_ids = CASE
          WHEN EXCLUDED.wishlist_ids IS NULL THEN shopli_newsletter.wishlist_ids
          WHEN shopli_newsletter.wishlist_ids IS NULL THEN EXCLUDED.wishlist_ids
          ELSE (
            SELECT jsonb_agg(DISTINCT v) FROM (
              SELECT jsonb_array_elements(shopli_newsletter.wishlist_ids) AS v
              UNION SELECT jsonb_array_elements(EXCLUDED.wishlist_ids)
            ) ids
          )
        END,
        source = CASE
          WHEN EXCLUDED.source IN ('shopli_wishlist', 'shopli_price_alert') THEN EXCLUDED.source
          ELSE shopli_newsletter.source
        END,
        country = COALESCE(EXCLUDED.country, shopli_newsletter.country),
        distinct_id = COALESCE(EXCLUDED.distinct_id, shopli_newsletter.distinct_id),
        consent_at = CASE
          WHEN (shopli_newsletter.unsubscribed_at IS NOT NULL AND shopli_newsletter.subscribed_at <= shopli_newsletter.unsubscribed_at) THEN EXCLUDED.consent_at
          ELSE COALESCE(EXCLUDED.consent_at, shopli_newsletter.consent_at)
        END,
        consent_text = CASE
          WHEN EXCLUDED.consent_at IS NOT NULL OR (shopli_newsletter.unsubscribed_at IS NOT NULL AND shopli_newsletter.subscribed_at <= shopli_newsletter.unsubscribed_at) THEN EXCLUDED.consent_text
          WHEN shopli_newsletter.consent_at IS NOT NULL THEN shopli_newsletter.consent_text
          ELSE COALESCE(EXCLUDED.consent_text, shopli_newsletter.consent_text)
        END,
        subscribed_at = CASE WHEN (shopli_newsletter.unsubscribed_at IS NOT NULL AND shopli_newsletter.subscribed_at <= shopli_newsletter.unsubscribed_at) THEN now() ELSE shopli_newsletter.subscribed_at END,
        confirmed_at = CASE WHEN (shopli_newsletter.unsubscribed_at IS NOT NULL AND shopli_newsletter.subscribed_at <= shopli_newsletter.unsubscribed_at) THEN NULL ELSE shopli_newsletter.confirmed_at END,
        confirm_sent_at = CASE WHEN (shopli_newsletter.unsubscribed_at IS NOT NULL AND shopli_newsletter.subscribed_at <= shopli_newsletter.unsubscribed_at) THEN NULL ELSE shopli_newsletter.confirm_sent_at END
      RETURNING id, email, region, country, subscribed_at, consent_at, confirmed_at, unsubscribed_at, confirm_sent_at
    `) as Recipient[];
    await sendConfirmation(sql, rows[0]);
    return { ok: true, message: 'Subscribed!' };
  } catch (err) {
    console.error('[NEWSLETTER] insert failed:', err);
    return { ok: false, message: 'Service unavailable' };
  }
}

/** Claims the row's one confirmation before sending, so repeated sign-ups cannot mail an address twice. */
async function sendConfirmation(sql: Sql, row: Recipient | undefined) {
  if (!row || row.confirmed_at || row.confirm_sent_at) return;
  const claimed = await sql`
    UPDATE shopli_newsletter SET confirm_sent_at = now()
    WHERE id = ${row.id} AND confirm_sent_at IS NULL
    RETURNING id
  `;
  if (!(claimed as unknown[]).length) return;
  const mail = confirmMail(row, process.env.CRON_SECRET || '');
  const sent = await sendMail({ to: row, kind: 'confirm', ...mail });
  if (!sent.ok) await sql`UPDATE shopli_newsletter SET confirm_sent_at = NULL WHERE id = ${row.id}`;
}

/** Sets confirmed_at; returns the row's region, or null when the link no longer applies. */
export async function confirmSubscriber(sql: Sql, id: string): Promise<string | null> {
  await ensureNewsletterTable(sql);
  const rows = (await sql`
    UPDATE shopli_newsletter
    SET confirmed_at = COALESCE(confirmed_at, now()), unsubscribed_at = NULL
    WHERE id = ${id} AND (unsubscribed_at IS NULL OR subscribed_at > unsubscribed_at)
    RETURNING region
  `) as Array<{ region: string }>;
  return rows[0]?.region ?? null;
}

export async function findSubscriber(sql: Sql, id: string): Promise<{ email: string; region: string } | null> {
  await ensureNewsletterTable(sql);
  const rows = (await sql`SELECT email, region FROM shopli_newsletter WHERE id = ${id}`) as Array<{ email: string; region: string }>;
  return rows[0] ?? null;
}

/** Stops all mail to the token's address, in every region, and drops its price watch. Returns the row's region. */
export async function unsubscribeAddress(sql: Sql, id: string): Promise<string | null> {
  const row = await findSubscriber(sql, id);
  if (!row) return null;
  await sql`
    UPDATE shopli_newsletter SET unsubscribed_at = now(), wishlist_ids = NULL
    WHERE email = ${row.email}
  `;
  await ensureWatchTable(sql);
  await sql`DELETE FROM shopli_price_watch WHERE email = ${row.email}`;
  return row.region;
}
