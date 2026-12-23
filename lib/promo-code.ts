const DAY = 86_400_000;

export interface PromoCode {
  code: string;
  /** The API's own English sentence, e.g. "On order over ILS 305.6 , get ILS 81.50 off". */
  value: string;
  minSpend: number | null;
  endsAt: string;
}

/** Dropped a day early: the API does not say which timezone the end date is in. */
export function isLivePromo(endsAt: string, now = new Date()): boolean {
  return Date.parse(`${endsAt.replace(' ', 'T')}Z`) - DAY >= now.getTime();
}

type Words = { terms: (off: string, min: string) => string; caveat: string };

const WORDS: Record<string, Words> = {
  en: { terms: (off, min) => `${off} off orders over ${min}`, caveat: "This is the seller's own code. It may not apply to every order or country." },
  he: { terms: (off, min) => `${off} הנחה בהזמנה מעל ${min}`, caveat: 'זה קוד של המוכר. ייתכן שהוא לא יתקבל בכל הזמנה או בכל מדינה.' },
  fr: { terms: (off, min) => `${off} de réduction dès ${min} de commande`, caveat: 'C’est le code du vendeur. Il peut ne pas s’appliquer à toutes les commandes ni dans tous les pays.' },
  de: { terms: (off, min) => `${off} Rabatt ab ${min} Bestellwert`, caveat: 'Das ist ein Code des Verkäufers. Er gilt vielleicht nicht für jede Bestellung oder jedes Land.' },
  es: { terms: (off, min) => `${off} de descuento en pedidos de más de ${min}`, caveat: 'Es un código del vendedor. Puede que no sirva para todos los pedidos ni en todos los países.' },
  it: { terms: (off, min) => `${off} di sconto sugli ordini oltre ${min}`, caveat: 'È un codice del venditore. Potrebbe non valere per tutti gli ordini o in tutti i paesi.' },
  ru: { terms: (off, min) => `скидка ${off} при заказе от ${min}`, caveat: 'Это код продавца. Он может действовать не для всех заказов и не во всех странах.' },
};

export const promoCaveat = (lang: string) => (WORDS[lang] || WORDS.en).caveat;

/** The code's saving and minimum in the page's language, or null when the API's sentence cannot be read. */
export function promoTerms(promo: Pick<PromoCode, 'value'>, lang: string): string | null {
  const m = /over\s+([A-Z]{3})\s*([\d.]+)\s*,?\s*get\s+([A-Z]{3})\s*([\d.]+)\s*off/i.exec(promo.value);
  if (!m) return null;
  const money = (currency: string, n: string) =>
    new Intl.NumberFormat(lang === 'he' ? 'he-IL' : lang, { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(Number(n));
  return (WORDS[lang] || WORDS.en).terms(money(m[3], m[4]), money(m[1], m[2]));
}
