/**
 * When each trend feed last ran and how it went, one row per feed. A feed that ran and found nothing
 * new is healthy, and without this it looks the same as one that never ran.
 */
export interface SourceRun {
  source: string;
  /** ISO time of the newest run, good or not. */
  ranAt: string;
  /** ISO time of the newest run that read something, or null if none has. */
  okAt: string | null;
  /** What the newest run read (searches, videos) and how many of them became readings. */
  read: number;
  found: number;
  /** Why the newest run failed, or which part of it did. */
  note: string | null;
}

export interface RunResult {
  ok: boolean;
  read: number;
  found: number;
  note?: string | null;
}

const MAX_NOTE = 200;

async function ensureRunsTable(sql: any): Promise<void> {
  await sql`CREATE TABLE IF NOT EXISTS trend_source_runs (
    source TEXT PRIMARY KEY, ran_at TIMESTAMPTZ NOT NULL, ok_at TIMESTAMPTZ, read INTEGER NOT NULL DEFAULT 0, found INTEGER NOT NULL DEFAULT 0, note TEXT)`;
}

/** Notes one run. Never throws: the readings matter more than the note about them. */
export async function recordRun(sql: any, source: string, r: RunResult): Promise<void> {
  const note = r.note ? r.note.replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE) : null;
  try {
    await ensureRunsTable(sql);
    await sql`INSERT INTO trend_source_runs (source, ran_at, ok_at, read, found, note)
      VALUES (${source}, now(), CASE WHEN ${r.ok}::boolean THEN now() END, ${r.read}, ${r.found}, ${note})
      ON CONFLICT (source) DO UPDATE SET ran_at = EXCLUDED.ran_at, ok_at = COALESCE(EXCLUDED.ok_at, trend_source_runs.ok_at),
        read = EXCLUDED.read, found = EXCLUDED.found, note = EXCLUDED.note`;
  } catch (e) {
    console.warn('[source-runs] not recorded', source, String(e).slice(0, 160));
  }
}

export async function readRuns(sql: any): Promise<SourceRun[]> {
  await ensureRunsTable(sql);
  const rows: any[] = await sql`SELECT source, ran_at, ok_at, read, found, note FROM trend_source_runs`;
  const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);
  return rows.map((r) => ({ source: r.source, ranAt: iso(r.ran_at)!, okAt: iso(r.ok_at), read: Number(r.read), found: Number(r.found), note: r.note ?? null }));
}
