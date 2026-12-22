import { SAME_PRICE_BAND } from './verdict';
import type { BasketLang } from './basket';

/** What a saved item cost when its owner last looked, per region: the same listing costs different amounts elsewhere. */
export interface SeenPrice {
  price: number;
  at: number;
  /** The price on the visit before, kept so a reload does not wipe the change it just showed. */
  was?: number;
  wasAt?: number;
}
export type SeenPrices = Record<string, SeenPrice>;

const KEY = 'shopli_saved_prices';
/** Looks closer together than this are one visit. */
export const VISIT_MS = 12 * 3600_000;
const KEEP = 200;

export const seenKey = (region: string, id: string) => `${region}|${id}`;

export function lookAgain(before: SeenPrice | undefined, price: number, now: number): SeenPrice {
  if (!before) return { price, at: now };
  if (now - before.at < VISIT_MS) return { ...before, price };
  return { price, at: now, was: before.price, wasAt: before.at };
}

export interface PriceMove {
  /** Whole percent; negative is cheaper. */
  pct: number;
  since: number;
}

/** The move since the last visit, or null when there was none or it is too small to mean anything. */
export function moveOf(seen: SeenPrice | undefined): PriceMove | null {
  if (!seen?.was || !seen.wasAt || Math.abs(seen.price - seen.was) <= seen.was * SAME_PRICE_BAND) return null;
  return { pct: Math.round((seen.price / seen.was - 1) * 100), since: seen.wasAt };
}

export function readSeen(): SeenPrices {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}

/** Records the prices just read and returns the whole record. */
export function notePrices(region: string, prices: Array<{ id: string; price: number }>, now = Date.now()): SeenPrices {
  const seen = readSeen();
  for (const p of prices) if (p.price > 0) seen[seenKey(region, p.id)] = lookAgain(seen[seenKey(region, p.id)], p.price, now);
  const kept = Object.fromEntries(Object.entries(seen).sort((a, b) => b[1].at - a[1].at).slice(0, KEEP));
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* the list still shows current prices */ }
  return kept;
}

interface SavedCopy {
  save: string;
  saved: string;
  fell: (n: number) => string;
  down: (pct: number, day: string) => string;
  up: (pct: number, day: string) => string;
}

export const SAVED_COPY: Record<BasketLang, SavedCopy> = {
  en: { save: 'Save', saved: 'Saved', fell: (n) => `${n === 1 ? '1 price has' : `${n} prices have`} dropped since your last visit.`, down: (p, d) => `${p}% cheaper than on ${d}`, up: (p, d) => `${p}% more than on ${d}` },
  he: { save: 'שמירה', saved: 'נשמר', fell: (n) => (n === 1 ? 'מחיר אחד ירד מאז הביקור הקודם שלכם.' : `${n} מחירים ירדו מאז הביקור הקודם שלכם.`), down: (p, d) => `זול ב־${p}% לעומת ${d}`, up: (p, d) => `יקר ב־${p}% לעומת ${d}` },
  fr: { save: 'Enregistrer', saved: 'Enregistré', fell: (n) => (n === 1 ? '1 prix a baissé depuis votre dernière visite.' : `${n} prix ont baissé depuis votre dernière visite.`), down: (p, d) => `${p} % moins cher qu'avant (${d})`, up: (p, d) => `${p} % plus cher qu'avant (${d})` },
  de: { save: 'Merken', saved: 'Gemerkt', fell: (n) => (n === 1 ? '1 Preis ist seit deinem letzten Besuch gefallen.' : `${n} Preise sind seit deinem letzten Besuch gefallen.`), down: (p, d) => `${p} % günstiger als am ${d}`, up: (p, d) => `${p} % teurer als am ${d}` },
  es: { save: 'Guardar', saved: 'Guardado', fell: (n) => (n === 1 ? '1 precio ha bajado desde tu última visita.' : `${n} precios han bajado desde tu última visita.`), down: (p, d) => `${p} % más barato que el ${d}`, up: (p, d) => `${p} % más caro que el ${d}` },
  it: { save: 'Salva', saved: 'Salvato', fell: (n) => (n === 1 ? '1 prezzo è sceso dalla tua ultima visita.' : `${n} prezzi sono scesi dalla tua ultima visita.`), down: (p, d) => `${p}% in meno rispetto a prima (${d})`, up: (p, d) => `${p}% in più rispetto a prima (${d})` },
  ru: { save: 'Сохранить', saved: 'Сохранено', fell: (n) => `Подешевело товаров с прошлого визита: ${n}.`, down: (p, d) => `На ${p}% дешевле, чем ${d}`, up: (p, d) => `На ${p}% дороже, чем ${d}` },
};

export const savedCopy = (lang: string | undefined): SavedCopy => SAVED_COPY[(lang || 'en') as BasketLang] || SAVED_COPY.en;
