/**
 * The answers to "Should I buy this?", one row per friend and question. A question is only the random
 * token in the link a shopper sends; nothing is stored until somebody answers it.
 */
export interface AskTally { yes: number; no: number }

export interface AskAnswer {
  token: string;
  /** A random number the answering browser made up, so a changed mind replaces the first answer. */
  voter: string;
  productId: string;
  region: string;
  yes: boolean;
}

/** More answers than this on one question are not friends. */
export const ASK_MAX_ANSWERS = 50;
export const ASK_KEEP_DAYS = 90;

/** What `newAskToken` makes, and the only shape the server accepts. */
export const isAskToken = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]{16}$/.test(v);

let ensured: Promise<void> | null = null;
function ensureAskTable(sql: any): Promise<void> {
  ensured ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS ask_answers (
        token      TEXT NOT NULL,
        voter      TEXT NOT NULL,
        product_id TEXT NOT NULL,
        region     TEXT NOT NULL,
        yes        BOOLEAN NOT NULL,
        answered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (token, voter)
      )`;
    await sql`CREATE INDEX IF NOT EXISTS ask_answers_answered_at_idx ON ask_answers (answered_at)`;
  })().catch((e) => {
    ensured = null;
    throw e;
  });
  return ensured;
}

export async function readAsk(sql: any, token: string): Promise<AskTally> {
  await ensureAskTable(sql);
  const [row] = await sql`
    SELECT COUNT(*) FILTER (WHERE yes) AS yes, COUNT(*) FILTER (WHERE NOT yes) AS no
    FROM ask_answers WHERE token = ${token}`;
  return { yes: Number(row?.yes ?? 0), no: Number(row?.no ?? 0) };
}

/** Saves one answer. A friend who already answered may always change it; a full question takes nobody new. */
export async function saveAnswer(sql: any, a: AskAnswer): Promise<AskTally> {
  await ensureAskTable(sql);
  await sql`
    INSERT INTO ask_answers (token, voter, product_id, region, yes)
    SELECT ${a.token}, ${a.voter}, ${a.productId}, ${a.region}, ${a.yes}::boolean
    WHERE (SELECT COUNT(*) FROM ask_answers WHERE token = ${a.token} AND voter <> ${a.voter}) < ${ASK_MAX_ANSWERS}::int
    ON CONFLICT (token, voter) DO UPDATE SET yes = EXCLUDED.yes, answered_at = now()`;
  return readAsk(sql, a.token);
}

export async function pruneAsks(sql: any): Promise<void> {
  try {
    await ensureAskTable(sql);
    await sql`DELETE FROM ask_answers WHERE answered_at < now() - ${ASK_KEEP_DAYS}::int * INTERVAL '1 day'`;
  } catch (e) {
    console.warn('pruneAsks failed', String(e).slice(0, 300));
  }
}
