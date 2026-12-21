import jpeg from 'jpeg-js';
import { decodePng } from './png';
import { passesQualityGate } from './quality';

/**
 * "The same item at another store": AliExpress has no product identity across
 * sellers, so a listing counts only when it reuses the same main photo, names no
 * conflicting spec, and is not so cheap that it must be an accessory or a part.
 * It misses sellers who shot their own photos; that is the intended direction.
 */

export const MAX_HASH_DISTANCE = 4;
/** Under this share of the viewed price it is a part or a smaller option, not the item. */
export const MIN_PRICE_RATIO = 0.6;
/** Shipping isn't compared, so a smaller gap could be eaten by it. */
export const MIN_SAVING_RATIO = 0.05;
/** Positive-feedback points the cheaper seller may trail the viewed one by. */
export const MAX_RATING_DROP = 3;

export interface Listing {
  id: string;
  title: string;
  price: number;
}

/** 64-bit difference hash of a greyscale-able RGBA bitmap, as 64 chars of 0/1. */
export function differenceHash(data: Uint8Array, width: number, height: number): string {
  const cell = (cx: number, cy: number) => {
    const x0 = Math.floor((cx * width) / 9);
    const x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * width) / 9));
    const y0 = Math.floor((cy * height) / 8);
    const y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * height) / 8));
    let sum = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * width + x) * 4;
        sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
    }
    return sum / ((x1 - x0) * (y1 - y0));
  };
  let bits = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += cell(x, y) > cell(x + 1, y) ? '1' : '0';
  return bits;
}

export function hashDistance(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

export async function imageHash(url: string, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/(^|\.)(aliexpress-media|alicdn)\.com$/.test(u.hostname)) return null;
    const res = await fetchImpl(`${url}_120x120.jpg`, {
      // Without this the CDN answers WebP, which the decoder cannot read.
      headers: { accept: 'image/jpeg' },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const file = Buffer.from(await res.arrayBuffer());
    // A photo uploaded as PNG comes back as PNG whatever is asked for.
    const img = file[0] === 0x89 ? decodePng(file) : jpeg.decode(file, { useTArray: true, maxMemoryUsageInMB: 32 });
    return differenceHash(img.data, img.width, img.height);
  } catch {
    return null;
  }
}

const UNIT = /(\d+(?:\.\d+)?)\s*-?\s*(mah|gb|tb|ml|oz|kg|cm|mm|inch|pcs|pack|w|l|g|m|v|a|k)(?![a-z0-9])/gi;
const MODEL = /\b(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{3,}\b/gi;

function specs(title: string): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const add = (k: string, v: string) => out.set(k, (out.get(k) || new Set()).add(v));
  for (const m of title.matchAll(UNIT)) add(m[2].toLowerCase(), m[1]);
  for (const m of title.replace(UNIT, ' ').matchAll(MODEL)) add('model', m[0].toLowerCase());
  return out;
}

/** False when both titles state the same kind of spec and share no value for it. */
export function specsAgree(a: string, b: string): boolean {
  const other = specs(b);
  for (const [kind, values] of specs(a)) {
    const theirs = other.get(kind);
    if (theirs && ![...values].some((v) => theirs.has(v))) return false;
  }
  return true;
}

function words(title: string): Set<string> {
  return new Set(title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));
}

export function titlesOverlap(a: string, b: string): boolean {
  const x = words(a);
  const y = words(b);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared >= 2 && shared / Math.min(x.size, y.size) >= 0.4;
}

export function isSameItem(source: Listing & { hash: string }, other: Listing & { hash: string }): boolean {
  return (
    other.id !== source.id &&
    other.price >= source.price * MIN_PRICE_RATIO &&
    hashDistance(source.hash, other.hash) <= MAX_HASH_DISTANCE &&
    titlesOverlap(source.title, other.title) &&
    specsAgree(source.title, other.title)
  );
}

export function worthSwitching(viewed: { price: number; rating: number }, other: { price: number; rating: number; volume: number }): boolean {
  return (
    other.price >= viewed.price * MIN_PRICE_RATIO &&
    other.price <= viewed.price * (1 - MIN_SAVING_RATIO) &&
    passesQualityGate(other) &&
    (!viewed.rating || other.rating >= viewed.rating - MAX_RATING_DROP)
  );
}

/** Words to search AliExpress with, so other sellers' wording of the same title still turns up. */
export function duplicateQueries(title: string): string[] {
  const w = title.split(/[^A-Za-z0-9.]+/).filter((x) => x.length > 1 && !/^(for|with|and|the|new|of|to|in|on|hot|sale)$/i.test(x));
  return [...new Set([w.slice(0, 6).join(' '), w.slice(1, 7).join(' '), w.slice(0, 3).join(' ')])].filter(Boolean);
}
