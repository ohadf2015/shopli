import { MALL_PATH } from './mall-path';

/**
 * The page that says what the 3D mall is, and the previews of it on other pages.
 * The mall's own signs and buttons are in English, so both serve the English and
 * Hebrew regions only.
 */
export const MALL_PAGE_REGIONS = ['il', 'eu', 'us', 'uk'];
export const isMallPageRegion = (region: string) => MALL_PAGE_REGIONS.includes(region);
export const mallPagePath = (region: string) => `/${region}/mall`;

/** Where a button into the mall goes: this region's shelves, at the door of one shop when it names one. */
export const mallHref = (region: string, shop?: string) => `${MALL_PATH}?region=${region}${shop ? `&shop=${shop}` : ''}`;

/** The day the pictures in public/mall were taken inside the mall. */
export const MALL_PICTURES_TAKEN = '2026-12-26';

/** Every shop the mall can open, each with a picture. lib/mall-stock.ts picks the day's. */
export const PICTURED_SHOPS = ['current', 'hearth', 'companion', 'vanity', 'lumen', 'galley', 'attic'] as const;
/** The most that open on a day. */
export const OPEN_SHOPS = 6;
export type PicturedShop = (typeof PICTURED_SHOPS)[number];
export const isPictured = (id: string): id is PicturedShop => (PICTURED_SHOPS as readonly string[]).includes(id);

/** Collections whose products one of the shops sells, so their pages can show that shop. */
const SHOP_COLLECTIONS: Partial<Record<PicturedShop, string[]>> = {
  current: ['wireless-audio', 'phone-accessories'],
  companion: ['pet'],
  vanity: ['skincare-routine', 'hair-styling', 'makeup-essentials', 'nail-care', 'korean-skincare', 'hair-accessories', 'bath-body'],
  lumen: ['lighting', 'home-office', 'desk-wellness'],
  galley: ['kitchen', 'coffee-ritual'],
};
export const shopForCollection = (slug: string): PicturedShop | null =>
  PICTURED_SHOPS.find((shop) => SHOP_COLLECTIONS[shop]?.includes(slug)) ?? null;

const en = {
  title: 'The Hanging Jungle: a 3D Shopping Mall of AliExpress Best Sellers',
  description:
    'Walk through a 3D mall in your browser. Its shops hold today’s AliExpress best sellers, with prices, buyers’ scores and price history. Free, no app.',
  crumb: '3D mall',
  h1: 'A shopping mall you can walk through',
  /** `open` is how many shops are open today, or 0 when the shelves could not be read. */
  intro: (open: number) =>
    `The hanging jungle is a 3D mall of AliExpress best sellers. ${open > 1 ? `Walk between ${['two', 'three', 'four', 'five', 'six'][open - 2] ?? open} shops` : 'Walk through its shops'}, pick a product up, see what it usually costs, and buy it on AliExpress.`,
  enter: 'Walk in',
  free: 'It is free and opens in your browser. There is nothing to install.',
  heroAlt: 'The hall of the 3D mall after dark: lit shops side by side, plants hanging over them and glowing leaves on the floor',
  shopsTitle: 'Open today',
  shopsIntro: 'Our daily count of AliExpress orders decides which shops open and what stands on their tables.',
  what: {
    current: 'Sound and power',
    hearth: 'Warm things',
    companion: 'For pets',
    vanity: 'Hair, skin and make-up',
    lumen: 'Light and desk',
    galley: 'Kitchen',
    attic: 'Toys and small surprises',
  } as Record<PicturedShop, string>,
  shopAlt: (name: string, what: string) => `Inside ${name}, a shop in the mall: ${what.toLowerCase()}`,
  closed: (name: string, what: string) => `${name} (${what.toLowerCase()}) is closed today.`,
  onTable: 'On its table today',
  aDay: (n: string) => `${n} sold a day lately`,
  visit: (name: string) => `Walk into ${name}`,
  taken: (day: string) => `The pictures were taken inside the mall on ${day}. The prices in them are from that day.`,
  howTitle: 'How shopping there works',
  steps: [
    { img: 'walk', title: 'Walk', body: 'Slide one thumb to walk and swipe with the other to look around. On a computer, use the arrow keys and the mouse. The map takes you straight to a shop.' },
    { img: 'table', title: 'Browse a table', body: 'Each shop puts its products on a table. Turn it with a finger. The tag shows the price and how many sell in a day.' },
    { img: 'open', title: 'Pick one up', body: 'You see its photos, buyers’ score, orders, shipping and seller, and whether today’s price is good next to its usual one.' },
  ],
  nightTitle: 'It gets dark in there too',
  nightBody: 'The light follows your clock. After five in the afternoon the plants start to glow. Five secrets are hidden around the hall, and nothing in the mall tells you where.',
  day: 'By day',
  dark: 'After dark',
  faqTitle: 'Questions people ask',
  faq: [
    {
      question: 'What is the hanging jungle?',
      answer:
        'It is a virtual shopping mall made by Shopli. You walk through it in 3D, in a web browser, and its shops hold products that sell well on AliExpress right now. Shopli is an independent site and is not run by AliExpress.',
    },
    {
      question: 'Are the products and prices real?',
      answer:
        'Yes. Every product is a live AliExpress listing. Its price, orders and price history come from the records Shopli makes every day. The other shoppers you see walking around are drawn by the computer.',
    },
    {
      question: 'How do I pay?',
      answer:
        'You pay on AliExpress, never in the mall. You can buy one product at once, or fill a basket and open the products one after another on AliExpress, add each to your cart there and pay once at the end.',
    },
    {
      question: 'Does it work on a phone?',
      answer: 'Yes, in a recent version of Chrome, Safari, Edge or Firefox. It needs 3D graphics, which a very old phone may not have.',
    },
    {
      question: 'Does it cost anything?',
      answer: 'No. Shopli earns a commission from AliExpress when you buy through its links, and the price you pay stays the same.',
    },
  ],
  again: 'See it for yourself',
  glance: {
    title: 'Walk through today’s best sellers',
    body: 'The shops of our 3D mall stand under a hanging jungle, and it opens in your browser.',
    cta: 'Look inside',
    shop: (name: string) => `${name}, a shop in our 3D mall`,
    shopBody: 'The shops that sell the most open each day, with that day’s best sellers on their tables.',
  },
};

const he: typeof en = {
  title: 'הג׳ונגל התלוי: קניון תלת ממד של הנמכרים באליאקספרס',
  description:
    'קניון תלת ממד שמסתובבים בו בדפדפן. בחנויות שלו עומדים המוצרים הנמכרים היום באליאקספרס, עם מחיר בשקלים, ציון קונים והיסטוריית מחירים. בחינם ובלי אפליקציה.',
  crumb: 'קניון תלת ממד',
  h1: 'קניון שאפשר להסתובב בו',
  intro: (open) =>
    `הג׳ונגל התלוי הוא קניון תלת ממד של המוצרים הנמכרים באליאקספרס. ${open > 1 ? `עוברים בין ${['שתי', 'שלוש', 'ארבע', 'חמש', 'שש'][open - 2] ?? open} חנויות` : 'עוברים בין החנויות'}, מרימים מוצר, רואים כמה הוא עולה בדרך כלל וקונים אותו באליאקספרס.`,
  enter: 'כניסה לקניון',
  free: 'הכניסה חינם, ישר מהדפדפן ובלי להתקין כלום. השלטים בתוך הקניון באנגלית.',
  heroAlt: 'אולם הקניון אחרי רדת החושך: חנויות מוארות זו לצד זו, צמחים תלויים מעליהן ועלים זוהרים על הרצפה',
  shopsTitle: 'פתוח היום',
  shopsIntro: 'ספירת ההזמנות היומית שלנו באליאקספרס קובעת אילו חנויות נפתחות ומה עומד על השולחנות שלהן.',
  what: {
    current: 'סאונד וחשמל',
    hearth: 'דברים שמחממים',
    companion: 'לחיות מחמד',
    vanity: 'שיער, עור ואיפור',
    lumen: 'תאורה ושולחן עבודה',
    galley: 'מטבח',
    attic: 'צעצועים והפתעות קטנות',
  },
  shopAlt: (name, what) => `בתוך ${name}, חנות בקניון: ${what}`,
  closed: (name, what) => `${name} (${what}) סגורה היום.`,
  onTable: 'על השולחן היום',
  aDay: (n) => `${n} נמכרים ביום בזמן האחרון`,
  visit: (name) => `כניסה ל־${name}`,
  taken: (day) => `התמונות צולמו בתוך הקניון ב־${day}, והמחירים שבהן נכונים לאותו יום.`,
  howTitle: 'איך קונים שם',
  steps: [
    { img: 'walk', title: 'הולכים', body: 'אגודל אחד מחליק כדי ללכת והשני כדי להסתכל מסביב. במחשב משתמשים בחצים ובעכבר. המפה לוקחת אתכם ישר לחנות.' },
    { img: 'table', title: 'עוברים על השולחן', body: 'בכל חנות המוצרים עומדים על שולחן שמסובבים באצבע. על התווית כתוב המחיר וכמה נמכרים ביום.' },
    { img: 'open', title: 'מרימים מוצר', body: 'רואים את התמונות, ציון הקונים, ההזמנות, המשלוח והמוכר, ואם המחיר של היום טוב לעומת המחיר הרגיל.' },
  ],
  nightTitle: 'גם שם מחשיך',
  nightBody: 'האור בקניון הולך לפי השעון שלכם. אחרי חמש אחר הצהריים הצמחים מתחילים לזהור. באולם מוסתרים חמישה סודות, ושום דבר בקניון לא מגלה איפה.',
  day: 'ביום',
  dark: 'אחרי רדת החושך',
  faqTitle: 'מה שואלים אותנו',
  faq: [
    {
      question: 'מה זה הג׳ונגל התלוי?',
      answer:
        'קניון וירטואלי ששופלי בנתה. מסתובבים בו בתלת ממד בתוך הדפדפן, ובחנויות עומדים מוצרים שנמכרים עכשיו היטב באליאקספרס. שופלי היא אתר עצמאי ולא מופעלת על ידי אליאקספרס.',
    },
    {
      question: 'המוצרים והמחירים אמיתיים?',
      answer:
        'כן. כל מוצר נמכר עכשיו באליאקספרס, והמחיר, ההזמנות והיסטוריית המחירים מגיעים מהתיעוד היומי של שופלי. הקונים האחרים שמסתובבים בקניון הם דמויות שהמחשב מצייר.',
    },
    {
      question: 'איך משלמים?',
      answer:
        'משלמים באליאקספרס ולא בקניון. אפשר לקנות מוצר אחד מיד, או למלא סל ולפתוח את המוצרים באליאקספרס אחד אחרי השני, להוסיף כל אחד לעגלה שם ולשלם פעם אחת בסוף.',
    },
    {
      question: 'זה עובד בטלפון?',
      answer: 'כן, בגרסה עדכנית של כרום, ספארי, אדג׳ או פיירפוקס. צריך גרפיקה תלת ממדית, שייתכן שאין בטלפון ישן מאוד.',
    },
    {
      question: 'זה עולה כסף?',
      answer: 'לא. שופלי מקבלת עמלה מאליאקספרס כשקונים דרך הקישורים שלה, והמחיר שאתם משלמים לא משתנה.',
    },
  ],
  again: 'בואו לראות בעצמכם',
  glance: {
    title: 'סיבוב בין הנמכרים של היום',
    body: 'החנויות בקניון התלת ממד שלנו עומדות מתחת לג׳ונגל תלוי, והוא נפתח בדפדפן.',
    cta: 'הצצה פנימה',
    shop: (name) => `${name}, חנות בקניון התלת ממד שלנו`,
    shopBody: 'בכל יום נפתחות החנויות שמוכרות הכי הרבה, והנמכרים של אותו יום עומדים על השולחנות.',
  },
};

export const mallPageCopy = (lang: string) => (lang === 'he' ? he : en);

/** "Hearth" for hearth: the signs over the doors are the same in every language. */
export const shopSign = (id: PicturedShop) => id[0].toUpperCase() + id.slice(1);
