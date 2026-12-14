import type { StoreId } from './stores';

type Lang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';

/** Store names as each language writes them. */
const STORE_NAMES: Record<StoreId, Partial<Record<Lang, string>> & { en: string }> = {
  shein: { en: 'Shein', he: 'שיין', ru: 'Shein' },
};

interface StoreLineCopy {
  similar: (store: string) => string;
  less: (pct: number) => string;
  readOn: (store: string, day: string) => string;
}

const COPY: Record<Lang, StoreLineCopy> = {
  en: { similar: (s) => `Similar item at ${s}`, less: (p) => `${p}% less`, readOn: (s, d) => `${s} price on ${d}` },
  he: { similar: (s) => `פריט דומה ב${s}`, less: (p) => `זול ב-${p}%`, readOn: (s, d) => `המחיר ב${s} נכון ל-${d}` },
  fr: { similar: (s) => `Article similaire chez ${s}`, less: (p) => `${p} % moins cher`, readOn: (s, d) => `Prix ${s} du ${d}` },
  de: { similar: (s) => `Ähnlicher Artikel bei ${s}`, less: (p) => `${p} % günstiger`, readOn: (s, d) => `${s}-Preis vom ${d}` },
  es: { similar: (s) => `Artículo similar en ${s}`, less: (p) => `${p} % más barato`, readOn: (s, d) => `Precio de ${s} del ${d}` },
  it: { similar: (s) => `Articolo simile su ${s}`, less: (p) => `${p}% in meno`, readOn: (s, d) => `Prezzo ${s} del ${d}` },
  ru: { similar: (s) => `Похожий товар в ${s}`, less: (p) => `на ${p}% дешевле`, readOn: (s, d) => `Цена ${s} на ${d}` },
};

export function storeName(store: StoreId, lang: string): string {
  const names = STORE_NAMES[store];
  return (names as Record<string, string>)[lang] || names.en;
}

export function storeLineCopy(lang: string): StoreLineCopy {
  return COPY[(lang in COPY ? lang : 'en') as Lang];
}

/** Whole percent the other store is cheaper by, or null when it is not clearly cheaper. */
export function cheaperPct(otherPrice: number, ourPrice: number): number | null {
  if (!(otherPrice > 0) || !(ourPrice > 0)) return null;
  const pct = Math.round((1 - otherPrice / ourPrice) * 100);
  return pct >= 3 ? pct : null;
}
