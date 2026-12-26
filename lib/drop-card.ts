import type { PricePoint } from './verdict';
import { SITE_URL } from './seo';

/** Enough of the record to see the drop, few enough to fit in an address. */
const CARD_DAYS = 60;

const DAY = 86_400_000;

export interface DropCard {
  title: string;
  image: string;
  price: number;
  was: number;
  pct: number;
  symbol: string;
  /** Daily prices up to today, oldest first. */
  history: PricePoint[];
}

/** The picture of a drop post: the product's own photo over the line of prices we recorded (pages/api/og/drop.tsx). */
export function dropCardUrl({ title, image, price, was, pct, symbol, history }: DropCard): string {
  const params = new URLSearchParams({
    title, image, price: price.toFixed(2), was: was.toFixed(2), drop: String(pct), symbol,
    points: encodePoints(history.slice(-CARD_DAYS)),
  });
  return `${SITE_URL}/api/og/drop?${params}`;
}

/** "2026-12-15:6.49,1:6.59,2:6.59": the first day in full, then each day as its distance from the first. */
export function encodePoints(history: PricePoint[]): string {
  if (!history.length) return '';
  const first = Date.parse(history[0].day);
  return history.map((p, i) => `${i ? Math.round((Date.parse(p.day) - first) / DAY) : p.day}:${p.price}`).join(',');
}

export function decodePoints(raw: string | null): PricePoint[] {
  const parts = String(raw ?? '').split(',').slice(0, CARD_DAYS).map((s) => s.split(':'));
  const first = /^\d{4}-\d{2}-\d{2}$/.test(parts[0][0]) ? Date.parse(parts[0][0]) : NaN;
  if (Number.isNaN(first)) return [];
  return parts.flatMap(([at, price], i) => {
    const days = i ? Number(at) : 0;
    const value = Number(price);
    if (!Number.isInteger(days) || days < 0 || days > 400 || !(value > 0)) return [];
    return [{ day: new Date(first + days * DAY).toISOString().slice(0, 10), price: value, volume: null }];
  });
}
