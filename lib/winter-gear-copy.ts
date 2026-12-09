import { DUTY_FREE_THRESHOLD_USD, IL_VAT_RATE } from './landed-cost';
import { MAX_LOW_SHARE, MIN_WRITTEN } from './trend-pick';
import { MIN_ORDERS, MIN_RATE } from './desk-robots';
import type { WinterGearKind } from './winter-gear';

/** The day the sources below were last read. Pages print it; move it when they are re-read. */
export const WINTER_GEAR_SOURCES_CHECKED = '2026-12-09';

/**
 * What the research paragraphs rest on. A source with a product id is the
 * buyer reviews of that listing, read on AliExpress; the page links to the
 * listing on Shopli, where the same reviews are shown.
 */
export const WINTER_GEAR_SOURCES = {
  vestReviews: { name: { en: 'Buyer reviews of a best selling heated vest', he: 'ביקורות קונים על אפוד מחומם נמכר במיוחד' }, productId: '3256807371542195' },
  vestRuntime: { name: { en: 'Buyer reviews of a heated vest with 9 zones', he: 'ביקורות קונים על אפוד מחומם עם 9 אזורי חימום' }, productId: '3256806983483860' },
  padReviews: { name: { en: 'Buyer reviews of an electric heating pad', he: 'ביקורות קונים על כרית חימום חשמלית' }, productId: '1005009880928888' },
  handReviews: { name: { en: 'Buyer reviews of a pair of rechargeable hand warmers', he: 'ביקורות קונים על זוג מחממי ידיים נטענים' }, productId: '3256812962723694' },
  balaclavaReviews: { name: { en: 'Buyer reviews of a fleece-lined balaclava', he: 'ביקורות קונים על כובע גרב עם בטנה רכה' }, productId: '1005010439390368' },
  lfb: { name: { en: 'London Fire Brigade: electric blankets', he: 'מכבי האש של לונדון: שמיכות חשמליות' }, url: 'https://london-fire.gov.uk/safety/the-home/electrical-items/electric-blankets' },
  israelPower: { name: { en: 'Ben-Gurion University: electricity in Israel', he: 'אוניברסיטת בן־גוריון: החשמל בישראל' }, url: 'https://in.bgu.ac.il/en/Global/Pages/Hospitality/Voltage.aspx' },
} as const;
export type WinterSourceKey = keyof typeof WINTER_GEAR_SOURCES;

export function winterSourceHref(key: WinterSourceKey, region: string): string {
  const s: { productId?: string; url?: string } = WINTER_GEAR_SOURCES[key];
  return s.productId ? `/${region}/product/${s.productId}` : s.url!;
}

type Faq = { question: string; answer: string };
type Fact = { text: string; source: WinterSourceKey };
type Check = { title: string; body: string };

export interface WinterKindCopy {
  name: string;
  /** One line where other pages link to this one. */
  short: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  facts: Fact[];
  checks: Check[];
  faq: Faq[];
}

export interface WinterGearCopy {
  crumb: string;
  guides: string;
  /** Where the /winter page links one of its sections to a guide. */
  readGuide: (name: string) => string;
  kinds: Record<WinterGearKind, WinterKindCopy>;
  /** A line for one region only, such as the voltage to buy. */
  regionNote: (kind: WinterGearKind, region: string) => Fact | null;
  vatFaq?: Faq;
  /** English buyer tags in this language. Null means the tags are shown as written. */
  tagNames: Record<string, string> | null;
  ui: {
    ourPick: string; buy: string; others: string; otherGuides: string; whatReviewsSay: string; beforeOrder: string; faqTitle: string;
    orders: (n: string) => string; positive: (n: number) => string; stars: (avg: string, n: string) => string;
    priceRange: (min: string, max: string) => string; todayRange: (range: string) => string; beforeShipping: string; checkedAt: (when: string) => string;
    sellerPhoto: string; fromBuyers: string; complaintFrom: string; reviewsSource: string; affiliate: string;
    how: string; howBody: string; none: string; sources: string; sourcesRead: (when: string) => string;
    buyersSay: string; voiceIntro: (n: number) => string; praised: string; complained: string; times: (n: string) => string;
    fit: (small: number, ok: number, large: number, n: string) => string; noComplaints: string;
  };
}

const howEn = `every listing here has at least ${MIN_ORDERS} orders and ${MIN_RATE}% positive feedback. Our pick is the best rated of those with at least ${MIN_WRITTEN} written reviews and no more than ${Math.round(MAX_LOW_SHARE * 100)}% one and two star ratings, priced no higher than twice the middle price.`;
const howHe = `כל מוצר כאן עם ${MIN_ORDERS} הזמנות לפחות ו-${MIN_RATE}% משוב חיובי. הבחירה שלנו היא המדורג ביותר מביניהם, עם ${MIN_WRITTEN} ביקורות כתובות לפחות, לא יותר מ-${Math.round(MAX_LOW_SHARE * 100)}% דירוגים של כוכב או שניים, ובמחיר של עד פי שניים מהמחיר האמצעי.`;

const EN: WinterGearCopy = {
  crumb: 'Winter gear',
  guides: 'Buying guides',
  readGuide: (name) => `Read the guide to ${name.toLowerCase()}`,
  kinds: {
    'heated-vests': {
      name: 'Heated vests',
      short: 'Battery heated vests and jackets that go under a coat.',
      title: 'Heated Vests on AliExpress: What Buyers Say About Fit and Battery | Shopli',
      description: 'Heated vests and jackets with a sales record on AliExpress, priced today, with what buyers say about sizing, warmth and how long a power bank lasts.',
      h1: 'Heated vests',
      intro: 'A heated vest has thin heating panels on the back and chest, powered by a USB power bank in an inside pocket. It is the winter item Shopli visitors order most.',
      facts: [
        { text: 'Most vests run from a USB power bank, and a buyer wrote that theirs came without one. Unless the listing names a battery, budget for one.', source: 'vestReviews' },
        { text: 'One buyer got about an hour from a 10,000 mAh power bank with the back and chest panels on full. Another found the lowest of three settings warm enough and the highest hard on the battery.', source: 'vestRuntime' },
        { text: 'Buyers wear them under a coat, against a shirt or sweater. One wrote that over a thick coat it would do nothing, because the panels need to touch you.', source: 'vestRuntime' },
        { text: 'A buyer who paid about $6 for the version with a single back panel wrote that it kept them warm enough to sit outside in a Washington winter.', source: 'vestReviews' },
      ],
      checks: [
        { title: 'Size', body: 'Several buyers went one or two sizes up, and one noted that a closer fit heats better. Read the size chart in centimetres rather than the letter.' },
        { title: 'Back and chest', body: 'Many vests have separate buttons for the back and the chest. One buyer found the chest panels much weaker than the back.' },
        { title: 'Battery', body: 'Check whether a power bank is included and which one the seller recommends. A 10,000 mAh power bank is the size buyers mention.' },
      ],
      faq: [
        { question: 'How long does a heated vest stay warm?', answer: 'It depends on the power bank and the setting. One buyer got about an hour on full with a 10,000 mAh power bank, and longer on the lowest setting, which many buyers say is warm enough.' },
        { question: 'Does a heated vest need a special battery?', answer: 'It runs from a USB power bank. One buyer wrote that theirs worked well with the battery the seller recommends, so check the listing for the output it needs.' },
      ],
    },
    'heated-blankets': {
      name: 'Electric blankets and heating pads',
      short: 'Heating pads for the back and shoulders, and blankets for the bed or sofa.',
      title: 'Electric Blankets and Heating Pads on AliExpress: Voltage, Safety, Reviews | Shopli',
      description: 'Electric blankets and heating pads with a sales record on AliExpress, priced today. Which voltage to pick, what buyers say, and fire safety advice before you use one.',
      h1: 'Electric blankets and heating pads',
      intro: 'A heating pad warms one spot, such as your back or shoulders. An electric blanket warms the bed or the sofa. Both plug into the wall, so the plug and voltage matter more here than anywhere else.',
      facts: [
        { text: 'The same pad is often sold with a choice of a 110V US plug or a 220V EU plug, and you choose it when you order. Pick the one that matches your home.', source: 'padReviews' },
        { text: 'Buyers of the heating pad most clicked on Shopli praise how fast it warms up. One said it covers the whole upper back and shoulders, and another called it small but enough.', source: 'padReviews' },
        { text: 'Fire brigade advice: replace an electric blanket at least every 10 years, unplug it before you get into bed unless it has a thermostat for all-night use, and never use it with a hot water bottle.', source: 'lfb' },
        { text: 'Store it flat, rolled or loosely folded, so the wires inside are not damaged, and do not buy one second hand.', source: 'lfb' },
      ],
      checks: [
        { title: 'Voltage and plug', body: 'Choose the variant with your country’s plug and voltage. A pad made for 110V is not meant for a 230V socket.' },
        { title: 'Auto off and settings', body: 'Look for a timer or automatic switch off, and more than one heat level.' },
        { title: 'Check it each winter', body: 'Stop using it if the fabric is worn or scorched, wires show, or the control buzzes or smells.' },
      ],
      faq: [
        { question: 'Can I leave an electric blanket on all night?', answer: 'Only if it has a thermostat made for all-night use. Otherwise the fire brigade advice is to unplug it before you get into bed.' },
        { question: 'Is a heating pad the same as an electric blanket?', answer: 'They work the same way. A pad is smaller and meant for one spot, a blanket covers a bed or a person on the sofa.' },
      ],
    },
    'hand-warmers': {
      name: 'Rechargeable hand warmers',
      short: 'Pocket sized warmers you charge over USB instead of buying new heat packs.',
      title: 'Rechargeable Hand Warmers on AliExpress: How Hot and How Long | Shopli',
      description: 'Rechargeable hand warmers with a sales record on AliExpress, priced today, with the temperatures and complaints buyers report.',
      h1: 'Rechargeable hand warmers',
      intro: 'A rechargeable hand warmer is a small battery heater for a coat pocket or a glove. You charge it over USB, so there are no heat packs to throw away.',
      facts: [
        { text: 'A buyer measured 35 to 42 °C on the lowest setting and 48 to 55 °C on the highest, on a pair listed with a 2,000 mAh battery.', source: 'handReviews' },
        { text: 'Many come as a pair, one for each pocket, and on the pair we read about the two halves snap together with a magnet. Buyers like that they fit inside a glove, and the one complaint tag buyers chose for it is “too tiny”.', source: 'handReviews' },
        { text: 'One buyer received a pair where one would not turn on. Try both on the day they arrive.', source: 'handReviews' },
      ],
      checks: [
        { title: 'Battery size', body: 'Runtime follows the battery, written in mAh. Sellers often quote the runtime on the lowest setting.' },
        { title: 'One or two', body: 'A pair that splits warms both hands. A single warmer sold as a power bank can also charge a phone, if the listing shows an output port.' },
        { title: 'Too hot to hold', body: 'The top setting can pass 50 °C. Keep it in a pocket or glove rather than against bare skin for long.' },
      ],
      faq: [
        { question: 'How hot do rechargeable hand warmers get?', answer: 'A buyer measured 35 to 42 °C on the lowest setting and 48 to 55 °C on the highest. The top setting is too hot to hold against bare skin for long.' },
        { question: 'Why buy one instead of disposable heat packs?', answer: 'You pay once and charge it again, and there is nothing to throw away. That is the reason buyers give most often in their reviews.' },
      ],
    },
    balaclavas: {
      name: 'Balaclavas and neck warmers',
      short: 'Fleece and knit face covers for wind, bikes and the ski slope.',
      title: 'Winter Balaclavas and Neck Warmers on AliExpress: Buyer Reviews | Shopli',
      description: 'Winter balaclavas, ski masks and neck warmers with a sales record on AliExpress, priced today, with what buyers say about warmth and fit.',
      h1: 'Balaclavas and neck warmers',
      intro: 'A balaclava covers the head, ears and neck, and leaves the eyes and sometimes the mouth open. It is an inexpensive way to keep wind off your face on a bike, a scooter or a ski lift.',
      facts: [
        { text: 'Buyers of a fleece-lined balaclava mostly mention warmth and the soft lining. One who wore it to clear snow found it thinner than hoped, and wished the lining covered the neck as well as the head.', source: 'balaclavaReviews' },
        { text: 'That one is sold in one size, and buyers wrote that it fit. If your head is larger than most, look for a stretch knit.', source: 'balaclavaReviews' },
      ],
      checks: [
        { title: 'Lining', body: 'Fleece or plush lining is warmer. A thin single layer stops wind but not much cold.' },
        { title: 'Mouth and glasses', body: 'A mouth opening or a mesh panel lets breath out, so glasses and goggles fog less.' },
        { title: 'Under a helmet', body: 'For a helmet, pick a thin one without a bulky seam on top.' },
      ],
      faq: [
        { question: 'Balaclava or neck warmer?', answer: 'A balaclava covers the head and ears too, so it suits wind and helmets. A neck warmer goes on and off quickly and works with a hat you already own.' },
      ],
    },
  },
  regionNote: (kind, region) => {
    if (kind !== 'heated-blankets') return null;
    if (region === 'us') return { text: 'In the US, choose the variant marked US plug 110V.', source: 'padReviews' };
    if (region === 'uk') return { text: 'In the UK, choose a 220V variant, and check which plugs the listing offers before you order.', source: 'padReviews' };
    if (region === 'eu') return { text: 'In most of Europe, choose the variant marked EU plug 220V.', source: 'padReviews' };
    return null;
  },
  tagNames: null,
  ui: {
    ourPick: 'Our pick', buy: 'See it on AliExpress', others: 'Other listings with a sales record', otherGuides: 'Other winter guides', whatReviewsSay: 'What the reviews we read say', beforeOrder: 'Before you order', faqTitle: 'Common questions',
    orders: (n) => `${n} orders`, positive: (n) => `${n}% positive feedback`, stars: (avg, n) => `${avg} out of 5 from ${n} ratings`,
    priceRange: (min, max) => (min === max ? min : `${min} to ${max}`), todayRange: (r) => `The listings here cost ${r} before shipping.`, beforeShipping: 'before shipping', checkedAt: (w) => `Price checked ${w}`,
    sellerPhoto: 'Seller’s photo.', fromBuyers: 'A buyer wrote', complaintFrom: 'A less happy buyer wrote', reviewsSource: 'Review from AliExpress, some machine-translated by them.',
    affiliate: 'Affiliate link: if you buy through it, Shopli may earn a commission.',
    how: 'How we picked:', howBody: howEn,
    none: 'No listing of this kind passed our rule right now. Please try again later.',
    sources: 'Sources', sourcesRead: (w) => `Read on ${w}.`,
    buyersSay: 'What buyers say',
    voiceIntro: (n) => `Added up from the tags buyers chose on AliExpress for the ${n === 1 ? 'listing' : `${n} listings`} on this page. AliExpress pools reviews of similar items from different sellers, and we count each pool once.`,
    praised: 'What they praise', complained: 'What they complain about', times: (n) => `${n} times`,
    fit: (s, o, l, n) => `Of ${n} buyers who rated the fit, ${o}% said it fits, ${s}% said it runs small and ${l}% said it runs large.`,
    noComplaints: 'Buyers chose no complaint tags for these listings.',
  },
};

/** Buyer tags as AliExpress writes them in English, in Hebrew. Tags missing here are left off Hebrew pages. */
const TAG_HE: Record<string, string> = {
  warm: 'חם', 'very warm': 'חם מאוד', 'keeps warm': 'שומר על חום', 'works well': 'עובד טוב', 'works perfectly': 'עובד מצוין',
  'good quality': 'איכות טובה', 'excellent quality': 'איכות מצוינת', 'high quality': 'איכות גבוהה', 'excellent quality for the price': 'איכות מצוינת ביחס למחיר',
  'fits well': 'המידה מתאימה', 'fits perfectly': 'המידה מתאימה בדיוק', 'good value': 'שווה את המחיר', 'cost-effective': 'משתלם', 'value for money': 'שווה את המחיר',
  'runs small': 'המידה קטנה', 'runs large': 'המידה גדולה', 'too small': 'קטן מדי', 'too tiny': 'קטן מדי', 'too big': 'גדול מדי', thin: 'דק', 'too thin': 'דק מדי',
  'heats well': 'מחמם טוב', 'heats up quickly': 'מתחמם מהר', 'fast heating': 'מתחמם מהר', 'heats fast': 'מתחמם מהר', 'not warm': 'לא מחמם', "doesn't heat": 'לא מחמם', 'not warm enough': 'לא מחמם מספיק',
  soft: 'רך', comfortable: 'נוח', 'very comfortable': 'נוח מאוד', cozy: 'נעים', lightweight: 'קל', compact: 'קומפקטי', 'warm and compact': 'חם וקומפקטי',
  'fits perfectly in hand': 'נכנס בדיוק לכף היד', 'convenient charging': 'נטען בקלות', 'long battery life': 'הסוללה מחזיקה הרבה', 'short battery life': 'הסוללה מתרוקנת מהר',
  'poor quality': 'איכות ירודה', 'stopped working': 'הפסיק לעבוד', 'does not work': 'לא עובד', 'easy to use': 'קל לשימוש', windproof: 'חוסם רוח', breathable: 'נושם',
};

const HE: WinterGearCopy = {
  crumb: 'ציוד לחורף',
  guides: 'מדריכי קנייה',
  readGuide: (name) => `למדריך ${name}`,
  kinds: {
    'heated-vests': {
      name: 'אפודים מחוממים',
      short: 'אפודים ומעילים עם חימום על סוללה, שנלבשים מתחת למעיל.',
      title: 'אפוד מחומם מאליאקספרס: מה הקונים אומרים על מידות וסוללה | Shopli',
      description: 'אפודים ומעילים מחוממים עם היסטוריית מכירות באליאקספרס, במחיר של היום, ומה הקונים אומרים על המידות, על החום ועל כמה זמן מחזיקה סוללה ניידת.',
      h1: 'אפודים מחוממים',
      intro: 'לאפוד מחומם יש לוחות חימום דקים בגב ובחזה, שמקבלים חשמל מסוללה ניידת בכיס פנימי. זה מוצר החורף שגולשי שופלי מזמינים הכי הרבה.',
      facts: [
        { text: 'רוב האפודים עובדים עם סוללה ניידת בחיבור USB, וקונה כתב שהאפוד הגיע בלעדיה. אם בדף המוצר לא כתוב שיש סוללה, תכננו לקנות אחת.', source: 'vestReviews' },
        { text: 'קונה אחד קיבל בערך שעה מסוללה של 10,000 מיליאמפר־שעה, כשלוחות הגב והחזה פועלים בעוצמה מלאה. קונה אחר מצא שהעוצמה הנמוכה מבין שלוש מספיק חמה, ושהגבוהה מרוקנת את הסוללה מהר.', source: 'vestRuntime' },
        { text: 'קונים לובשים אותם מתחת למעיל, על חולצה או סוודר. אחד כתב שמעל מעיל עבה הוא לא יעזור, כי הלוחות צריכים לגעת בגוף.', source: 'vestRuntime' },
        { text: 'קונה ששילם בערך 6 דולר על הגרסה עם לוח חימום אחד בגב כתב שהיא חיממה מספיק כדי לשבת בחוץ בחורף של וושינגטון.', source: 'vestReviews' },
      ],
      checks: [
        { title: 'מידה', body: 'כמה קונים לקחו מידה או שתיים מעל הרגיל, ואחד ציין שגזרה צמודה יותר מחממת טוב יותר. קראו את טבלת המידות בסנטימטרים ולא לפי האות.' },
        { title: 'גב וחזה', body: 'בהרבה אפודים יש כפתור נפרד לגב ולחזה. קונה אחד מצא שלוחות החזה חלשים בהרבה מלוחות הגב.' },
        { title: 'סוללה', body: 'בדקו אם יש סוללה ניידת בחבילה ואיזו סוללה המוכר ממליץ. סוללה של 10,000 מיליאמפר־שעה היא הגודל שהקונים מזכירים.' },
      ],
      faq: [
        { question: 'כמה זמן אפוד מחומם נשאר חם?', answer: 'תלוי בסוללה ובעוצמה. קונה אחד קיבל בערך שעה בעוצמה מלאה מסוללה של 10,000 מיליאמפר־שעה, ויותר בעוצמה הנמוכה, שהרבה קונים אומרים שהיא מספיק חמה.' },
        { question: 'אפוד מחומם צריך סוללה מיוחדת?', answer: 'הוא עובד עם סוללה ניידת בחיבור USB. קונה כתב שהאפוד עבד טוב עם הסוללה שהמוכר ממליץ עליה, אז בדקו בדף המוצר איזה מתח יציאה הוא צריך.' },
      ],
    },
    'heated-blankets': {
      name: 'שמיכות חשמליות וכריות חימום',
      short: 'כריות חימום לגב ולכתפיים, ושמיכות למיטה או לספה.',
      title: 'שמיכה חשמלית וכרית חימום מאליאקספרס: מתח, בטיחות וביקורות | Shopli',
      description: 'שמיכות חשמליות וכריות חימום עם היסטוריית מכירות באליאקספרס, במחיר של היום. איזה מתח לבחור, מה הקונים אומרים, ועצות בטיחות לפני השימוש.',
      h1: 'שמיכות חשמליות וכריות חימום',
      intro: 'כרית חימום מחממת מקום אחד, כמו הגב או הכתפיים. שמיכה חשמלית מחממת את המיטה או את הספה. שתיהן מתחברות לשקע, ולכן כאן התקע והמתח חשובים יותר מבכל מוצר אחר.',
      facts: [
        { text: 'אותה כרית נמכרת לא פעם בשתי גרסאות, עם תקע אמריקאי של 110 וולט או תקע אירופי של 220 וולט, ובוחרים ביניהן בזמן ההזמנה. בחרו את זו שמתאימה לבית שלכם.', source: 'padReviews' },
        { text: 'קונים של כרית החימום שהכי הרבה גולשים לחצו עליה בשופלי משבחים את המהירות שבה היא מתחממת. אחד כתב שהיא מכסה את כל הגב העליון והכתפיים, ואחר כתב שהיא קטנה אבל מספיקה.', source: 'padReviews' },
        { text: 'עצת מכבי האש: להחליף שמיכה חשמלית לפחות כל 10 שנים, לנתק אותה לפני שנכנסים למיטה אלא אם יש לה תרמוסטט לשימוש כל הלילה, ולעולם לא להשתמש בה יחד עם בקבוק מים חמים.', source: 'lfb' },
        { text: 'אחסנו אותה שטוחה, מגולגלת או מקופלת בעדינות, כדי שהחוטים בתוכה לא ייפגעו, ואל תקנו אחת יד שנייה.', source: 'lfb' },
      ],
      checks: [
        { title: 'מתח ותקע', body: 'בחרו את הגרסה עם התקע והמתח של המדינה שלכם. כרית שנבנתה ל-110 וולט לא מיועדת לשקע של 230 וולט.' },
        { title: 'כיבוי אוטומטי ועוצמות', body: 'חפשו טיימר או כיבוי אוטומטי, ויותר מעוצמת חום אחת.' },
        { title: 'בדקו אותה כל חורף', body: 'הפסיקו להשתמש בה אם הבד שחוק או חרוך, רואים חוטים, או שהשלט מזמזם או מעלה ריח.' },
      ],
      faq: [
        { question: 'אפשר להשאיר שמיכה חשמלית דולקת כל הלילה?', answer: 'רק אם יש לה תרמוסטט שמיועד לשימוש כל הלילה. אחרת, עצת מכבי האש היא לנתק אותה לפני שנכנסים למיטה.' },
        { question: 'כרית חימום ושמיכה חשמלית הן אותו דבר?', answer: 'הן עובדות באותה דרך. כרית קטנה יותר ומיועדת למקום אחד, ושמיכה מכסה מיטה או אדם על הספה.' },
      ],
    },
    'hand-warmers': {
      name: 'מחממי ידיים נטענים',
      short: 'מחממים בגודל כיס שנטענים בחיבור USB, במקום לקנות כריות חום חדשות.',
      title: 'מחמם ידיים נטען מאליאקספרס: כמה הוא מחמם וכמה זמן | Shopli',
      description: 'מחממי ידיים נטענים עם היסטוריית מכירות באליאקספרס, במחיר של היום, עם הטמפרטורות והתלונות שהקונים מדווחים.',
      h1: 'מחממי ידיים נטענים',
      intro: 'מחמם ידיים נטען הוא תנור קטן על סוללה, לכיס המעיל או לכפפה. טוענים אותו בחיבור USB, כך שאין כריות חום לזרוק.',
      facts: [
        { text: 'קונה מדד 35 עד 42 מעלות בעוצמה הנמוכה ו-48 עד 55 מעלות בגבוהה, בזוג שבדף המוצר שלו כתובה סוללה של 2,000 מיליאמפר־שעה.', source: 'handReviews' },
        { text: 'רבים מגיעים כזוג, אחד לכל כיס, ובזוג שקראנו עליו שני החצאים מתחברים במגנט. הקונים אוהבים שהם נכנסים לכפפה, והתלונה היחידה שהקונים סימנו לו היא שהוא קטן מדי.', source: 'handReviews' },
        { text: 'קונה אחד קיבל זוג שאחד ממנו לא נדלק. נסו את שניהם ביום שהם מגיעים.', source: 'handReviews' },
      ],
      checks: [
        { title: 'גודל הסוללה', body: 'זמן הפעולה תלוי בסוללה, שכתובה במיליאמפר־שעה. מוכרים מציינים לא פעם את זמן הפעולה בעוצמה הנמוכה.' },
        { title: 'אחד או שניים', body: 'זוג שמתפצל מחמם את שתי הידיים. מחמם יחיד שנמכר גם כסוללה ניידת יכול לטעון טלפון, אם בדף המוצר רואים שקע יציאה.' },
        { title: 'חם מדי להחזקה', body: 'העוצמה הגבוהה יכולה לעבור 50 מעלות. השאירו אותו בכיס או בכפפה, ולא צמוד לעור חשוף לאורך זמן.' },
      ],
      faq: [
        { question: 'כמה מחממי ידיים נטענים מתחממים?', answer: 'קונה מדד 35 עד 42 מעלות בעוצמה הנמוכה ו-48 עד 55 מעלות בגבוהה. העוצמה הגבוהה חמה מדי כדי להחזיק צמוד לעור חשוף לאורך זמן.' },
        { question: 'למה לקנות מחמם נטען ולא כריות חום חד־פעמיות?', answer: 'משלמים פעם אחת וטוענים שוב, ואין מה לזרוק. זו הסיבה שהקונים נותנים הכי הרבה בביקורות.' },
      ],
    },
    balaclavas: {
      name: 'כובעי גרב ומחממי צוואר',
      short: 'כיסויי פנים מפליז ומסריגה לרוח, לאופניים ולמדרון.',
      title: 'כובע גרב לחורף ומחמם צוואר מאליאקספרס: ביקורות קונים | Shopli',
      description: 'כובעי גרב לחורף, מסכות סקי ומחממי צוואר עם היסטוריית מכירות באליאקספרס, במחיר של היום, ומה הקונים אומרים על החום ועל המידה.',
      h1: 'כובעי גרב ומחממי צוואר',
      intro: 'כובע גרב מכסה את הראש, האוזניים והצוואר, ומשאיר פתוחות את העיניים ולפעמים גם את הפה. זו דרך זולה להרחיק את הרוח מהפנים על אופניים, על קורקינט או ברכבל.',
      facts: [
        { text: 'קונים של כובע גרב עם בטנה רכה מזכירים בעיקר את החום ואת הבטנה. אחד שלבש אותו כדי לפנות שלג מצא שהוא דק משקיווה, ורצה שהבטנה תכסה גם את הצוואר ולא רק את הראש.', source: 'balaclavaReviews' },
        { text: 'הכובע הזה נמכר במידה אחת, והקונים כתבו שהוא התאים. אם הראש שלכם גדול מהרגיל, חפשו סריגה נמתחת.', source: 'balaclavaReviews' },
      ],
      checks: [
        { title: 'בטנה', body: 'בטנת פליז או פרווה רכה חמה יותר. שכבה דקה אחת עוצרת רוח, אבל לא הרבה קור.' },
        { title: 'פה ומשקפיים', body: 'פתח לפה או רשת מאפשרים לנשימה לצאת, כך שמשקפיים ומשקפי סקי מתערפלים פחות.' },
        { title: 'מתחת לקסדה', body: 'לקסדה, בחרו כובע דק בלי תפר עבה למעלה.' },
      ],
      faq: [
        { question: 'כובע גרב או מחמם צוואר?', answer: 'כובע גרב מכסה גם את הראש והאוזניים, ולכן מתאים לרוח ולקסדה. מחמם צוואר עולה ויורד מהר ועובד עם כובע שכבר יש לכם.' },
      ],
    },
  },
  regionNote: (kind, region) =>
    kind === 'heated-blankets' && region === 'il'
      ? { text: 'החשמל בישראל הוא 230 וולט, והשקעים מקבלים תקע עם שני פינים עגולים או שלושה. בחרו את הגרסה של 220 וולט עם תקע של שני פינים עגולים.', source: 'israelPower' }
      : null,
  vatFaq: { question: 'משלמים מע״מ על ההזמנה?', answer: `על הזמנה אישית בשווי של עד $${DUTY_FREE_THRESHOLD_USD} אין מע״מ. מעל הסכום הזה משלמים מע״מ של ${Math.round(IL_VAT_RATE * 100)}%.` },
  tagNames: TAG_HE,
  ui: {
    ourPick: 'הבחירה שלנו', buy: 'לצפייה באליאקספרס', others: 'עוד מוצרים עם היסטוריית מכירות', otherGuides: 'עוד מדריכים לחורף', whatReviewsSay: 'מה אומרות הביקורות שקראנו', beforeOrder: 'לפני שמזמינים', faqTitle: 'שאלות נפוצות',
    orders: (n) => `${n} הזמנות`, positive: (n) => `${n}% משוב חיובי`, stars: (avg, n) => `${avg} מתוך 5, לפי ${n} דירוגים`,
    priceRange: (min, max) => (min === max ? min : `מ-${min} עד ${max}`), todayRange: (r) => `המוצרים כאן עולים ${r} לפני משלוח.`, beforeShipping: 'לפני משלוח', checkedAt: (w) => `המחיר נבדק ב-${w}`,
    sellerPhoto: 'התמונה של המוכר.', fromBuyers: 'קונה כתב', complaintFrom: 'קונה פחות מרוצה כתב', reviewsSource: 'ביקורת מאליאקספרס, כולל תרגום אוטומטי שלהם.',
    affiliate: 'קישור שותפים: אם תקנו דרכו, שופלי עשויה לקבל עמלה.',
    how: 'איך בחרנו:', howBody: howHe,
    none: 'אף מוצר מהסוג הזה לא עמד בכלל שלנו כרגע. נסו שוב מאוחר יותר.',
    sources: 'מקורות', sourcesRead: (w) => `נקראו ב-${w}.`,
    buyersSay: 'מה הקונים אומרים',
    voiceIntro: (n) => `סיכום התגיות שהקונים בחרו באליאקספרס ${n === 1 ? 'למוצר בעמוד הזה' : `ל-${n} המוצרים בעמוד הזה`}. אליאקספרס מאחדת ביקורות על פריטים דומים ממוכרים שונים, ואנחנו סופרים כל קבוצה כזו פעם אחת.`,
    praised: 'מה הם משבחים', complained: 'על מה הם מתלוננים', times: (n) => `${n} פעמים`,
    fit: (s, o, l, n) => `מתוך ${n} קונים שדירגו את המידה, ${o}% אמרו שהיא מתאימה, ${s}% אמרו שהיא קטנה ו-${l}% אמרו שהיא גדולה.`,
    noComplaints: 'הקונים לא בחרו תגיות של תלונה למוצרים האלה.',
  },
};

export const winterGearCopy = (lang: string): WinterGearCopy => (lang === 'he' ? HE : EN);
