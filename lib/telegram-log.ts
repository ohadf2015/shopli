/** What each channel has already been sent, so the same product does not come back day after day. */
function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

let ensured = false;
async function ensureTable(sql: any) {
  if (ensured) return;
  await sql`
    CREATE TABLE IF NOT EXISTS telegram_posts (
      channel TEXT NOT NULL,
      item    TEXT NOT NULL,
      sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (channel, item)
    )`;
  ensured = true;
}

/** Items sent to the channel within `days`. Null when the log could not be read, which is not the same as "nothing sent". */
export async function sentLately(channel: string, days: number, sql: any = db()): Promise<Set<string> | null> {
  if (!sql) return null;
  try {
    await ensureTable(sql);
    const rows: Array<{ item: string }> = await sql`
      SELECT item FROM telegram_posts WHERE channel = ${channel} AND sent_at > now() - make_interval(days => ${days})`;
    return new Set(rows.map((r) => r.item));
  } catch (e) {
    console.warn('telegram log not read', String(e).slice(0, 200));
    return null;
  }
}

export async function markSent(channel: string, item: string, sql: any = db()): Promise<void> {
  if (!sql) return;
  try {
    await ensureTable(sql);
    await sql`
      INSERT INTO telegram_posts (channel, item) VALUES (${channel}, ${item})
      ON CONFLICT (channel, item) DO UPDATE SET sent_at = now()`;
  } catch (e) {
    console.warn('telegram log not written', String(e).slice(0, 200));
  }
}
