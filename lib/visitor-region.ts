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
