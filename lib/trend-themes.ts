import type { SlotRule } from './slot-match';
import { otherListingId } from './listing-number';
import { slotMatches } from './slot-match';
import { MIN_ORDERS, MIN_RATING, THEME_REGIONS } from './trend-theme-copy';

/**
 * Trend themes: one page per trend people are searching for right now (a series, a holiday, a way
 * to spend an evening), at /{region}/trend/{slug}, next to the product-type pages the daily run
 * builds (lib/trend-page.ts). A theme names several kinds of product that fit the trend; the
 * products, prices and orders are looked up live.
 *
 * How to find the next trend and add its page: docs/trend-themes.md. Everything here is pure; the
 * live lookups are in lib/trend-theme-build.ts.
 */
export type ThemeLang = 'en' | 'he';
type L = Record<ThemeLang, string>;

export interface ThemeSlot extends SlotRule {
  key: string;
  /** English searches, two at most: each one is an AliExpress call per render. */
  keywords: string[];
  caption: L;
  line: L;
  /** What to check on the listing before ordering. */
  tip: L;
  /** A warning, which stays in view when the tip is folded. */
  safety?: L;
}

export interface ThemeFact {
  text: L;
  /** Regions the fact is about. Omit for all. */
  regions?: string[];
  source: { name: string; url: string };
}

export interface TrendTheme {
  slug: string;
  /** Served at its address but linked from nowhere and closed to search engines, until somebody has looked at it live. */
  draft?: boolean;
  /** First and last day the page is served. After the last one its address sends visitors to the trend hub. */
  from: string;
  until: string;
  /** The day the facts were read at their sources. Printed on the page. */
  readOn: string;
  /** Two dark colours for the hero, light text on them. */
  tones: [string, string];
  title: L;
  metaTitle: L;
  metaDesc: L;
  /** One line where other pages link to this one. */
  hub: L;
  h1: L;
  intro: L;
  /** Why it is trending, each line with the page it was read on. The first one that fits the region leads. */
  facts: ThemeFact[];
  /** The slot whose pick opens the page. */
  hero: string;
  slots: ThemeSlot[];
  faq: Array<{ question: L; answer: L }>;
  /** Shown under the intro, for a theme named after somebody else's work. */
  notice?: L;
}

export const isThemeRegion = (region: string) => THEME_REGIONS.includes(region);
export const tt = (l: L, lang: string): string => (lang === 'he' ? l.he : l.en);

/**
 * Names that belong to a studio, a game or a fashion house. A listing that carries one is most
 * likely unlicensed, so no theme shows it, whatever the theme is about.
 */
export const OWNED_NAMES =
  /\b(harry|potter|hogwarts|gryffindor|slytherin|ravenclaw|hufflepuff|dumbledore|hobbit|gandalf|zelda|pokemon|pikachu|disney|marvel|anime|naruto|one piece|death note|sanrio|kuromi|cinnamoroll|my melody|hello kitty|labubu|lego|star wars|spider-?man|batman|minecraft|doctor who|tardis|genshin|ghibli|totoro|barbie|bluey|frozen|snoopy|nike|adidas|gucci|chanel|dior|louis vuitton|hermes|prada)\b/i;

/** Listings whose photos copy a film or series though their titles do not say so, seen by eye. */
const LOOKALIKES = ['3256807466457341', '3256809571828887', '3256809749816813', '3256807670753708', '1005007067537285', '3256811864066597', '3256813444426409'];
const blocked = new Set(LOOKALIKES.flatMap((id) => [id, otherListingId(id)!]));

/** What a listing needs to be shown in a slot: the right words, nobody else's name, and a sales record. */
export function fitsTheme(slot: SlotRule, p: { id: string; title: string; volume?: number; rating?: number }): boolean {
  return slotMatches(p.title, slot) && !OWNED_NAMES.test(p.title) && !blocked.has(p.id)
    && (p.volume ?? 0) >= MIN_ORDERS && (p.rating ?? 0) >= MIN_RATING;
}

const TRENDS = (geo: string) => ({ name: 'Google Trends', url: `https://trends.google.com/trending?geo=${geo}` });
const PINTEREST = { name: 'Pinterest Predicts 2027', url: 'https://business.pinterest.com/en-us/content/pinterest-predicts/' };

const BOOK_NOOK_NOT = ['telephone', 'phone booth', 'magic house', 'christmas', 'fridge', 'pharaoh', 'dark family', 'halloween'];

export const TREND_THEMES: TrendTheme[] = [
  {
    slug: 'wizard-style-gifts',
    from: '2026-12-27',
    until: '2027-03-31',
    readOn: '2026-12-27',
    tones: ['#1d1a3a', '#4a2b5e'],
    title: { en: 'Wizard-style finds', he: 'מוצרים בסגנון קוסמים' },
    metaTitle: { en: 'Wizard-Style Gifts for Harry Potter Fans: Best Picks for 2027', he: 'מתנות בסגנון קוסמים לחובבי הארי פוטר: הבחירות ל-2027' },
    metaDesc: {
      en: 'Floating candles, tiny libraries, leather journals, potion labels and wax seals from AliExpress, with today’s prices and our pick of each. Not official merchandise.',
      he: 'נרות מרחפים, ספריות מיניאטוריות, מחברות עור, תוויות שיקויים וחותמות שעווה מאליאקספרס, עם המחיר היום והבחירה שלנו. לא מוצרים רשמיים.',
    },
    hub: { en: 'Floating candles, tiny libraries and wax seals for fans of the new Harry Potter series', he: 'נרות מרחפים, ספריות מיניאטוריות וחותמות שעווה לחובבי הסדרה החדשה של הארי פוטר' },
    h1: { en: 'Wizard-style finds for Harry Potter fans', he: 'מוצרים בסגנון קוסמים לחובבי הארי פוטר' },
    intro: {
      en: 'The new series is on, and these bring the mood home: candles that hang in the air, a library that fits between two books, and paper worth sealing with wax.',
      he: 'הסדרה החדשה עלתה, ואלה מביאים את האווירה הביתה: נרות שתלויים באוויר, ספרייה שנכנסת בין שני ספרים, ומכתבים ששווה לחתום בשעווה.',
    },
    notice: {
      en: 'These are generic products, not official Harry Potter merchandise. Shopli has no link to the series, its studio or its author.',
      he: 'אלה מוצרים כלליים ולא מוצרים רשמיים של הארי פוטר. לשופלי אין קשר לסדרה, לאולפן או לסופרת.',
    },
    facts: [
      { regions: ['us'], source: TRENDS('US'), text: { en: 'Searches for “harry potter tv series” passed 1 million in the United States in a week, up more than 1,000%.', he: 'החיפוש harry potter tv series עבר מיליון חיפושים בארצות הברית בשבוע, עלייה של יותר מ-1,000%.' } },
      { regions: ['uk', 'eu'], source: TRENDS('GB'), text: { en: 'Searches for “harry potter tv series” passed 1 million in the United Kingdom in a week, up more than 1,000%.', he: 'החיפוש harry potter tv series עבר מיליון חיפושים בבריטניה בשבוע, עלייה של יותר מ-1,000%.' } },
      { regions: ['il'], source: TRENDS('IL'), text: { en: 'Searches for the Harry Potter series in Hebrew rose 500% in Israel in a week.', he: 'החיפוש "הארי פוטר סדרה" עלה בישראל ב-500% בשבוע.' } },
      {
        source: { name: 'Selectra', url: 'https://selectra.co.uk/tv-broadband/news/harry-potter-hbo-max-release-schedule-christmas-day-8am-finale-8-february-cost' },
        text: { en: 'The first two episodes came out on December 25. New ones follow weekly from January 4 to the finale on February 8, 2027 (UK dates).', he: 'שני הפרקים הראשונים עלו ב-25 בדצמבר. פרקים חדשים יעלו כל שבוע מ-4 בינואר ועד פרק הסיום ב-8 בפברואר 2027 (לפי התאריכים בבריטניה).' },
      },
    ],
    hero: 'candles',
    slots: [
      {
        key: 'candles',
        keywords: ['floating candles wand remote', 'led floating candles flameless'],
        match: ['floating candle', 'floating led candle', 'led floating candle', 'flying candle'],
        not: ['pool', 'water', 'tealight', 'tea light', 'wick', 'paraffin', 'wedding'],
        caption: { en: 'Floating candles', he: 'נרות מרחפים' },
        line: { en: 'Battery candles that hang from thin thread and switch on with a wand-shaped remote.', he: 'נרות על סוללות שתלויים על חוט דק ונדלקים בשלט בצורת שרביט.' },
        tip: { en: 'Each candle takes its own battery, so count the pack before you order. Many listings leave the batteries out.', he: 'לכל נר יש סוללה משלו, אז כדאי לספור כמה נרות יש בחבילה לפני שמזמינים. בהרבה מודעות הסוללות לא כלולות.' },
        safety: { en: 'Keep small and button batteries away from children.', he: 'שמרו סוללות קטנות וסוללות כפתור הרחק מילדים.' },
      },
      {
        key: 'library',
        keywords: ['book nook kit library', 'book nook kit bookstore'],
        match: ['book nook', 'booknook'],
        also: ['library', 'bookstore', 'bookshop', 'book store', 'book shop'],
        not: BOOK_NOOK_NOT,
        caption: { en: 'Tiny libraries to build', he: 'ספריות מיניאטוריות להרכבה' },
        line: { en: 'Wooden kits that become a lit library or old bookshop and slide between two books on the shelf.', he: 'ערכות עץ שהופכות לספרייה מוארת או לחנות ספרים ישנה ונכנסות בין שני ספרים על המדף.' },
        tip: { en: 'Compare the finished height and depth with your shelf, and check whether glue and batteries come in the box.', he: 'השוו את הגובה והעומק של הדגם המוכן למדף שלכם, ובדקו אם דבק וסוללות מגיעים בקופסה.' },
      },
      {
        key: 'journals',
        keywords: ['vintage leather journal', 'leather journal notebook embossed'],
        match: ['journal', 'notebook', 'diary'],
        also: ['leather'],
        not: ['refill', 'cover only', 'laptop', 'computer', 'sleeve', 'bag', 'a7'],
        caption: { en: 'Leather journals', he: 'מחברות עור' },
        line: { en: 'Notebooks with a strap or an embossed cover, for spells, recipes or homework.', he: 'מחברות עם רצועה או כריכה מוטבעת, ללחשים, למתכונים או לשיעורי בית.' },
        tip: { en: '“Leather” often means imitation leather (PU). The material line on the listing says which, and the page count is usually there too.', he: 'המילה "עור" מתארת לא פעם דמוי עור (PU). בשורת החומר במודעה כתוב במה מדובר, ובדרך כלל גם מספר הדפים.' },
      },
      {
        key: 'potions',
        keywords: ['potion bottle labels stickers', 'apothecary label stickers'],
        match: ['potion', 'apothecary'],
        also: ['label', 'sticker'],
        not: ['nail', 'mold', 'mould', 'necklace', 'earring', 'costume'],
        caption: { en: 'Potion labels', he: 'תוויות שיקויים' },
        line: { en: 'Old-style labels that turn the jars and bottles you already have into a shelf of potions.', he: 'תוויות בסגנון ישן שהופכות את הצנצנות והבקבוקים שיש בבית למדף שיקויים.' },
        tip: { en: 'Compare the label size with your jars.', he: 'השוו את גודל התווית לצנצנות שלכם.' },
        safety: { en: 'Keep a jar marked as a potion or a poison away from food and medicine.', he: 'צנצנת שמסומנת כשיקוי או כרעל שמים הרחק מאוכל ומתרופות.' },
      },
      {
        key: 'seals',
        keywords: ['wax seal stamp kit', 'sealing wax set'],
        match: ['wax seal', 'sealing wax', 'seal stamp', 'wax stamp'],
        not: ['logo', 'custom', 'remover', 'wedding'],
        caption: { en: 'Wax seals for letters', he: 'חותמות שעווה למכתבים' },
        line: { en: 'Melting stoves, spoons and stamps for closing a letter the old way.', he: 'כירות המסה, כפיות וחותמות לסגירת מכתב בדרך הישנה.' },
        tip: { en: 'Read what is in the set: many leave out the wax beads or the stamp.', he: 'קראו מה יש בסט: בהרבה מהם אין חרוזי שעווה או אין חותמת.' },
        safety: { en: 'Melting wax needs a flame, so it is a job for an adult.', he: 'להמסת השעווה צריך אש, אז זו עבודה למבוגר.' },
      },
      {
        key: 'orbs',
        keywords: ['crystal ball night lamp', 'plasma ball lamp'],
        match: ['crystal ball', 'plasma ball', 'galaxy ball'],
        not: ['photography', 'bracelet', 'necklace', 'chandelier'],
        caption: { en: 'Crystal ball lamps', he: 'מנורות כדור בדולח' },
        line: { en: 'A glass ball with a galaxy inside, or a plasma ball that answers your hand.', he: 'כדור זכוכית עם גלקסיה בפנים, או כדור פלזמה שמגיב למגע היד.' },
        tip: { en: 'Look at the diameter in centimetres, because photos make them look larger.', he: 'בדקו את הקוטר בסנטימטרים, כי בתמונות הכדור נראה גדול יותר.' },
        safety: { en: 'Keep a glass ball out of direct sun.', he: 'אל תשאירו כדור זכוכית בשמש ישירה.' },
      },
    ],
    faq: [
      { question: { en: 'Are these official Harry Potter products?', he: 'האם אלה מוצרים רשמיים של הארי פוטר?' }, answer: { en: 'No. They are generic products that suit the mood. We leave out listings that use the names, crests or characters, because on a marketplace those are often unlicensed. For official merchandise, buy from the studio’s own shop.', he: 'לא. אלה מוצרים כלליים שמתאימים לאווירה. אנחנו משאירים בחוץ מודעות שמשתמשות בשמות, בסמלים או בדמויות, כי בזירות מכירה הן לא פעם בלי רישיון. מוצרים רשמיים קונים בחנות של האולפן.' } },
      { question: { en: 'What makes the best small gift here?', he: 'מה כדאי לקנות כמתנה קטנה?' }, answer: { en: 'Potion labels and wax seals usually cost the least here and work with things you have at home. A tiny library kit takes a few evenings to build, so it suits someone who likes the making as much as the result.', he: 'תוויות השיקויים וחותמות השעווה הן בדרך כלל הזולות ביותר כאן ומשתלבות עם מה שיש בבית. הרכבה של ספרייה מיניאטורית לוקחת כמה ערבים, אז היא מתאימה למי שנהנה גם מהדרך.' } },
    ],
  },
  {
    slug: 'lunar-new-year-2027',
    from: '2026-12-27',
    until: '2027-02-20',
    readOn: '2026-12-27',
    tones: ['#5a0f16', '#9c2a1c'],
    title: { en: 'Lunar New Year 2027', he: 'השנה הסינית החדשה 2027' },
    metaTitle: { en: 'Lunar New Year 2027: Year of the Goat Decorations and Gifts', he: 'השנה הסינית החדשה 2027: קישוטים ומתנות לשנת העז' },
    metaDesc: {
      en: 'Year of the Goat decorations, red envelopes, tea sets and chopsticks from AliExpress, with today’s prices, our pick of each, and why to order early.',
      he: 'קישוטים לשנת העז, מעטפות אדומות, ערכות תה ומקלות אכילה מאליאקספרס, עם המחיר היום, הבחירה שלנו ולמה כדאי להזמין מוקדם.',
    },
    hub: { en: 'Goat decorations, red envelopes and tea sets for February 6', he: 'קישוטי עז, מעטפות אדומות וערכות תה לקראת 6 בפברואר' },
    h1: { en: 'Lunar New Year 2027: ready for the Year of the Goat', he: 'השנה הסינית החדשה 2027: מתכוננים לשנת העז' },
    intro: {
      en: 'The year turns on Saturday, February 6. Sellers slow down around the holiday, so order in the first half of January.',
      he: 'השנה מתחלפת בשבת, 6 בפברואר. המוכרים מאטים סביב החג, ולכן כדאי להזמין במחצית הראשונה של ינואר.',
    },
    facts: [
      { source: TRENDS('US'), text: { en: 'Searches for “chinese new year 2027” passed 10,000 in the United States in a week, up 50%, and were still rising.', he: 'החיפוש chinese new year 2027 עבר 10,000 חיפושים בארצות הברית בשבוע, עלייה של 50%, והמשיך לעלות.' } },
    ],
    hero: 'decor',
    slots: [
      {
        key: 'decor',
        keywords: ['chinese new year decoration 2027', 'spring festival lantern decoration'],
        match: ['new year', 'spring festival', 'lunar', 'lantern'],
        also: ['chinese', 'china', 'goat', 'sheep', 'spring festival', 'lunar'],
        not: ['balloon', 'christmas', 'xmas', 'gingerbread', 'elk', 'snowflake', 'santa', 'camping', 'solar', 'halloween', 'envelope', 'dress', 'qipao', 'hanfu', 'clothes', '2026', 'horse', 'dragon', 'snake', 'rabbit', 'tiger', 'brooch', 'keychain'],
        caption: { en: 'Decorations', he: 'קישוטים' },
        line: { en: 'Red and gold pieces for the door, the table and the car.', he: 'פריטים באדום ובזהב לדלת, לשולחן ולרכב.' },
        tip: { en: 'Read the animal and the year on the photo: 2027 is the goat, sometimes sold as the sheep. If you add paper lanterns, they come flat and need folding.', he: 'בדקו בתמונה את החיה ואת השנה: 2027 היא שנת העז, ולפעמים כותבים כבשה. עששיות נייר מגיעות שטוחות וצריך לפתוח אותן.' },
      },
      {
        key: 'goat',
        keywords: ['year of the goat', 'goat zodiac 2027'],
        match: ['goat', 'sheep', 'lamb'],
        also: ['zodiac', 'year', 'brooch', 'keychain', 'key chain', 'ornament', 'pendant', 'charm', 'lucky', 'figurine', 'mascot'],
        not: ['wool', 'leather', 'milk', 'soap', 'hoof', 'coin', 'yuan', 'coat', 'cashmere', 'slipper', 'farm', 'shear', 'fleece', 'rug', 'skin', 'christmas', 'envelope'],
        caption: { en: 'Little goats', he: 'עזים קטנות' },
        line: { en: 'Brooches, keychains and figures of the year’s animal, small enough to slip into an envelope or a bag.', he: 'סיכות, מחזיקי מפתחות ופסלונים של חיית השנה, קטנים מספיק למעטפה או לתיק.' },
        tip: { en: 'These are small. Check the size in millimetres and how many come in the pack.', he: 'הפריטים האלה קטנים. בדקו את הגודל במילימטרים וכמה יחידות יש בחבילה.' },
      },
      {
        key: 'envelopes',
        keywords: ['red envelope 2027', 'chinese new year red envelopes'],
        match: ['red envelope', 'red packet', 'hongbao', 'money envelope', 'lucky money'],
        not: ['wedding', 'children', 'horse', '2026', 'dragon', 'snake', 'rabbit', 'tiger'],
        caption: { en: 'Red envelopes', he: 'מעטפות אדומות' },
        line: { en: 'For lucky money, in packs for the whole family.', he: 'לכסף למזל, בחבילות לכל המשפחה.' },
        tip: { en: 'Check that your banknotes fit without folding: some envelopes are sized for smaller notes.', he: 'בדקו שהשטרות שלכם נכנסים בלי לקפל: חלק מהמעטפות מתאימות לשטרות קטנים יותר.' },
      },
      {
        key: 'tea',
        keywords: ['chinese tea set', 'gongfu tea set ceramic'],
        match: ['tea set', 'gaiwan', 'teaware', 'teapot', 'tea cup'],
        not: ['kids', 'toy', 'pretend', 'matcha', 'whisk', 'spoon', 'doll', 'christmas', 'coaster', 'strainer'],
        caption: { en: 'Tea sets', he: 'ערכות תה' },
        line: { en: 'A small pot and cups for the table, or a travel set as a gift.', he: 'קומקום קטן וספלים לשולחן, או ערכת נסיעות כמתנה.' },
        tip: { en: 'Cups in these sets are small, often under 100 ml. Ceramic can break on the way, so photograph the parcel when you open it.', he: 'הספלים בערכות האלה קטנים, לא פעם פחות מ-100 מ"ל. קרמיקה עלולה להישבר בדרך, אז צלמו את החבילה כשפותחים אותה.' },
      },
      {
        key: 'chopsticks',
        keywords: ['chopsticks gift set', 'wooden chopsticks pairs'],
        match: ['chopstick'],
        not: ['spoon', 'fork', 'training', 'trainer', 'kids', 'silicone', 'hair', 'disposable'],
        caption: { en: 'Chopsticks', he: 'מקלות אכילה' },
        line: { en: 'Reusable pairs in wood or steel for the family dinner.', he: 'זוגות רב־פעמיים מעץ או מפלדה לארוחה המשפחתית.' },
        tip: { en: 'Count pairs and not sticks, and wash wooden ones by hand.', he: 'ספרו זוגות ולא מקלות, ושטפו מקלות עץ ביד.' },
      },
    ],
    faq: [
      { question: { en: 'When is Lunar New Year 2027, and which animal is it?', he: 'מתי השנה הסינית החדשה ב-2027, ואיזו חיה מסמלת אותה?' }, answer: { en: 'It falls on Saturday, February 6, 2027, and opens the Year of the Goat. The same Chinese word covers goat, sheep and ram, so listings use all three.', he: 'היא חלה בשבת, 6 בפברואר 2027, ופותחת את שנת העז. בסינית אותה מילה מתארת עז, כבשה ואיל, ולכן המודעות משתמשות בכולן.' } },
      { question: { en: 'When should I order?', he: 'מתי כדאי להזמין?' }, answer: { en: 'By mid-January. Many sellers slow down or close around the holiday. Read the delivery estimate at checkout before you count on a date.', he: 'עד אמצע ינואר. הרבה מוכרים מאטים או סוגרים סביב החג. קראו את הערכת המשלוח בקופה לפני שסומכים על תאריך.' } },
    ],
  },
  {
    slug: 'craft-night',
    from: '2026-12-27',
    until: '2027-12-31',
    readOn: '2026-12-27',
    tones: ['#143c3a', '#2f6b52'],
    title: { en: 'Craft night at home', he: 'ערב יצירה בבית' },
    metaTitle: { en: 'Craft Night Kits for Adults: Best AliExpress Picks for 2027', he: 'ערכות יצירה למבוגרים: הבחירות מאליאקספרס ל-2027' },
    metaDesc: {
      en: 'Diamond painting, junk journals, crochet kits, stickers and book nooks from AliExpress, with today’s prices and our pick of each for a craft night with friends.',
      he: 'ציור יהלומים, יומני גזירים, ערכות סריגה, מדבקות וחדרונים למדף מאליאקספרס, עם המחיר היום והבחירה שלנו לערב יצירה עם חברים.',
    },
    hub: { en: 'Diamond painting, junk journals and crochet for an evening off the phone', he: 'ציור יהלומים, יומני גזירים וסריגה לערב בלי הטלפון' },
    h1: { en: 'Craft night: kits for an evening off the phone', he: 'ערב יצירה: ערכות לערב בלי הטלפון' },
    intro: {
      en: 'Pick one kit each, clear the table, and nobody needs to be good at it. Five kinds with a steady record of orders, and a pick to start from.',
      he: 'כל אחד בוחר ערכה, מפנים את השולחן, ואף אחד לא צריך להיות טוב בזה. חמישה סוגים שמזמינים מהם הרבה, ובחירה להתחיל ממנה.',
    },
    facts: [
      { source: { name: 'ABC News 4', url: 'https://abcnews4.com/news/state/google-trends-shares-their-trend-predictions-for-2027and-a-look-back-on-2026-trends' }, text: { en: 'Google says searches for “craft night” hit an all-time high, and “diamond art kits for adults” more than tripled in 2026.', he: 'לפי גוגל, החיפוש craft night הגיע לשיא של כל הזמנים, והחיפוש אחר ערכות ציור יהלומים למבוגרים גדל יותר מפי שלושה ב-2026.' } },
      { source: PINTEREST, text: { en: 'On Pinterest, searches for “cozy hobbies aesthetic” rose 130% in a year, and “craft night aesthetic” 70%.', he: 'בפינטרסט, החיפוש cozy hobbies aesthetic עלה ב-130% בשנה, ו-craft night aesthetic ב-70%.' } },
    ],
    hero: 'diamond',
    slots: [
      {
        key: 'diamond',
        keywords: ['diamond painting kit adults', '5d diamond painting full drill'],
        match: ['diamond painting', 'diamond art', 'diamond embroidery', 'diamond paint'],
        not: ['pen', 'sealer', 'glue', 'tool', 'tray', 'storage', 'light pad', 'accessor', 'wax', 'halloween', 'roller', 'custom', 'photo'],
        caption: { en: 'Diamond painting', he: 'ציור יהלומים' },
        line: { en: 'Press tiny coloured gems onto a printed canvas. It is slow, tidy and easy to share between two.', he: 'מדביקים אבנים קטנות וצבעוניות על בד מודפס. עבודה איטית, מסודרת וקלה לחלוקה בין שניים.' },
        tip: { en: 'Read the canvas size in centimetres and whether it is full or partial drill. The picture area is smaller than the canvas.', he: 'קראו את גודל הבד בסנטימטרים ואם הוא מכוסה כולו או רק בחלקו. שטח התמונה קטן מהבד.' },
        safety: { en: 'Keep the gems away from small children.', he: 'שמרו את האבנים הרחק מילדים קטנים.' },
      },
      {
        key: 'junk-journal',
        keywords: ['junk journal kit', 'vintage scrapbook paper set'],
        match: ['junk journal', 'scrapbooking paper', 'scrapbook paper', 'journal kit', 'material paper', 'journaling'],
        not: ['anime', 'cartoon', 'princess', 'christmas', 'washi'],
        caption: { en: 'Junk journals', he: 'יומני גזירים' },
        line: { en: 'Packs of old-style papers, labels and cut-outs to layer in a notebook with tickets and photos.', he: 'חבילות של ניירות, תוויות וגזירים בסגנון ישן להדבקה במחברת עם כרטיסים ותמונות.' },
        tip: { en: 'Look at the paper size and the number of designs: a pack of 100 can hold ten designs, ten times over.', he: 'בדקו את גודל הנייר ואת מספר העיצובים: בחבילה של 100 יכולים להיות עשרה עיצובים שחוזרים עשר פעמים.' },
      },
      {
        key: 'stickers',
        keywords: ['vintage scrapbook stickers', 'washi tape set'],
        match: ['washi', 'sticker'],
        not: ['anime', 'cartoon', 'princess', 'car ', 'laptop', 'nail', 'wall', 'christmas', 'tile', 'potion', 'kawaii'],
        caption: { en: 'Stickers and washi tape', he: 'מדבקות וסרטי וואשי' },
        line: { en: 'A cheap way to join in. One set does for the whole table.', he: 'דרך זולה להצטרף. סט אחד מספיק לכל השולחן.' },
        tip: { en: 'Washi rolls vary from 3 to 30 mm wide, and some are only two metres long. Both are in the description.', he: 'רוחב גלילי הוואשי נע בין 3 ל-30 מ"מ, וחלקם באורך שני מטרים בלבד. שני הנתונים מופיעים בתיאור.' },
      },
      {
        key: 'crochet',
        keywords: ['crochet kit beginners', 'crochet animal kit starter'],
        match: ['crochet kit', 'crochet set', 'crochet animal', 'crocheting kit', 'crochet starter', 'amigurumi', 'diy crochet'],
        also: ['kit', 'set', 'starter'],
        not: ['finished', 'cute family', 'velvet yarn', 'polyester', 'hat', 'dress', 'sweater', 'hook set', 'hooks set'],
        caption: { en: 'Crochet for beginners', he: 'סריגה למתחילים' },
        line: { en: 'A small animal, the yarn, a hook and instructions in one bag.', he: 'חיה קטנה, חוט, מסרגה והוראות בשקית אחת.' },
        tip: { en: 'Check that the instructions are in a language you read, or that the listing mentions a video.', he: 'בדקו שההוראות בשפה שאתם קוראים, או שבמודעה מוזכר סרטון הדרכה.' },
      },
      {
        key: 'book-nook',
        keywords: ['book nook kit', 'book nook shelf insert diy'],
        match: ['book nook', 'booknook'],
        not: [...BOOK_NOOK_NOT, 'furniture only', 'light only', 'barrel'],
        caption: { en: 'Book nooks', he: 'חדרונים למדף הספרים' },
        line: { en: 'A tiny street or shop to build over a few evenings and keep between your books.', he: 'רחוב או חנות זעירים שבונים בכמה ערבים ושומרים בין הספרים.' },
        tip: { en: 'Compare the finished size with your shelf, and check whether glue, paint and batteries are included.', he: 'השוו את המידות של הדגם המוכן למדף שלכם, ובדקו אם דבק, צבע וסוללות כלולים.' },
      },
    ],
    faq: [
      { question: { en: 'Which kit is easiest for a first craft night?', he: 'איזו ערכה הכי קלה לערב יצירה ראשון?' }, answer: { en: 'Stickers and junk journal papers need no skill and can be shared. Diamond painting is just as easy but takes longer than one evening. Crochet has the steepest start.', he: 'מדבקות וניירות ליומן גזירים לא דורשים ניסיון ואפשר לחלוק אותם. גם ציור יהלומים קל, אבל לוקח יותר מערב אחד. בסריגה ההתחלה היא הקשה ביותר.' } },
      { question: { en: 'What else do I need on the table?', he: 'מה עוד צריך על השולחן?' }, answer: { en: 'Scissors, a glue stick, a good lamp and a tray that keeps small pieces from rolling away.', he: 'מספריים, דבק סטיק, מנורה טובה ומגש ששומר על החלקים הקטנים במקום.' } },
    ],
  },
  {
    slug: 'hotel-at-home',
    from: '2026-12-27',
    until: '2027-12-31',
    readOn: '2026-12-27',
    tones: ['#20303f', '#5a4a3c'],
    title: { en: 'Hotel feeling at home', he: 'תחושה של מלון בבית' },
    metaTitle: { en: 'Hotel-Style Bedroom and Bathroom Finds for 2027', he: 'חדר שינה ואמבטיה בסגנון מלון: הבחירות ל-2027' },
    metaDesc: {
      en: 'Satin pillowcases, touch lamps, cotton towels, guest slippers and trays from AliExpress, with today’s prices and our pick of each for a hotel feeling at home.',
      he: 'ציפיות סאטן, מנורות מגע, מגבות כותנה, נעלי בית לאורחים ומגשים מאליאקספרס, עם המחיר היום והבחירה שלנו לתחושה של מלון בבית.',
    },
    hub: { en: 'Satin pillowcases, touch lamps and towels that make a room feel like a hotel', he: 'ציפיות סאטן, מנורות מגע ומגבות שנותנות לחדר תחושה של מלון' },
    h1: { en: 'Make your bedroom feel like a hotel', he: 'חדר השינה שלכם, בתחושה של מלון' },
    intro: {
      en: 'It is the small things that do it: a cool pillowcase, a lamp you tap, a towel that is thick enough. None of these needs a drill.',
      he: 'הדברים הקטנים עושים את זה: ציפית קרירה, מנורה שנדלקת בנגיעה, מגבת עבה מספיק. לאף אחד מאלה לא צריך מקדחה.',
    },
    facts: [
      { source: PINTEREST, text: { en: 'On Pinterest, searches for “hotel like bedroom” rose 70% in a year, and “guest room amenities” 60%.', he: 'בפינטרסט, החיפוש hotel like bedroom עלה ב-70% בשנה, ו-guest room amenities ב-60%.' } },
    ],
    hero: 'lamp',
    slots: [
      {
        key: 'lamp',
        keywords: ['cordless touch table lamp rechargeable', 'cordless table lamp restaurant'],
        match: ['table lamp', 'bedside lamp', 'desk lamp', 'night lamp', 'bedside light'],
        also: ['touch', 'cordless', 'rechargeable'],
        not: ['rgb', 'color changing', 'colour changing', '16 color', '13 color', '7 color', 'clip', 'bulb', 'kids', 'cartoon', 'moon', 'projector', 'magnetic', 'mosquito', 'foldable', 'folding', 'student', 'eye protection', 'phone', 'crystal'],
        caption: { en: 'Touch lamps for the bedside', he: 'מנורות מגע ליד המיטה' },
        line: { en: 'Cordless lamps you tap to dim, warm enough to read by and easy to carry to the table.', he: 'מנורות בלי כבל שמעמעמים בנגיעה, נעימות לקריאה וקלות להעברה לשולחן.' },
        tip: { en: 'Look for the battery size in mAh and the hours at full brightness. A charger is usually not included.', he: 'חפשו את גודל הסוללה ב-mAh ואת מספר השעות בעוצמה מלאה. מטען בדרך כלל לא כלול.' },
      },
      {
        key: 'pillowcases',
        keywords: ['satin pillowcase', 'satin pillow cover for hair'],
        match: ['pillowcase', 'pillow case', 'pillow cover'],
        also: ['satin'],
        not: ['sheet', 'throw', 'sofa', 'cushion', 'christmas'],
        caption: { en: 'Satin pillowcases', he: 'ציפיות סאטן' },
        line: { en: 'Smooth and cool to the touch, and the quickest change you can make to a bed.', he: 'חלקות וקרירות למגע, והשינוי המהיר ביותר שאפשר לעשות במיטה.' },
        tip: { en: 'Satin at this price is usually polyester, not silk. Measure your pillow: sizes differ between countries.', he: 'סאטן במחיר הזה עשוי בדרך כלל מפוליאסטר ולא ממשי. מדדו את הכרית: המידות משתנות בין מדינות.' },
      },
      {
        key: 'towels',
        keywords: ['cotton bath towel hotel', 'cotton towel set bathroom'],
        match: ['towel'],
        also: ['cotton'],
        not: ['compressed', 'disposable', 'printed', 'microfiber', 'sand', 'kids', 'baby', 'holder', 'rack', 'hair', 'paper', 'dish', 'cleaning', 'kitchen', 'car ', 'fishing', 'floor', 'mat ', 'mats', 'bath mat', 'golf', 'gym', 'sport', 'yoga', 'pet ', 'dog', 'bathrobe', 'turban'],
        caption: { en: 'Cotton towels', he: 'מגבות כותנה' },
        line: { en: 'Bath and hand towels in plain colours that look good folded.', he: 'מגבות גוף וידיים בצבעים חלקים שנראות טוב מקופלות.' },
        tip: { en: 'Weight tells you more than photos. Hotel towels are often 500 g per square metre or more, so look for the gsm figure.', he: 'המשקל אומר יותר מהתמונות. מגבות של מלון שוקלות לא פעם 500 גרם למ"ר ויותר, אז חפשו את הנתון gsm.' },
      },
      {
        key: 'slippers',
        keywords: ['disposable slippers hotel', 'spa slippers guests'],
        match: ['slipper'],
        also: ['disposable', 'hotel', 'spa'],
        not: ['tanning', 'eva', 'beach', 'flip', 'foldable', 'kids', 'christmas'],
        caption: { en: 'Slippers for guests', he: 'נעלי בית לאורחים' },
        line: { en: 'Packs of closed-toe slippers to leave by the guest bed.', he: 'חבילות של נעלי בית סגורות להשאיר ליד מיטת האורחים.' },
        tip: { en: 'One size often stops around EU 42 to 43. Check the sole length, and whether the price is for one pair or a pack.', he: 'מידה אחת מגיעה בדרך כלל עד 42 או 43. בדקו את אורך הסוליה, ואם המחיר הוא לזוג אחד או לחבילה.' },
      },
      {
        key: 'trays',
        keywords: ['vanity tray', 'bathroom tray decorative'],
        match: ['tray'],
        also: ['vanity', 'bathroom', 'perfume', 'jewelry', 'jewellery', 'cosmetic', 'decorative'],
        not: ['ice', 'dragon', 'drawer', 'ash', 'paint', 'caddy', 'mold', 'mould', 'christmas', 'baking', 'drain', 'draining', 'suction', 'tier', 'corner'],
        caption: { en: 'Trays for the sink and dresser', he: 'מגשים לכיור ולשידה' },
        line: { en: 'Put the soap, perfume and rings on one tray and the clutter looks planned.', he: 'שימו סבון, בושם וטבעות על מגש אחד, והבלגן נראה מתוכנן.' },
        tip: { en: 'Measure the space first, since many of these are the size of a hand.', he: 'מדדו קודם את המקום, כי הרבה מהמגשים האלה בגודל של כף יד.' },
      },
    ],
    faq: [
      { question: { en: 'What changes a bedroom most for the least money?', he: 'מה משנה חדר שינה הכי הרבה במעט כסף?' }, answer: { en: 'Light first, then the pillow. A warm lamp by the bed instead of the ceiling light changes the whole room, and a pillowcase costs little.', he: 'קודם התאורה, ואז הכרית. מנורה חמימה ליד המיטה במקום אור התקרה משנה את כל החדר, וציפית עולה מעט.' } },
      { question: { en: 'Are these the same products hotels buy?', he: 'האם אלה אותם מוצרים שבתי מלון קונים?' }, answer: { en: 'No. They are similar in style, sold by AliExpress sellers. Read the material and the size on each listing.', he: 'לא. הם דומים בסגנון ונמכרים על ידי מוכרים באליאקספרס. קראו את החומר ואת המידות בכל מודעה.' } },
    ],
  },
];

export const themeBySlug = (slug: string): TrendTheme | undefined => TREND_THEMES.find((t) => t.slug === slug);

const dayOf = (date: Date) => date.toISOString().slice(0, 10);
export const themeOpen = (t: TrendTheme, date: Date = new Date()): boolean => t.from <= dayOf(date) && dayOf(date) <= t.until;

/** Themes listed in a region today, drafts left out, in the order written: newest trend first. */
export const liveThemes = (region: string, date: Date = new Date()): TrendTheme[] =>
  isThemeRegion(region) ? TREND_THEMES.filter((t) => !t.draft && themeOpen(t, date)) : [];

export const themePath = (region: string, slug: string) => `/${region}/trend/${slug}`;

/** The facts a region's page prints, the one about its own country first. */
export const factsFor = (t: TrendTheme, region: string): ThemeFact[] => t.facts.filter((f) => !f.regions || f.regions.includes(region));

/** A link to a theme, in the region's language. */
export interface ThemeTile { slug: string; title: string; line: string; tones: [string, string] }
/** Tiles for the themes served in a region today. Built on the server, so pages carry only their own words. */
export const themeTiles = (region: string, lang: string, except = '', date: Date = new Date()): ThemeTile[] =>
  liveThemes(region, date).filter((t) => t.slug !== except).map((t) => ({ slug: t.slug, title: tt(t.title, lang), line: tt(t.hub, lang), tones: t.tones }));

/** One theme's words in the region's language, for the page's props. */
export function themeWords(t: TrendTheme, region: string, lang: string) {
  return {
    slug: t.slug, draft: !!t.draft, tones: t.tones, readOn: t.readOn, hero: t.hero,
    title: tt(t.title, lang), metaTitle: tt(t.metaTitle, lang), metaDesc: tt(t.metaDesc, lang), h1: tt(t.h1, lang), intro: tt(t.intro, lang),
    notice: t.notice ? tt(t.notice, lang) : null,
    facts: factsFor(t, region).map((f) => ({ text: tt(f.text, lang), source: f.source })),
    faq: t.faq.map((f) => ({ question: tt(f.question, lang), answer: tt(f.answer, lang) })),
    slots: Object.fromEntries(t.slots.map((s) => [s.key, { caption: tt(s.caption, lang), line: tt(s.line, lang), tip: tt(s.tip, lang), ...(s.safety ? { safety: tt(s.safety, lang) } : {}) }])) as Record<string, { caption: string; line: string; tip: string; safety?: string }>,
  };
}
export type ThemeWords = ReturnType<typeof themeWords>;
