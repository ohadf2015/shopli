/**
 * What every page needs to link to the deal deck, kept apart from lib/deck.ts so the
 * header and the homepage carry one short label per language and not the deck's whole copy.
 */
export const DECK_PATH = 'surprise';
export const deckPath = (region: string) => `/${region}/${DECK_PATH}`;

const NAV: Record<string, string> = {
  en: 'Surprise me',
  he: 'הפתיעו אותי',
  fr: 'Surprenez-moi',
  de: 'Überrasch mich',
  es: 'Sorpréndeme',
  it: 'Sorprendimi',
  ru: 'Удиви меня',
};

export const deckNavLabel = (lang: string | undefined) => NAV[lang || 'en'] || NAV.en;
export const DECK_NAV_LANGS = Object.keys(NAV);
