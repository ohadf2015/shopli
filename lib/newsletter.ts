// Deals newsletter: email capture for Shopli, stored in Neon Postgres.
// The table self-creates on first use so a fresh DB never 500s.

import { neon } from '@neondatabase/serverless';
import { Change, ConfirmItem, confirmMail, MailInput, MailResult, signChange } from './mail';
import { mailCopy, type Confirmation } from './mail-copy';
import { createNeonWatchStore, ensureWatchTable, FetchedPrice, seedBaselines } from './price-watch';

export const CONFIRMS_PER_HOUR = 30;
const LIST_MAX = 50;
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
  /** The browser opened a link mailed to this address. */
  owner?: boolean;
  /** The price asked for on the first item, and its price now. */
  wanted?: { price: number; target: number } | null;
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
  /** Confirmations and change links sent to this address in the last 24 hours, and both to anyone in the last hour. */
  confirmCounts(email: string): Promise<{ email24h: number; changes24h: number; lastHour: number }>;
  claimChange(id: number | string): Promise<boolean>;
  releaseChange(id: number | string): Promise<void>;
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
    if (out.length >= LIST_MAX) break;
  }
  return out;
}

const time = (w: When | undefined) => (w ? new Date(w).getTime() : 0);

/** Unsubscribing withdrew the old consent and confirmation, so the first sign-up after it starts over. */
const startsOver = (row: StoredRow | null): boolean => !row || (!!row.unsubscribed_at && time(row.subscribed_at) <= time(row.unsubscribed_at));

/** A row its owner has been mailed about: a form may add to it, and anything more needs their click. */
const isSettled = (row: StoredRow | null): row is StoredRow => !startsOver(row) && !!(row!.confirmed_at || row!.confirm_sent_at);

/** The newest stay when the list is full: they are the ones just promised an alert. */
const joinIds = (kept: string[] | null | undefined, added: string[]): string[] =>
  [...(kept ?? []).filter((id) => !added.includes(id)), ...new Set(added)].slice(-LIST_MAX);

/** The part of a sign-up that waits for the owner's click, or null when it can be stored at once. */
export function changeToConfirm(existing: StoredRow | null, input: SignupInput): Change | null {
  if (!isSettled(existing)) return null;
  if (input.marketing) return existing.consent_at ? null : { deals: true };
  if (input.owner && existing.confirmed_at) return null;
  const kept = existing.wishlist_ids ?? [];
  const [id] = input.wishlistIds;
  const overfull = new Set([...kept, ...input.wishlistIds]).size > LIST_MAX;
  if (!overfull && !(input.wanted && kept.includes(id))) return null;
  return { items: input.wishlistIds, ...(input.wanted ? { first: { id, ...input.wanted } } : {}) };
}

/** True when a form may replace the price already recorded for this item. */
export const mayReanchor = (existing: StoredRow | null, input: SignupInput): boolean =>
  !isSettled(existing) || (!!input.owner && !!existing.confirmed_at) || !existing.wishlist_ids?.includes(input.wishlistIds[0]);

/** The row a sign-up leaves behind, given what was stored before it. */
export function planSignup(existing: StoredRow | null, input: SignupInput, now: Date): SignupRow {
  if (isSettled(existing) && !(input.owner && existing.confirmed_at)) {
    const { id: _, unsubscribed_at: __, ...row } = existing;
    const ids = changeToConfirm(existing, input) ? row.wishlist_ids : joinIds(row.wishlist_ids, input.wishlistIds);
    return { ...row, wishlist_ids: ids?.length ? ids : null };
  }
  const restart = startsOver(existing);
  const prev = restart ? null : existing;
  // The alert email never mentions deals, so confirming it must not confirm them too.
  const consented = prev?.confirmed_at || input.marketing ? prev : null;
  const newConsent = input.marketing && !consented?.consent_at;
  const ids = joinIds(prev?.wishlist_ids, input.wishlistIds);
  return {
    email: input.email.toLowerCase(),
    region: input.region,
    source: ALERT_SOURCES.includes(input.source) ? input.source : existing?.source ?? input.source,
    wishlist_ids: ids.length ? ids : null,
    country: input.country ?? existing?.country ?? null,
    distinct_id: input.distinctId ?? existing?.distinct_id ?? null,
    subscribed_at: restart ? now : existing!.subscribed_at,
    consent_at: newConsent ? now : consented?.consent_at ?? null,
    consent_text: consented?.consent_at ? consented.consent_text : input.consentText ?? consented?.consent_text ?? null,
    confirmed_at: prev?.confirmed_at ?? null,
    confirm_sent_at: prev?.confirm_sent_at ?? null,
  };
}

export async function signup(
  store: NewsletterStore,
  input: SignupInput,
  deps: MailDeps & { now?: Date; existing?: StoredRow | null },
): Promise<Confirmation> {
  const existing = deps.existing === undefined ? await store.find(input.email, input.region) : deps.existing;
  const change = changeToConfirm(existing, input);
  const row = change ? existing! : await store.save(planSignup(existing, input, deps.now ?? new Date()), existing?.id);
  try {
    return change ? await sendChange(store, row, change, deps) : await sendConfirmation(store, row, deps);
  } catch (err) {
    console.error('[NEWSLETTER] confirmation failed after the row was saved:', err);
    return 'not_sent';
  }
}

interface MailDeps {
  send: (m: MailInput) => Promise<MailResult>;
  secret: string;
  item?: ConfirmItem | null;
  /** False when this visitor has already caused enough mail. */
  mayMail?: () => boolean;
}

/** Caps stop the form being used to mail someone else's address over and over. */
async function underCaps(store: NewsletterStore, email: string, kind: 'email24h' | 'changes24h', deps: MailDeps): Promise<boolean> {
  const counts = await store.confirmCounts(email);
  if (counts.lastHour >= CONFIRMS_PER_HOUR) console.error('[NEWSLETTER] the hourly email cap is reached; sign-ups get no email');
  return counts[kind] === 0 && counts.lastHour < CONFIRMS_PER_HOUR && deps.mayMail?.() !== false;
}

async function sendChange(store: NewsletterStore, row: StoredRow, change: Change, deps: MailDeps): Promise<Confirmation> {
  if (!(await underCaps(store, row.email, 'changes24h', deps))) return 'not_sent';
  if (!(await store.claimChange(row.id))) return 'pending';
  const sent = await deps.send({ to: row, kind: 'change', ...confirmMail(row, deps.secret, deps.item, signChange(row.id, change, deps.secret)) });
  if (sent.ok === true) return 'sent';
  await store.releaseChange(row.id);
  return 'not_sent';
}

export type SeedPrices = (email: string, region: string, prices: FetchedPrice[], overwrite: boolean, target: number | null) => Promise<boolean>;

/** Records today's price, and the price asked for, for the items just signed up. False when it could not. */
export const seedPrices: SeedPrices = async (email, region, prices, overwrite, target) => {
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl || !prices.length) return false;
  try {
    const sql = neon(dbUrl);
    await ensureWatchTable(sql);
    await seedBaselines(createNeonWatchStore(sql), email, region, prices, { overwrite, target });
    return true;
  } catch (err) {
    console.warn('[NEWSLETTER] baseline not recorded at sign-up:', err);
    return false;
  }
};

/** Applies what the owner approved. Null when the address has unsubscribed since; throws when the price was not saved. */
export async function applyChange(store: NewsletterStore, id: string, change: Change, seed: SeedPrices, now = new Date()): Promise<StoredRow | null> {
  if (!(await store.confirm(id))) return null;
  const row = await store.findById(id);
  if (!row) return null;
  const { first, items = [], deals } = change;
  if (first && !(await seed(row.email, row.region, [{ id: first.id, title: '', price: first.price, currency: '' }], true, first.target))) {
    throw new Error('price not saved');
  }
  const { id: _, unsubscribed_at: __, ...kept } = row;
  const ids = joinIds(row.wishlist_ids, items);
  const consent = deals && !row.consent_at ? { consent_at: now, consent_text: mailCopy(row.region).consentDeals } : {};
  return store.save({ ...kept, wishlist_ids: ids.length ? ids : null, ...consent }, row.id);
}

async function sendConfirmation(store: NewsletterStore, row: StoredRow, deps: MailDeps): Promise<Confirmation> {
  if (row.confirmed_at) return 'confirmed';
  if (row.confirm_sent_at) return 'pending';
  if (!(await underCaps(store, row.email, 'email24h', deps))) return 'not_sent';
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
      ADD COLUMN IF NOT EXISTS change_sent_at TIMESTAMPTZ,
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
                count(*) FILTER (WHERE lower(email) = lower($1) AND change_sent_at > now() - interval '24 hours') AS changes24h,
                count(*) FILTER (WHERE confirm_sent_at > now() - interval '1 hour')
                  + count(*) FILTER (WHERE change_sent_at > now() - interval '1 hour') AS last_hour
         FROM shopli_newsletter`,
        [email],
      )) as unknown as { email24h: string; changes24h: string; last_hour: string };
      return { email24h: Number(r.email24h), changes24h: Number(r.changes24h), lastHour: Number(r.last_hour) };
    },
    async claimConfirm(id) {
      const rows = await sql`UPDATE shopli_newsletter SET confirm_sent_at = now() WHERE id = ${id} AND confirm_sent_at IS NULL RETURNING id`;
      return (rows as unknown[]).length > 0;
    },
    async releaseConfirm(id) {
      await sql`UPDATE shopli_newsletter SET confirm_sent_at = NULL WHERE id = ${id}`;
    },
    async claimChange(id) {
      const rows = await sql`
        UPDATE shopli_newsletter SET change_sent_at = now()
        WHERE id = ${id} AND (change_sent_at IS NULL OR change_sent_at <= now() - interval '24 hours') RETURNING id`;
      return (rows as unknown[]).length > 0;
    },
    async releaseChange(id) {
      await sql`UPDATE shopli_newsletter SET change_sent_at = NULL WHERE id = ${id}`;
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
