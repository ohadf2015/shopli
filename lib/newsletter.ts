// Deals newsletter: email capture for Shopli, stored in Neon Postgres.
// The table self-creates on first use so a fresh DB never 500s.

import { neon } from '@neondatabase/serverless';
import { ConfirmItem, confirmMail, MailInput, MailResult } from './mail';
import type { Confirmation } from './mail-copy';
import { ensureWatchTable } from './price-watch';

export const CONFIRMS_PER_HOUR = 30;
const ALERT_SOURCES = ['shopli_wishlist', 'shopli_price_alert'];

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

type When = Date | string | null;

/** Every column a sign-up writes. */
export interface SignupRow {
  email: string;
  region: string;
  source: string;
  wishlist_ids: string[] | null;
  country: string | null;
  distinct_id: string | null;
  subscribed_at: When;
  consent_at: When;
  consent_text: string | null;
  confirmed_at: When;
  confirm_sent_at: When;
}

export type StoredRow = SignupRow & { id: number | string; unsubscribed_at: When };

export interface NewsletterStore {
  find(email: string, region: string): Promise<StoredRow | null>;
  findById(id: string): Promise<StoredRow | null>;
  save(row: SignupRow, id?: number | string): Promise<StoredRow>;
  /** Confirmations sent to this address in the last 24 hours, and to anyone in the last hour. */
  confirmCounts(email: string): Promise<{ email24h: number; lastHour: number }>;
  claimConfirm(id: number | string): Promise<boolean>;
  releaseConfirm(id: number | string): Promise<void>;
  /** Sets confirmed_at; the row's region, or null when the link no longer applies. */
  confirm(id: string): Promise<string | null>;
  /** Stops all mail to the row's address in every region; the row's region, or null. */
  unsubscribe(id: string): Promise<string | null>;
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

const time = (w: When | undefined) => (w ? new Date(w).getTime() : 0);

/** The row a sign-up leaves behind, given what was stored before it. */
export function planSignup(existing: StoredRow | null, input: SignupInput, now: Date): SignupRow {
  // Unsubscribing withdrew the old consent and confirmation, so the first sign-up after it starts over.
  const restart = !existing || (!!existing.unsubscribed_at && time(existing.subscribed_at) <= time(existing.unsubscribed_at));
  const prev = restart ? null : existing;
  // New marketing consent needs its own confirmation, even on an address confirmed for price alerts.
  const newConsent = input.marketing && !prev?.consent_at;
  // The newest stay when the list is full: they are the ones just promised an alert.
  const ids = [...(prev?.wishlist_ids ?? []).filter((id) => !input.wishlistIds.includes(id)), ...new Set(input.wishlistIds)].slice(-50);
  return {
    email: input.email.toLowerCase(),
    region: input.region,
    source: ALERT_SOURCES.includes(input.source) ? input.source : existing?.source ?? input.source,
    wishlist_ids: ids.length ? ids : null,
    country: input.country ?? existing?.country ?? null,
    distinct_id: input.distinctId ?? existing?.distinct_id ?? null,
    subscribed_at: restart ? now : existing.subscribed_at,
    consent_at: newConsent ? now : prev?.consent_at ?? null,
    consent_text: newConsent || !prev?.consent_at ? input.consentText ?? prev?.consent_text ?? null : prev.consent_text,
    confirmed_at: newConsent ? null : prev?.confirmed_at ?? null,
    confirm_sent_at: newConsent ? null : prev?.confirm_sent_at ?? null,
  };
}

export async function signup(
  store: NewsletterStore,
  input: SignupInput,
  deps: { send: (m: MailInput) => Promise<MailResult>; secret: string; now?: Date; item?: ConfirmItem | null },
): Promise<Confirmation> {
  const existing = await store.find(input.email, input.region);
  const row = await store.save(planSignup(existing, input, deps.now ?? new Date()), existing?.id);
  try {
    return await sendConfirmation(store, row, deps);
  } catch (err) {
    console.error('[NEWSLETTER] confirmation failed after the row was saved:', err);
    return 'not_sent';
  }
}

async function sendConfirmation(
  store: NewsletterStore,
  row: StoredRow,
  deps: { send: (m: MailInput) => Promise<MailResult>; secret: string; item?: ConfirmItem | null },
): Promise<Confirmation> {
  if (row.confirmed_at) return 'confirmed';
  if (row.confirm_sent_at) return 'pending';
  // Caps stop the form being used to mail someone else's address over and over.
  const counts = await store.confirmCounts(row.email);
  if (counts.email24h > 0 || counts.lastHour >= CONFIRMS_PER_HOUR) return 'not_sent';
  if (!(await store.claimConfirm(row.id))) return 'pending';
  const sent = await deps.send({ to: row, kind: 'confirm', ...confirmMail(row, deps.secret, deps.item) });
  if (sent.ok === true) return 'sent';
  await store.releaseConfirm(row.id);
  return 'not_sent';
}

// ---------------------------------------------------------------------------
// Neon-backed store
// ---------------------------------------------------------------------------

type Sql = ReturnType<typeof neon>;

let tableReady = false;

async function createTable(sql: Sql) {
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
      ADD COLUMN IF NOT EXISTS picks_sent_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS picks_sent_ids JSONB,
      ADD COLUMN IF NOT EXISTS picks_checked_at TIMESTAMPTZ
  `;
}

export async function ensureNewsletterTable(sql: Sql) {
  if (tableReady) return;
  // Two cold instances can race on the DDL; the loser's retry finds it done.
  await createTable(sql).catch(() => createTable(sql));
  tableReady = true;
}

const COLUMNS = 'id, email, region, source, wishlist_ids, country, distinct_id, subscribed_at, consent_at, consent_text, confirmed_at, confirm_sent_at, unsubscribed_at';

/** Null when no database is configured. */
export async function openNewsletterStore(): Promise<NewsletterStore | null> {
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl) return null;
  const sql = neon(dbUrl);
  await ensureNewsletterTable(sql);
  const one = (rows: unknown) => ((rows as StoredRow[])[0] ?? null);
  return {
    async find(email, region) {
      return one(await sql(`SELECT ${COLUMNS} FROM shopli_newsletter WHERE lower(email) = lower($1) AND region = $2 ORDER BY id LIMIT 1`, [email, region]));
    },
    async findById(id) {
      return one(await sql(`SELECT ${COLUMNS} FROM shopli_newsletter WHERE id = $1`, [id]));
    },
    async save(r, id) {
      const values = [
        r.email, r.region, r.source, r.wishlist_ids ? JSON.stringify(r.wishlist_ids) : null, r.country, r.distinct_id,
        r.subscribed_at, r.consent_at, r.consent_text, r.confirmed_at, r.confirm_sent_at,
      ];
      if (id != null) {
        return one(await sql(
          `UPDATE shopli_newsletter SET email = $1, region = $2, source = $3, wishlist_ids = $4, country = $5, distinct_id = $6,
             subscribed_at = $7, consent_at = $8, consent_text = $9, confirmed_at = $10, confirm_sent_at = $11
           WHERE id = $12 RETURNING ${COLUMNS}`,
          [...values, id],
        ));
      }
      return one(await sql(
        `INSERT INTO shopli_newsletter
           (email, region, source, wishlist_ids, country, distinct_id, subscribed_at, consent_at, consent_text, confirmed_at, confirm_sent_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (email, region) DO UPDATE SET source = EXCLUDED.source
         RETURNING ${COLUMNS}`,
        values,
      ));
    },
    async confirmCounts(email) {
      const r = one(await sql(
        `SELECT count(*) FILTER (WHERE lower(email) = lower($1) AND confirm_sent_at > now() - interval '24 hours') AS email24h,
                count(*) FILTER (WHERE confirm_sent_at > now() - interval '1 hour') AS last_hour
         FROM shopli_newsletter`,
        [email],
      )) as unknown as { email24h: string; last_hour: string };
      return { email24h: Number(r.email24h), lastHour: Number(r.last_hour) };
    },
    async claimConfirm(id) {
      const rows = await sql`UPDATE shopli_newsletter SET confirm_sent_at = now() WHERE id = ${id} AND confirm_sent_at IS NULL RETURNING id`;
      return (rows as unknown[]).length > 0;
    },
    async releaseConfirm(id) {
      await sql`UPDATE shopli_newsletter SET confirm_sent_at = NULL WHERE id = ${id}`;
    },
    async confirm(id) {
      const rows = (await sql`
        UPDATE shopli_newsletter
        SET confirmed_at = COALESCE(confirmed_at, now()), unsubscribed_at = NULL
        WHERE id = ${id} AND (unsubscribed_at IS NULL OR subscribed_at > unsubscribed_at)
        RETURNING region
      `) as Array<{ region: string }>;
      return rows[0]?.region ?? null;
    },
    async unsubscribe(id) {
      const row = await this.findById(id);
      if (!row) return null;
      await sql`UPDATE shopli_newsletter SET unsubscribed_at = now(), wishlist_ids = NULL WHERE lower(email) = lower(${row.email})`;
      await ensureWatchTable(sql);
      await sql`DELETE FROM shopli_price_watch WHERE lower(email) = lower(${row.email})`;
      return row.region;
    },
  };
}
