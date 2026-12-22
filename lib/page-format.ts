import type { RegionConfig } from './regions';

export type PageLang = RegionConfig['lang'];

export const numberLocale = (lang: PageLang) => (lang === 'he' ? 'he-IL' : lang === 'en' ? 'en-US' : lang);

const legacy = (lang: PageLang) => lang === 'en' || lang === 'he';

/** The singular or plural wording for a count: French says "0 jour", German "0 Tage". */
export const plural = (lang: PageLang, n: number, one: string, other: string) =>
  new Intl.PluralRules(lang).select(n) === 'one' ? one : other;

/** A price inside a sentence or table: "12,50 €". English and Hebrew keep "12.50 EUR", as in the structured data. */
export function priceText(amount: number, currency: string, lang: PageLang): string {
  if (legacy(lang) || !/^[A-Z]{3}$/.test(currency)) return `${amount.toFixed(2)} ${currency}`;
  return new Intl.NumberFormat(lang, { style: 'currency', currency }).format(amount);
}

/** A sales figure short enough for a card: "12.0k", "12 k", "12 тыс.". */
export function shortCount(n: number, lang: PageLang): string {
  if (n < 1000) return String(n);
  if (legacy(lang)) return `${(n / 1000).toFixed(1)}k`;
  return new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** At most one decimal, with the language's own decimal mark: "4,7". */
export const oneDecimal = (n: number, lang: PageLang, digits = 0) =>
  n.toLocaleString(numberLocale(lang), { minimumFractionDigits: digits, maximumFractionDigits: 1, useGrouping: !legacy(lang) });
