import type { BlogPost } from '../blog';
import { DROP_PCT } from '../price-drop-rule';

export const post: BlogPost = {
  slug: 'aliexpress-price-drop-alert-no-account',
  regions: ['il', 'us', 'uk', 'eu'],
  category: 'tips',
  publishDate: '2026-12-31',
  title: {
    en: 'How to Get an AliExpress Price Drop Alert Without an Account',
    he: 'התראה על ירידת מחיר באליאקספרס, בלי לפתוח חשבון',
  },
  metaDesc: {
    en: 'Paste an AliExpress link, pick the price you want to pay and leave an email. We check the price every day and write when it gets there. No account or app.',
    he: 'מדביקים קישור מאליאקספרס, בוחרים כמה רוצים לשלם ומשאירים מייל. אנחנו בודקים את המחיר כל יום וכותבים כשהוא מגיע לשם. בלי חשבון ובלי אפליקציה.',
  },
  intro: {
    en: "You can get an AliExpress price drop alert without making an account. Paste the product's link into the Shopli search box, type the price you want to pay on the page that opens, and leave an email address. We check the price every day and email you when it gets there. It's free, there's no password and nothing to install.",
    he: 'אפשר לקבל התראה כשמחיר יורד באליאקספרס בלי לפתוח חשבון. מדביקים את הקישור של המוצר בתיבת החיפוש של שופלי, רושמים בעמוד שנפתח כמה רוצים לשלם ומשאירים כתובת מייל. אנחנו בודקים את המחיר כל יום וכותבים לכם כשהוא מגיע לשם. זה בחינם, אין סיסמה ואין מה להתקין.',
  },
  sections: [
    {
      heading: { en: 'Set the alert in three steps', he: 'שלושה שלבים וזהו' },
      body: {
        en: `First, copy the product's link from AliExpress, either from the address bar or with Share in the app, and paste it into the search box at the top of the page. That opens the product's own page on Shopli.

Second, find the box that asks "Not buying today?" and type your price, or tap one of the shortcuts next to it.

Third, enter your email and press "Email me". The first time you do this we send one message to check that the address is yours. Confirm it, because the alert doesn't go out to an address that hasn't been confirmed. Look in spam if it isn't there after a few minutes.`,
        he: `קודם מעתיקים את הקישור של המוצר מאליאקספרס, משורת הכתובת או דרך כפתור השיתוף באפליקציה, ומדביקים אותו בתיבת החיפוש שבראש העמוד. נפתח העמוד של המוצר בשופלי.

אחר כך מחפשים את התיבה עם הכותרת "לא קונים היום?" ורושמים את המחיר שלכם, או לוחצים על אחד מהקיצורים שלידה.

בסוף רושמים מייל ולוחצים "שלחו לי". בפעם הראשונה נשלח לכם הודעה אחת כדי לוודא שהכתובת שלכם. חשוב לאשר אותה, כי לכתובת שלא אושרה לא נשלחות התראות. אם היא לא הגיעה תוך כמה דקות, תבדקו בספאם.`,
      },
    },
    {
      heading: { en: 'Pick a price that can happen', he: 'לבחור מחיר שיכול לקרות' },
      body: {
        en: `Your price has to be at least 1% under today's. Go much lower than the item ever costs and the alert will never fire, so look at the usual price first. Once we've recorded a product for long enough, its page says what it usually costs and whether today is lower or higher than that. A little under the usual price is a sensible target.

If you'd rather not name a price, save the item to your wishlist with your email. We then write when it falls more than ${DROP_PCT}% below what it cost when you saved it.

Some products have no price record yet, because we start recording one when somebody asks for it. The alert works from the first day all the same.`,
        he: `המחיר שלכם צריך להיות נמוך לפחות באחוז אחד מהמחיר של היום. אם תבחרו מחיר שהמוצר אף פעם לא מגיע אליו, ההתראה לא תישלח, אז כדאי לראות קודם כמה הוא עולה בדרך כלל. אחרי שרשמנו מוצר מספיק זמן, בעמוד שלו כתוב מה המחיר הרגיל ואם היום הוא נמוך או גבוה ממנו. קצת מתחת למחיר הרגיל זאת מטרה הגיונית.

אם אתם לא רוצים לבחור מחיר, שמרו את המוצר ברשימת המשאלות עם המייל שלכם. נכתוב לכם כשהוא יירד ביותר מ-${DROP_PCT}% מהמחיר שהיה כששמרתם.

יש מוצרים שעוד אין לנו עליהם היסטוריה, כי אנחנו מתחילים לרשום מוצר כשמישהו מבקש אותו. ההתראה עובדת גם אז, מהיום הראשון.`,
      },
    },
    {
      heading: { en: 'How to tell if a 70% discount is real', he: 'איך יודעים אם הנחה של 70% אמיתית' },
      body: {
        en: `The percentage on a listing compares today's price with a crossed-out one, and the crossed-out one can be anything. Consumer authorities have rules about this, and they make a good test even when a seller ignores them.

In the US, the Federal Trade Commission's guide says a former price should be one the item was really offered at, regularly and for a reasonable length of time. A price that was inflated first so that a big reduction could follow is called fictitious. [1]

In Britain, the advertising regulator says the higher price should generally have been charged for longer than the sale price, and that it should be the most recent one. [2] It also warns that a recommended price misleads when it's well above what the product generally sells for. [3]

In the EU, a discount should be measured from the lowest price of the 30 days before it, as the Dutch consumer authority explains to sellers. [4]

All of them ask the same thing: what did this cost last month? If today's price is about the same, you're looking at the normal price with a sticker on it.`,
        he: `האחוז במודעה משווה את המחיר של היום למחיר מחוק, והמחיר המחוק יכול להיות כל מספר. לרשויות הצרכנות בעולם יש כללים בנושא, והם מבחן טוב גם כשהמוכר מתעלם מהם.

בארצות הברית, המדריך של נציבות הסחר הפדרלית אומר שמחיר קודם צריך להיות מחיר שהמוצר באמת הוצע בו, באופן קבוע ולאורך זמן סביר. מחיר שניפחו קודם רק כדי להציג אחריו הנחה גדולה נחשב פיקטיבי. [1]

בבריטניה, הרגולטור של הפרסום אומר שהמחיר הגבוה צריך בדרך כלל להיות בתוקף יותר זמן ממחיר המבצע, ושצריך להשוות למחיר האחרון שהיה. [2] הוא גם מזהיר שמחיר מומלץ מטעה כשהוא גבוה בהרבה ממה שהמוצר נמכר בו בפועל. [3]

באיחוד האירופי מודדים הנחה מול המחיר הכי נמוך ב-30 הימים שלפניה, כמו שרשות הצרכנות ההולנדית מסבירה למוכרים. [4]

כולם שואלים את אותה שאלה: כמה זה עלה לפני חודש? אם המחיר של היום בערך זהה, זה המחיר הרגיל עם מדבקה.`,
      },
    },
    {
      heading: { en: 'What the alert does not do', he: 'מה ההתראה לא עושה' },
      body: {
        en: `It checks once a day, so a flash sale that lasts a few hours can come and go between two checks. It follows the listed price in your region's currency and can't see coupons that only show up at checkout. A drop in the exchange rate can move the price too, even when the seller changed nothing.

It's also tied to one listing. If another seller has the same thing for less, the alert won't tell you. And the price in the headline often belongs to the cheapest option, so open the listing and choose your colour or size before you decide that the price is good.`,
        he: `היא בודקת פעם ביום, אז מבצע בזק של כמה שעות יכול להתחיל ולהיגמר בין שתי בדיקות. היא עוקבת אחרי המחיר שבמודעה, במטבע של האזור שלכם, ולא רואה קופונים שמופיעים רק בקופה. גם שינוי בשער הדולר יכול להזיז את המחיר, אפילו כשהמוכר לא שינה כלום.

היא גם קשורה למודעה אחת. אם מוכר אחר מציע את אותו מוצר בפחות, ההתראה לא תגיד לכם. והמחיר שבכותרת הוא הרבה פעמים של האפשרות הכי זולה, אז לפני שמחליטים שהמחיר טוב, פותחים את המודעה ובוחרים את הצבע או המידה שרוצים.`,
      },
    },
  ],
  faq: [
    {
      q: { en: 'Is there an AliExpress price drop alert that needs no account?', he: 'יש התראת מחיר לאליאקספרס בלי הרשמה?' },
      a: {
        en: 'Yes. On a Shopli product page you type the price you want and an email address, and that is all we ask for. There is no account and no password, and you can unsubscribe in one click.',
        he: 'כן. בעמוד מוצר בשופלי רושמים את המחיר שרוצים וכתובת מייל, וזה כל מה שאנחנו מבקשים. אין חשבון ואין סיסמה, ואפשר להסיר את עצמכם בלחיצה אחת.',
      },
    },
    {
      q: { en: 'Do I need a browser extension?', he: 'צריך תוסף לדפדפן?' },
      a: {
        en: 'No. You paste the link into a web page, so it works the same way on a phone.',
        he: 'לא. מדביקים את הקישור בעמוד רגיל, אז זה עובד אותו דבר גם בטלפון.',
      },
    },
    {
      q: { en: 'How often is the price checked?', he: 'כל כמה זמן בודקים את המחיר?' },
      a: {
        en: 'Once a day. You get an email when the price reaches the one you picked.',
        he: 'פעם ביום. כשהמחיר מגיע למה שבחרתם, נשלח אליכם מייל.',
      },
    },
    {
      q: { en: 'How do I know if an AliExpress 70% off discount is real?', he: 'איך יודעים אם 70% הנחה באליאקספרס זה אמיתי?' },
      a: {
        en: "Ignore the percentage and compare today's price with what the same item cost over the last few weeks. A real discount is lower than the usual price, not lower than a crossed-out one.",
        he: 'מתעלמים מהאחוז ומשווים את המחיר של היום למה שאותו מוצר עלה בשבועות האחרונים. הנחה אמיתית נמוכה מהמחיר הרגיל, לא מהמחיר המחוק.',
      },
    },
  ],
  sources: [
    { title: '16 CFR 233.1: Former price comparisons', publisher: 'Legal Information Institute, Cornell Law School', url: 'https://www.law.cornell.edu/cfr/text/16/233.1' },
    { title: 'At the right price: making price comparisons with previous prices', publisher: 'Advertising Standards Authority', url: 'https://www.asa.org.uk/news/at-the-right-price-making-price-comparisons-with-previous-prices.html' },
    { title: 'Recommended retail prices (RRPs)', publisher: 'Advertising Standards Authority', url: 'https://www.asa.org.uk/advice-online/recommended-retail-prices-rrp.html' },
    { title: 'Guidelines regarding price indications and comparisons', publisher: 'Authority for Consumers and Markets (Netherlands)', url: 'https://www.acm.nl/system/files/documents/guidelines-regarding-price-indications-and-comparisons.pdf' },
  ],
  keywords: [
    'aliexpress price drop alert',
    'aliexpress price alert no account',
    'aliexpress price tracker without account',
    'aliexpress price alert email',
    'is aliexpress 70 off real',
    'התראת מחיר אליאקספרס',
    'מעקב מחירים אליאקספרס',
  ],
  relatedProducts: [],
  relatedPosts: ['aliexpress-black-friday-real-deals-2026', 'best-power-bank-guide-2026'],
};
