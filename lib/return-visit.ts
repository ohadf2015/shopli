import { useEffect, useState } from 'react';

const OUT_KEY = 'shopli:out';
/** Shorter than this away is a mis-tap or the store failing to open, not a look at AliExpress. */
export const MIN_AWAY_MS = 5_000;
export const MAX_AWAY_MS = 30 * 60_000;

export interface OutClick {
  pid: string;
  t: number;
}

export function parseOut(raw: string | null): OutClick | null {
  try {
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v.pid === 'string' && typeof v.t === 'number' ? v : null;
  } catch {
    return null;
  }
}

/** Milliseconds since this visitor left this product for AliExpress, or null if they didn't or it was too short or too long ago. */
export function awayFor(out: OutClick | null, pid: string, now: number): number | null {
  if (!out || out.pid !== pid) return null;
  const away = now - out.t;
  return away >= MIN_AWAY_MS && away <= MAX_AWAY_MS ? away : null;
}

// localStorage, not sessionStorage: the in-app browser can send AliExpress to another app and bring people back in a new tab.
export function markOut(pid: string, now = Date.now()) {
  try {
    localStorage.setItem(OUT_KEY, JSON.stringify({ pid, t: now }));
  } catch {
    /* storage blocked */
  }
}

export function readOut(): OutClick | null {
  try {
    return parseOut(localStorage.getItem(OUT_KEY));
  } catch {
    return null;
  }
}

export function clearOut() {
  try {
    localStorage.removeItem(OUT_KEY);
  } catch {
    /* storage blocked */
  }
}

/** Below this, "instead" rows hold neighbours (a heated blanket for heated gloves), not alternatives. */
export const RETURN_OVERLAP = 0.25;

/** Up to three listings of the same thing, cheapest first. */
export function returnCards<T extends { price: number; overlap?: number; samePath?: boolean }>(cards: T[], { needPath = false, n = 3 } = {}): T[] {
  return cards
    .filter((c) => (c.overlap ?? 0) >= RETURN_OVERLAP && (!needPath || c.samePath === true))
    .sort((a, b) => a.price - b.price)
    .slice(0, n);
}

/** Machine Hebrew titles are short, so shared words like "electric heating" overlap across unrelated items; there the category must match too. */
export const needsSamePath = (lang: string) => lang === 'he';

/** Milliseconds the visitor was away if they came back to this product from AliExpress, else null. Rechecked on tab return and back-forward restore. */
export function useReturnAway(pid: string): number | null {
  const [away, setAway] = useState<number | null>(null);
  useEffect(() => {
    setAway(null);
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const ms = awayFor(readOut(), pid, Date.now());
      if (ms != null) setAway((cur) => cur ?? ms);
    };
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, [pid]);
  return away;
}

/** The listings the return section shows, or none when it stays closed. */
export function returnShown<T extends { price: number; overlap?: number; samePath?: boolean }>(cards: T[], minRow: number, lang: string): T[] {
  const r = returnCards(cards, { needPath: needsSamePath(lang) });
  return r.length >= minRow ? r : [];
}
