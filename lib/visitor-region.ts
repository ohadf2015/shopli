/**
 * Which Shopli region a visitor most likely shops from, read in the browser
 * from the device's time zone and language. No lookup leaves the page.
 *
 * ChatGPT answers link to whatever regional copy of a product page they
 * found: Hungarian readers land on the UK page in pounds, Israeli readers on
 * the German page in euros. The product is the same in every region, so the
 * page can point them to the copy priced in their own currency.
 */

import { REGIONS, type RegionCode } from './regions';

const EURO_LANGS: Partial<Record<string, RegionCode>> = { fr: 'fr', de: 'de', it: 'it', es: 'es' };

/** European time zones where a euro page fits better than one in pounds, dollars or shekels. */
const EURO_ZONES = new Set([
  'Amsterdam', 'Andorra', 'Athens', 'Berlin', 'Bratislava', 'Brussels', 'Busingen', 'Dublin', 'Helsinki',
  'Lisbon', 'Ljubljana', 'Luxembourg', 'Madrid', 'Malta', 'Monaco', 'Nicosia', 'Paris', 'Riga', 'Rome',
  'San_Marino', 'Tallinn', 'Vaduz', 'Vatican', 'Vienna', 'Vilnius', 'Zagreb', 'Podgorica', 'Pristina',
  'Prague', 'Warsaw', 'Budapest', 'Bucharest', 'Sofia', 'Copenhagen', 'Stockholm', 'Oslo', 'Zurich',
  'Belgrade', 'Sarajevo', 'Skopje', 'Tirane', 'Kiev', 'Kyiv', 'Chisinau',
]);

const US_ZONE = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Sitka|Nome|Menominee|Adak|Metlakatla|Yakutat|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+)|Pacific\/Honolulu|US\/.+)$/;

/** The region whose prices fit this time zone and language, or null when none of ours does. */
export function regionForVisitor(timeZone: string | undefined, language: string | undefined): RegionCode | null {
  const tz = timeZone || '';
  const lang = (language || '').toLowerCase().slice(0, 2);
  if (tz === 'Asia/Jerusalem' || tz === 'Asia/Tel_Aviv') return lang === 'ru' ? 'ru' : 'il';
  if (tz === 'Europe/London' || tz === 'Europe/Belfast') return 'uk';
  if (US_ZONE.test(tz)) return 'us';
  const [area, city] = tz.split('/');
  if (area === 'Europe' && city && EURO_ZONES.has(city)) {
    // Belgians and Swiss read French or German as often as English: the language decides.
    return EURO_LANGS[lang] || 'eu';
  }
  if (tz === 'Atlantic/Canary' || tz === 'Atlantic/Madeira' || tz === 'Atlantic/Azores') return EURO_LANGS[lang] || 'eu';
  return null;
}

/** Countries with a euro page of their own, by time zone only: a German speaker in Vienna does not pay the German price. */
const EURO_HOME: Partial<Record<string, RegionCode>> = {
  'Europe/Berlin': 'de', 'Europe/Busingen': 'de', 'Europe/Paris': 'fr', 'Europe/Rome': 'it',
  'Europe/Madrid': 'es', 'Atlantic/Canary': 'es', 'Africa/Ceuta': 'es',
};

/**
 * The region whose page shows the same currency but the price of another country, when the visitor is in a
 * country we have a page for. AliExpress charges different prices for one listing across the euro countries.
 */
export function homePriceRegion(current: RegionCode, timeZone: string | undefined): RegionCode | null {
  const home = EURO_HOME[timeZone || ''];
  if (!home || REGIONS[home].currency !== REGIONS[current]?.currency) return null;
  return REGIONS[home].defaultShipTo === REGIONS[current].defaultShipTo ? null : home;
}

/** The line that shows a visitor the price in their own country. */
export const HOME_PRICE_HINT: Partial<Record<RegionCode, string>> = {
  de: 'Für Käufer in Deutschland kostet der Artikel {price}.',
  fr: 'Pour les acheteurs en France, cet article coûte {price}.',
  it: "Per chi acquista dall'Italia costa {price}.",
  es: 'Para compradores en España cuesta {price}.',
};

/** Euro-priced countries with no page of their own, by time zone. AliExpress quotes each its own price. */
const COUNTRY_ZONES = {
  'Europe/Amsterdam': 'NL', 'Europe/Warsaw': 'PL', 'Europe/Brussels': 'BE',
  'Europe/Lisbon': 'PT', 'Atlantic/Madeira': 'PT', 'Atlantic/Azores': 'PT',
} as const;

export type PricedCountry = (typeof COUNTRY_ZONES)[keyof typeof COUNTRY_ZONES];

export const isPricedCountry = (c: unknown): c is PricedCountry => (Object.values(COUNTRY_ZONES) as unknown[]).includes(c);

export function countryWithoutPage(current: RegionCode, timeZone: string | undefined): PricedCountry | null {
  if (REGIONS[current]?.currency !== 'EUR') return null;
  return (COUNTRY_ZONES as Record<string, PricedCountry>)[timeZone || ''] ?? null;
}

const COUNTRY_PRICE: Record<PricedCountry, Record<string, string>> = {
  NL: { nl: 'Voor kopers in Nederland kost dit artikel {price}.' },
  PL: { pl: 'Dla kupujących w Polsce ten produkt kosztuje {price}.' },
  PT: { pt: 'Para compradores em Portugal, este artigo custa {price}.' },
  BE: {
    en: 'For buyers in Belgium this item costs {price}.',
    nl: 'Voor kopers in België kost dit artikel {price}.',
    fr: 'Pour les acheteurs en Belgique, cet article coûte {price}.',
  },
};

/** The line with that price, in the reader's language where the country has several. */
export function countryPriceLine(country: PricedCountry, language: string | undefined): { lang: string; text: string } {
  const lines = COUNTRY_PRICE[country];
  const own = (language || '').toLowerCase().slice(0, 2);
  const lang = lines[own] ? own : Object.keys(lines)[0];
  return { lang, text: lines[lang] };
}

/** Whose price a page shows. Whole sentences, one per region: country names bend with the grammar around them. */
export const PRICE_FOR: Record<RegionCode, string> = {
  il: 'המחיר לקונים בישראל.',
  ru: 'Цена для покупателей в Израиле.',
  eu: 'This is the price for buyers in France. It can differ in your country.',
  uk: 'This is the price for buyers in the UK.',
  us: 'This is the price for buyers in the US.',
  fr: 'Prix pour les acheteurs en France.',
  de: 'Preis für Käufer in Deutschland.',
  it: "Prezzo per chi acquista dall'Italia.",
  es: 'Precio para compradores en España.',
};

/**
 * The region to point a visitor to from a page in `current`, or null when
 * the page already shows their currency or we cannot tell where they are.
 */
export function suggestedRegion(
  current: RegionCode,
  timeZone: string | undefined,
  language: string | undefined
): RegionCode | null {
  const home = regionForVisitor(timeZone, language);
  if (!home || home === current) return null;
  if (REGIONS[home]?.currency === REGIONS[current]?.currency) return null;
  return home;
}

/** The same page in another region: only the first path segment changes. */
export function pathInRegion(pathname: string, region: RegionCode): string | null {
  const m = /^\/([a-z]{2})(\/.*)?$/.exec(pathname);
  if (!m || !REGIONS[m[1]]) return null;
  return `/${region}${m[2] || ''}`;
}

/** The line that points there, in the visitor's language, naming their currency. */
export const REGION_HINT: Record<RegionCode, string> = {
  il: 'קונים מישראל? כאן המחיר בשקלים, עם חישוב המכס והמע״מ.',
  ru: 'Покупаете из Израиля? Здесь цена в шекелях с расчётом пошлины.',
  eu: 'Shopping from Europe? See this price in euros.',
  uk: 'Shopping from the UK? See this price in pounds.',
  us: 'Shopping from the US? See this price in dollars.',
  fr: 'Voir ce prix en euros.',
  de: 'Diesen Preis in Euro ansehen.',
  it: 'Vedi questo prezzo in euro.',
  es: 'Ver este precio en euros.',
};
