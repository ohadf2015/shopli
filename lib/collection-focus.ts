import { collectionFacts, type CollectionFacts } from './collection-facts';

/**
 * Titles and intros for the collections that already earn search impressions.
 *
 * Search Console shows people reaching /eu/collection/face-masks with queries
 * such as "buy face masks sheets", "buy cleansing masks" and "buy cleansing mask
 * for face"; /collection/shavers-trimmers and /collection/eyelash-serum are the
 * other two beauty collections that show up. Their titles said the category name
 * and a count. These say what the page holds, in the words searchers use, and
 * the intro under the heading is built from the listings on the page: the kinds
 * of product come from the collection's own keywords (lib/collections.ts), the
 * count and prices from collectionFacts().
 *
 * No claim here goes beyond what the page shows: no "best", no "cheapest", no
 * skin or hair outcome.
 */

type Lang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';
type L = Record<Lang, string>;

export interface CollectionFocus {
  /** Page title before the site name; short enough for the 60-character title budget with it. */
  title: L;
  /** The kinds of product the collection's keywords cover, as a noun phrase. */
  kinds: L;
}

export const COLLECTION_FOCUS: Record<string, CollectionFocus> = {
  'face-masks': {
    title: {
      en: 'Buy Face Masks: Sheet, Clay and Peel-Off',
      he: 'קנו מסכות פנים: מסכות בד, חימר וקילוף',
      fr: 'Masques visage : tissu, argile et peel-off',
      de: 'Gesichtsmasken kaufen: Tuch, Ton, Peel-off',
      es: 'Mascarillas faciales: tela, arcilla y peel-off',
      it: 'Maschere viso: tessuto, argilla e peel-off',
      ru: 'Маски для лица: тканевые, глиняные, плёнки',
    },
    kinds: {
      en: 'sheet masks, clay masks, charcoal masks, gel masks and peel-off masks',
      he: 'מסכות בד, מסכות חימר, מסכות פחם, מסכות ג׳ל ומסכות קילוף',
      fr: 'des masques en tissu, à l’argile, au charbon, en gel et peel-off',
      de: 'Tuchmasken, Tonmasken, Kohlemasken, Gelmasken und Peel-off-Masken',
      es: 'mascarillas de tela, de arcilla, de carbón, de gel y peel-off',
      it: 'maschere in tessuto, all’argilla, al carbone, in gel e peel-off',
      ru: 'тканевые, глиняные, угольные, гелевые маски и маски-плёнки',
    },
  },
  'shavers-trimmers': {
    title: {
      en: 'Electric Shavers and Trimmers: Foil and Rotary',
      he: 'מכונות גילוח וקוצצים חשמליים: רשת וסיבוביות',
      fr: 'Rasoirs et tondeuses électriques : grille, rotatif',
      de: 'Elektrorasierer und Trimmer: Folie und Rotation',
      es: 'Afeitadoras y recortadoras: de lámina y rotativas',
      it: 'Rasoi e regolabarba elettrici: lamina e rotativi',
      ru: 'Электробритвы и триммеры: сетчатые и роторные',
    },
    kinds: {
      en: 'foil shavers, rotary shavers, detail trimmers and nose-hair trimmers',
      he: 'מכונות גילוח רשת, מכונות גילוח סיבוביות, קוצצי פרטים וקוצצי שיער אף',
      fr: 'des rasoirs à grille, des rasoirs rotatifs, des tondeuses de précision et des tondeuses à poils de nez',
      de: 'Folienrasierer, Rotationsrasierer, Detailtrimmer und Nasenhaartrimmer',
      es: 'afeitadoras de lámina, afeitadoras rotativas, recortadoras de detalle y recortadoras de vello nasal',
      it: 'rasoi a lamina, rasoi rotativi, rifinitori e rifinitori per i peli del naso',
      ru: 'сетчатые бритвы, роторные бритвы, триммеры для детальной стрижки и триммеры для носа',
    },
  },
  'eyelash-serum': {
    title: {
      en: 'Eyelash Serums, Primers and Lash Lift Kits',
      he: 'סרומים לריסים, פריימר וערכות הרמת ריסים',
      fr: 'Sérums pour cils, bases et kits de rehaussement',
      de: 'Wimpernseren, Primer und Wimpernlifting-Sets',
      es: 'Sérums de pestañas, primers y kits de lifting',
      it: 'Sieri per ciglia, primer e kit laminazione',
      ru: 'Сыворотки и праймеры для ресниц, ламинирование',
    },
    kinds: {
      en: 'eyelash and eyebrow serums, lash conditioners, lash primers and lash lift kits',
      he: 'סרומים לריסים ולגבות, מרככי ריסים, פריימר לריסים וערכות הרמת ריסים',
      fr: 'des sérums pour cils et sourcils, des soins pour cils, des bases pour cils et des kits de rehaussement',
      de: 'Wimpern- und Augenbrauenseren, Wimpernpflege, Wimpern-Primer und Wimpernlifting-Sets',
      es: 'sérums para pestañas y cejas, acondicionadores, primers y kits de lifting de pestañas',
      it: 'sieri per ciglia e sopracciglia, balsami per ciglia, primer e kit per la laminazione',
      ru: 'сыворотки для ресниц и бровей, средства для ухода за ресницами, праймеры и наборы для ламинирования ресниц',
    },
  },
};

const LANGS: Lang[] = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'];
const lang7 = (lang: string): Lang => (LANGS.includes(lang as Lang) ? (lang as Lang) : 'en');

const SENTENCES: Record<
  Lang,
  {
    lists: (kinds: string) => string;
    range: (n: number, min: string, max: string) => string;
  }
> = {
  en: {
    lists: (k) => `This page lists ${k}.`,
    range: (n, a, b) => `${n} picks today, from ${a} to ${b}.`,
  },
  he: {
    lists: (k) => `בעמוד הזה תמצאו ${k}.`,
    range: (n, a, b) => `היום יש ${n} מוצרים נבחרים, במחירים מ-${a} עד ${b}.`,
  },
  fr: {
    lists: (k) => `Cette page présente ${k}.`,
    range: (n, a, b) => `${n} articles aujourd’hui, de ${a} à ${b}.`,
  },
  de: {
    lists: (k) => `Diese Seite zeigt ${k}.`,
    range: (n, a, b) => `Heute ${n} Angebote, von ${a} bis ${b}.`,
  },
  es: {
    lists: (k) => `Esta página reúne ${k}.`,
    range: (n, a, b) => `Hoy hay ${n} productos, de ${a} a ${b}.`,
  },
  it: {
    lists: (k) => `Questa pagina raccoglie ${k}.`,
    range: (n, a, b) => `Oggi ${n} prodotti, da ${a} a ${b}.`,
  },
  ru: {
    lists: (k) => `На этой странице собраны ${k}.`,
    range: (n, a, b) => `Сегодня ${n} товаров, от ${a} до ${b}.`,
  },
};

export function focusTitle(slug: string, lang: string): string | null {
  const f = COLLECTION_FOCUS[slug];
  return f ? f.title[lang7(lang)] : null;
}

interface Money {
  symbol: string;
}
const money = (m: Money, n: number) => `${m.symbol}${n.toFixed(2)}`;

/** How many picks the page shows today and their price range, straight from the listings. */
function rangeSentence(l: Lang, facts: CollectionFacts, m: Money): string {
  return SENTENCES[l].range(facts.count, money(m, facts.minPrice), money(m, facts.maxPrice));
}

/** The paragraph under the heading: what the page holds, then what today's listings show. */
export function focusIntro(slug: string, lang: string, products: Parameters<typeof collectionFacts>[0], currencySymbol: string): string | null {
  const f = COLLECTION_FOCUS[slug];
  if (!f) return null;
  const l = lang7(lang);
  const facts = collectionFacts(products);
  const kinds = SENTENCES[l].lists(f.kinds[l]);
  return facts ? `${kinds} ${rangeSentence(l, facts, { symbol: currencySymbol })}` : kinds;
}

/** Search-result description: the kinds of product, then the price range of today's listings. */
export function focusDescription(slug: string, lang: string, products: Parameters<typeof collectionFacts>[0], currencySymbol: string): string | null {
  const f = COLLECTION_FOCUS[slug];
  if (!f) return null;
  const l = lang7(lang);
  const facts = collectionFacts(products);
  const kinds = f.kinds[l].charAt(0).toUpperCase() + f.kinds[l].slice(1) + '.';
  return facts ? `${kinds} ${rangeSentence(l, facts, { symbol: currencySymbol })}` : kinds;
}
