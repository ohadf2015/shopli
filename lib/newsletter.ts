// Deals newsletter: email capture for Shopli, stored in Neon Postgres.
// The table self-creates on first use so a fresh DB never 500s.

import { createHash, createHmac } from 'crypto';
import { neon } from '@neondatabase/serverless';
import { Change, changeMail, ChangeText, ConfirmItem, confirmMail, MailInput, MailResult } from './mail';
import { mailCopy, type Confirmation } from './mail-copy';
import { mailPriceText } from './mail-layout';
import { createNeonWatchStore, ensureWatchTable, FetchedPrice, pdpUrl, seedBaselines } from './price-watch';

/** For the whole site. The same mail account sends price alerts and the admin sign-in code, so this stays well under its limit. */
export const CONFIRMS_PER_HOUR = 60;
/** For one network: requests from visitors, and apart from those the mails owners cause. */
export const SENDER_PER_HOUR = 6;
/** Mails a day to one address. The first two count per visitor, so a stranger cannot use up what its owner needs. */
export const MAILS_PER_DAY = { confirm: 3, change: 3, address: 20 };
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

/** Every column a sign-up writes. What mail went out and what was confirmed is the store's own to change. */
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
}

export type StoredRow = SignupRow & {
  id: number | string;
  confirmed_at: When;
  confirm_sent_at: When;
  unsubscribed_at: When;
  /** Changes with every write to the row. */
  version: string;
};

export interface MailClaim {
  email: string;
  /** Who asked, scrambled. */
  sender: string;
  kind: 'confirm' | 'change';
  /** The browser proved it reads this inbox. */
  owner: boolean;
  /** Mails before this do not count: the inbox's owner unsubscribed then, and is starting over. */
  since: When;
}

export interface NewsletterStore {
  find(email: string, region: string): Promise<StoredRow | null>;
  findById(id: string): Promise<StoredRow | null>;
  /** Adds a row; null when the address has one in this region already. */
  insert(row: SignupRow): Promise<StoredRow | null>;
  /** Writes over the row that was read; null when it changed since. A sign-up after unsubscribing clears the old confirmation. */
  update(row: SignupRow, was: StoredRow): Promise<StoredRow | null>;
  /**
   * Takes one of the visitor's requests for this hour; false when none is left or the site's mails for the hour are used up.
   * Asked before the address is looked at, so the answer says nothing about it.
   */
  takeRoom(sender: string): Promise<boolean>;
  /** Counts the mail against the caps and records it in one step: its id, null when the address has had enough, 'full' when the site or the visitor has. */
  claimMail(mail: MailClaim): Promise<string | null>;
  releaseMail(claim: string): Promise<void>;
  /** A confirmation went out for this row. */
  markMailed(id: number | string): Promise<void>;
  /**
   * The owner pressed the button. `deals` is the consent sentence they were shown, if any: an address that was never
   * confirmed keeps no consent they were not shown. Null when the link no longer applies, or the row changed since `was`.
   */
  confirm(id: string, deals: string | null, list?: { ids: string[]; was: StoredRow }): Promise<StoredRow | null>;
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

/** The items and prices of a sign-up that wait for the owner's click, or null when all of it can be stored at once. */
export function changeToConfirm(existing: StoredRow | null, input: SignupInput): Change | null {
  if (!isSettled(existing)) return null;
  if (input.marketing) return existing.consent_at ? null : { deals: true };
  if (input.owner && existing.confirmed_at) return null;
  const kept = existing.wishlist_ids ?? [];
  const [id] = input.wishlistIds;
  const late = input.wishlistIds.filter((i) => !kept.includes(i)).slice(Math.max(LIST_MAX - kept.length, 0));
  const items = [...(input.wanted && kept.includes(id) ? [id] : []), ...late];
  if (!items.length) return null;
  return { items, ...(input.wanted && items.includes(id) ? { first: { id, ...input.wanted } } : {}) };
}

/** True when a form may replace the price already recorded for this item. */
export const mayReanchor = (existing: StoredRow | null, input: SignupInput, id: string): boolean =>
  !isSettled(existing) || (!!input.owner && !!existing.confirmed_at) || !existing.wishlist_ids?.includes(id);

/** The row a sign-up leaves behind, given what was stored before it. */
export function planSignup(existing: StoredRow | null, input: SignupInput, now: Date): SignupRow {
  if (isSettled(existing) && !(input.owner && existing.confirmed_at)) {
    const waiting = changeToConfirm(existing, input)?.items ?? [];
    const ids = joinIds(existing.wishlist_ids, input.wishlistIds.filter((id) => !waiting.includes(id)));
    return { ...existing, wishlist_ids: ids?.length ? ids : null };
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
  };
}

/** Requests that met on one row try again at different moments. */
const pause = (tries: number) => new Promise((r) => setTimeout(r, Math.random() * 40 * tries));

export interface Signup {
  confirmation: Confirmation;
  /** The row as it was when this sign-up was decided on. */
  before: StoredRow | null;
  /** Set when part of the sign-up waits for the owner's click. */
  change: Change | null;
}

interface MailDeps {
  send: (m: MailInput) => Promise<MailResult>;
  secret: string;
  item?: ConfirmItem | null;
  /** The visitor's network, for the caps. */
  from?: string;
  /** False when this visitor or the site has no mail left this hour. */
  room?: boolean;
  /** Called when a mail should have gone out and did not. */
  onUnsent?: () => void;
  titles?: ItemTitles;
}

/** Null when `prepare` failed: the sign-up is stored, and no mail promises what was not saved. */
export async function signup(
  store: NewsletterStore,
  input: SignupInput,
  deps: MailDeps & { now?: Date; prepare?: () => Promise<boolean> },
): Promise<Signup | null> {
  const now = deps.now ?? new Date();
  for (let tries = 0; tries < 12; tries++) {
    if (tries) await pause(tries);
    const before = await store.find(input.email, input.region);
    const change = changeToConfirm(before, input);
    const plan = planSignup(before, input, now);
    const nothingNew = change && plan.wishlist_ids?.join() === before!.wishlist_ids?.join();
    const row = nothingNew ? before : before ? await store.update(plan, before) : await store.insert(plan);
    if (!row) continue;
    if (!change?.first && deps.prepare && !(await deps.prepare())) return null;
    const confirmation = await (change ? sendChange(store, row, change, input, deps) : sendConfirmation(store, row, input, deps)).catch((err): Confirmation => {
      console.error('[NEWSLETTER] confirmation failed after the row was saved:', err);
      deps.onUnsent?.();
      return 'not_sent';
    });
    return { confirmation, before, change };
  }
  throw new Error('the row kept changing');
}

export const senderId = (from: string | undefined, secret: string) => createHmac('sha256', secret).update(`newsletter sender:${from ?? ''}`).digest('base64url');

/** Sends one mail within the caps: true when it went out, false when it could not, null when this address has had enough. */
async function sendCapped(store: NewsletterStore, row: StoredRow, input: SignupInput, deps: MailDeps, mail: Omit<MailInput, 'to'>): Promise<boolean | null> {
  // An owner hears what really happened, so their count must not include what others asked for from the same network.
  const sender = senderId(input.owner ? `owner:${deps.from ?? ''}` : deps.from, deps.secret);
  const claim = deps.room === false ? 'full' : await store.claimMail({ email: row.email, sender, kind: mail.kind as MailClaim['kind'], owner: !!input.owner, since: row.unsubscribed_at });
  if (!claim) return null;
  if (claim === 'full') {
    deps.onUnsent?.();
    return false;
  }
  let sent = false;
  try {
    sent = (await deps.send({ to: row, ...mail })).ok === true;
  } finally {
    if (!sent) await store.releaseMail(claim);
  }
  if (!sent) deps.onUnsent?.();
  return sent;
}

async function sendChange(store: NewsletterStore, row: StoredRow, change: Change, input: SignupInput, deps: MailDeps): Promise<Confirmation> {
  const text = await describeChange(row, change, deps.titles, deps.item);
  const sent = await sendCapped(store, row, input, deps, { kind: 'change', ...changeMail(row, deps.secret, change, text) });
  return sent ? 'sent' : sent === null ? 'pending' : 'not_sent';
}

export type ItemTitles = (ids: string[], region: string) => Promise<Map<string, string>>;

/** What the change does to the row as it is now, in the words both the mail and its page show. */
export async function describeChange(row: StoredRow, change: Change, titles?: ItemTitles, item?: ConfirmItem | null): Promise<ChangeText> {
  const c = mailCopy(row.region);
  const kept = row.wishlist_ids ?? [];
  const next = joinIds(kept, change.items ?? []);
  const added = next.filter((id) => !kept.includes(id));
  const dropped = kept.filter((id) => !next.includes(id));
  const { first } = change;
  const ids = [...new Set([...(first ? [first.id] : []), ...added, ...dropped])];
  const names = (ids.length && (await titles?.(ids, row.region).catch(() => undefined))) || new Map<string, string>();
  const name = (id: string) => (id === first?.id && item?.title) || names.get(id) || c.change.item(id);
  const list = (heading: string, of: string[]) => (of.length ? [{ heading, items: of.map((id) => ({ title: name(id), url: pdpUrl(row.region, id) })) }] : []);
  return {
    lines: [
      ...(change.deals ? [c.consentDeals] : []),
      ...(first ? [`${name(first.id)}: ${c.confirmAlertTarget.replace('{price}', mailPriceText(row.region, first.target))}`] : []),
      ...(!row.confirmed_at && kept.length ? [c.change.alsoConfirms] : []),
    ],
    lists: [...list(c.change.dropped, dropped), ...list(c.change.added, added)],
  };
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
export async function applyChange(store: NewsletterStore, id: string, change: Change, seed: SeedPrices): Promise<StoredRow | null> {
  const { first, items = [], deals } = change;
  for (let tries = 0; tries < 12; tries++) {
    if (tries) await pause(tries);
    const was = await store.findById(id);
    if (!was || startsOver(was)) return null;
    const row = await store.confirm(id, deals ? mailCopy(was.region).consentDeals : null, { ids: joinIds(was.wishlist_ids, items), was });
    if (!row) continue;
    if (first && !(await seed(row.email, row.region, [{ id: first.id, title: '', price: first.price, currency: '' }], true, first.target))) {
      throw new Error('price not saved');
    }
    return row;
  }
  throw new Error('the row kept changing');
}

async function sendConfirmation(store: NewsletterStore, row: StoredRow, input: SignupInput, deps: MailDeps): Promise<Confirmation> {
  if (row.confirmed_at) return 'confirmed';
  const sent = await sendCapped(store, row, input, deps, { kind: 'confirm', ...confirmMail(row, deps.secret, deps.item) });
  if (sent) await store.markMailed(row.id);
  return sent ? 'sent' : sent === null && row.confirm_sent_at ? 'pending' : 'not_sent';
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

let logReady = false;

/** One line per mail to somebody the sign-up form named, and per request of a visitor (kind 'ask'). The address and the visitor are kept scrambled, for two days. */
async function ensureMailLog(sql: Sql) {
  if (logReady) return;
  const create = async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS shopli_mail_log (
        id BIGSERIAL PRIMARY KEY,
        address TEXT NOT NULL,
        sender TEXT NOT NULL,
        kind TEXT NOT NULL,
        sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`CREATE INDEX IF NOT EXISTS shopli_mail_log_sent_at ON shopli_mail_log (sent_at)`;
  };
  await create().catch(create);
  logReady = true;
}

export async function ensureNewsletterTable(sql: Sql) {
  if (tableReady) return;
  // Two cold instances can race on the DDL; the loser's retry finds it done.
  await createTable(sql).catch(() => createTable(sql));
  tableReady = true;
}

const COLUMNS = 'id, email, region, source, wishlist_ids, country, distinct_id, subscribed_at, consent_at, consent_text, confirmed_at, confirm_sent_at, unsubscribed_at, xmin::text AS version';

/** Null when no database is configured. */
export async function openNewsletterStore(): Promise<NewsletterStore | null> {
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl) return null;
  const sql = neon(dbUrl);
  await ensureNewsletterTable(sql);
  const values = (r: SignupRow) => [
    r.email, r.region, r.source, r.wishlist_ids ? JSON.stringify(r.wishlist_ids) : null, r.country, r.distinct_id, r.subscribed_at, r.consent_at, r.consent_text,
  ];
  const one = (rows: unknown) => ((rows as StoredRow[])[0] ?? null);
  return {
    async find(email, region) {
      return one(await sql(`SELECT ${COLUMNS} FROM shopli_newsletter WHERE lower(email) = lower($1) AND region = $2 ORDER BY id LIMIT 1`, [email, region]));
    },
    async findById(id) {
      return one(await sql(`SELECT ${COLUMNS} FROM shopli_newsletter WHERE id = $1`, [id]));
    },
    async insert(r) {
      return one(await sql(
        `INSERT INTO shopli_newsletter (email, region, source, wishlist_ids, country, distinct_id, subscribed_at, consent_at, consent_text)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (email, region) DO NOTHING RETURNING ${COLUMNS}`,
        values(r),
      ));
    },
    async update(r, was) {
      return one(await sql(
        `UPDATE shopli_newsletter SET email = $1, region = $2, source = $3, wishlist_ids = $4, country = $5, distinct_id = $6,
           subscribed_at = $7, consent_at = $8, consent_text = $9,
           confirmed_at = CASE WHEN unsubscribed_at >= subscribed_at THEN NULL ELSE confirmed_at END,
           confirm_sent_at = CASE WHEN unsubscribed_at >= subscribed_at THEN NULL ELSE confirm_sent_at END
         WHERE id = $10 AND xmin::text = $11 RETURNING ${COLUMNS}`,
        [...values(r), was.id, was.version],
      ));
    },
    async takeRoom(sender) {
      await ensureMailLog(sql);
      const [, , taken, [{ hour }]] = (await sql.transaction([
        sql`SELECT pg_advisory_xact_lock(hashtext('shopli_mail_log'))`,
        sql`DELETE FROM shopli_mail_log WHERE sent_at < now() - interval '2 days'`,
        sql`
          INSERT INTO shopli_mail_log (address, sender, kind)
          SELECT '', ${sender}, 'ask'
          WHERE (SELECT count(*) FROM shopli_mail_log WHERE sender = ${sender} AND kind = 'ask' AND sent_at > now() - interval '1 hour') < ${SENDER_PER_HOUR}
            AND (SELECT count(*) FROM shopli_mail_log WHERE kind <> 'ask' AND sent_at > now() - interval '1 hour') < ${CONFIRMS_PER_HOUR}
          RETURNING id`,
        sql`SELECT count(*)::int AS hour FROM shopli_mail_log WHERE kind <> 'ask' AND sent_at > now() - interval '1 hour'`,
      ])) as [unknown, unknown, unknown[], { hour: number }[]];
      if (hour >= CONFIRMS_PER_HOUR) console.error('[NEWSLETTER] the hourly email cap is reached; sign-ups get no email');
      return taken.length > 0;
    },
    async claimMail({ email, sender, kind, owner, since }) {
      await ensureMailLog(sql);
      const address = createHash('sha256').update(email.toLowerCase()).digest('base64url');
      // One claim at a time, each counting what the one before it wrote.
      const [, , claimed, [{ hour, mine }]] = (await sql.transaction([
        sql`SELECT pg_advisory_xact_lock(hashtext('shopli_mail_log'))`,
        sql`DELETE FROM shopli_mail_log WHERE sent_at < now() - interval '2 days'`,
        sql`
          INSERT INTO shopli_mail_log (address, sender, kind)
          SELECT ${address}, ${sender}, ${kind}
          WHERE (SELECT count(*) FROM shopli_mail_log WHERE address = ${address} AND sender = ${sender} AND kind = ${kind} AND sent_at > GREATEST(now() - interval '24 hours', ${since}::timestamptz)) < ${MAILS_PER_DAY[kind]}
            AND (${owner}::boolean OR (SELECT count(*) FROM shopli_mail_log WHERE address = ${address} AND sent_at > now() - interval '24 hours') < ${MAILS_PER_DAY.address})
            AND (NOT ${owner}::boolean OR (SELECT count(*) FROM shopli_mail_log WHERE sender = ${sender} AND kind <> 'ask' AND sent_at > now() - interval '1 hour') < ${SENDER_PER_HOUR})
            AND (SELECT count(*) FROM shopli_mail_log WHERE kind <> 'ask' AND sent_at > now() - interval '1 hour') < ${CONFIRMS_PER_HOUR}
          RETURNING id::text`,
        sql`SELECT count(*)::int AS hour, count(*) FILTER (WHERE sender = ${sender})::int AS mine FROM shopli_mail_log WHERE kind <> 'ask' AND sent_at > now() - interval '1 hour'`,
      ])) as [unknown, unknown, { id: string }[], { hour: number; mine: number }[]];
      if (claimed.length) return claimed[0].id;
      return hour >= CONFIRMS_PER_HOUR || (owner && mine >= SENDER_PER_HOUR) ? 'full' : null;
    },
    async releaseMail(claim) {
      await sql`DELETE FROM shopli_mail_log WHERE id = ${claim}`;
    },
    async markMailed(id) {
      await sql`UPDATE shopli_newsletter SET confirm_sent_at = now() WHERE id = ${id}`;
    },
    async confirm(id, deals, list) {
      return one(await sql(
        `UPDATE shopli_newsletter SET confirmed_at = COALESCE(confirmed_at, now()), unsubscribed_at = NULL,
           consent_at = CASE
             WHEN confirmed_at IS NOT NULL THEN COALESCE(consent_at, CASE WHEN $2::text IS NOT NULL THEN now() END)
             WHEN $2::text IS NOT NULL THEN now() END,
           consent_text = CASE
             WHEN $2::text IS NOT NULL AND (confirmed_at IS NULL OR consent_at IS NULL) THEN $2::text
             WHEN confirmed_at IS NULL AND consent_at IS NOT NULL THEN NULL
             ELSE consent_text END,
           wishlist_ids = CASE WHEN $3::text IS NULL THEN wishlist_ids ELSE $4::jsonb END
         WHERE id = $1 AND (unsubscribed_at IS NULL OR subscribed_at > unsubscribed_at) AND ($3::text IS NULL OR xmin::text = $3)
         RETURNING ${COLUMNS}`,
        [id, deals, list?.was.version ?? null, list?.ids.length ? JSON.stringify(list.ids) : null],
      ));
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
