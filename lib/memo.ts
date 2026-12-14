// Per-instance copy of a database answer, so repeat renders on a warm function skip Postgres.
// Entries outlive nothing the CDN would not already serve: callers pass the price window or shorter.
export const MEMO_MS = 60 * 60 * 1000;

export function ttlMemo<V>(ttlMs: number = MEMO_MS, max = 5000) {
  const entries = new Map<string, { value: V; until: number }>();
  return {
    get(key: string, now = Date.now()): V | undefined {
      const e = entries.get(key);
      if (!e) return undefined;
      if (e.until <= now) {
        entries.delete(key);
        return undefined;
      }
      return structuredClone(e.value);
    },
    set(key: string, value: V, now = Date.now(), until = now + ttlMs): void {
      if (!Number.isFinite(until)) return;
      entries.delete(key);
      entries.set(key, { value: structuredClone(value), until });
      if (entries.size > max) entries.delete(entries.keys().next().value as string);
    },
  };
}
