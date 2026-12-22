import type { BlogPost } from '../blog';
import {
  BOI_CUSTOMS_FX_UPLIFT,
  DUTY_FREE_THRESHOLD_USD as FREE,
  DUTY_WAIVER_CEILING_USD as CEILING,
  IL_IMPORT_RULES_CHECKED,
  IL_VAT_RATE,
  KOL_ZCHUT_IMPORT_URL,
  TAX_AUTHORITY_CALC_URL,
} from '../landed-cost';

const VAT_PCT = Math.round(IL_VAT_RATE * 100);
const FX_PCT = (BOI_CUSTOMS_FX_UPLIFT * 100).toFixed(1);
const monthYear = (locale: string) =>
  new Date(IL_IMPORT_RULES_CHECKED).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const CHECKED_EN = monthYear('en-US');
const CHECKED_HE = monthYear('he-IL');
const SHIPPING = 10;
const UNDER = FREE - 3;
const OVER = FREE + 3;
const TAXED = OVER + SHIPPING;
const VAT_DUE = (IL_VAT_RATE * TAXED).toFixed(2);

export const post: BlogPost = {
  slug: 'aliexpress-israel-customs-vat',
  regions: ['il'],
  title: {
    he: 'מכס ומע״מ על אליאקספרס וטמו: כמה באמת תשלמו (2026)',
    en: 'AliExpress and Temu Import Tax in Israel: What You Actually Pay (2026)',
  },
  metaDesc: {
    he: `האם יש מס על הזמנות מטמו ומאליאקספרס לישראל? עד ${FREE}$ פטור, מעל זה מע״מ ${VAT_PCT}%. מה נכנס לחישוב, מתי יש גם מכס ואיך מקבלים החזר. עם דוגמאות.`,
    en: `Is there tax on Temu and AliExpress orders to Israel? Up to $${FREE} is exempt; above it, ${VAT_PCT}% VAT. What counts, when customs duty joins in and how refunds work.`,
  },
  intro: {
    he: `כן, יש מס על הזמנות מטמו ומאליאקספרס, אבל רק כשהסחורה בחבילה שווה יותר מ-${FREE} דולר. עד הסכום הזה לא משלמים מע״מ ולא מכס, ומעליו משלמים מע״מ של ${VAT_PCT}% על כל הסכום, לא רק על ההפרש. הכללים זהים לכל חבילה שמגיעה מחו״ל, בלי קשר לחנות. מה שמבלבל הוא שיש כאן שני סכומים שונים: לפי אחד בודקים אם עברתם את הרף, ועל השני מחשבים את המע״מ.`,
    en: `Yes, Temu and AliExpress orders can be taxed, but only when the goods in a parcel are worth more than $${FREE}. Up to that figure there is no VAT and no customs duty; above it you pay ${VAT_PCT}% VAT on the whole amount, not just the part over the line. The rules are the same for any parcel from abroad, whichever store it came from. The confusing part is that two different sums are involved: one decides whether you crossed the threshold, and the other is the one the VAT is charged on.`,
  },
  sections: [
    {
      heading: { he: 'איפה הכללים עומדים היום', en: 'Where the rules stand now' },
      body: {
        he: `הפטור הוא עד ${FREE}$ [1]. בתוך שנה הוא הועלה פעמיים, ולכן מסתובבים ברשת גם מספרים אחרים. צו אחד של שר האוצר העלה אותו ל-150$ החל מ-24 בדצמבר 2025 [2], אבל הצו הבא, מ-24 בפברואר 2026, כבר יוצא שוב מ-${FREE}$ ומעלה אותו ל-130$ [3]. הפטור של 130$ היה בתוקף מ-25 בפברואר עד 1 ביוני 2026, ומאז חזרנו ל-${FREE}$ [1]. חבילה של 100$ שהייתה פטורה באביב חייבת היום במע״מ.

אם קראתם מדריך שמדבר על 130$ או 150$, הוא ישן. לפני הזמנה גדולה כדאי לבדוק שוב את המספר, כי הוא כבר השתנה יותר מפעם אחת.`,
        en: `The exemption covers goods up to $${FREE} [1]. Within a year it was raised twice, which is why other figures are still going around. One order by the finance minister raised it to $150 from 24 December 2025 [2], but the next order, dated 24 February 2026, starts from $${FREE} again and raises it to $130 [3]. The $130 exemption applied from 25 February to 1 June 2026, and since then the figure has been $${FREE} again [1]. A $100 parcel that was exempt in spring 2026 now carries VAT.

A guide that still quotes $130 or $150 is out of date. Check the figure again before a large order, since it has already changed more than once.`,
      },
    },
    {
      heading: { he: 'המדרגות לפי שווי הסחורה', en: 'The brackets, by value of goods' },
      body: {
        he: `עד ${FREE}$: פטור מלא, בלי מע״מ, בלי מכס ובלי מס קנייה [1].

מעל ${FREE}$ ועד ${CEILING}$: אין מכס, אבל יש מע״מ של ${VAT_PCT}%. על חלק מהמוצרים יש גם מס קנייה, למשל טלוויזיות וחלקי חילוף לרכב [1].

מעל ${CEILING}$: מע״מ על הכול, ועל חלק מהמוצרים גם מכס ומס קנייה לפי סוג המוצר. מעל 1,000$ המיסוי הוא כמו של יבואן מסחרי [1].

טבק ואלכוהול לא נכנסים לפטור בשום סכום [1]. במחשבון של רשות המסים בוחרים קטגוריה של מוצר, מזינים מחיר ומקבלים את המס [4]. כדאי לעבור בו לפני כל הזמנה מעל ${CEILING}$, כי שם סוג המוצר קובע.`,
        en: `These are the brackets as of ${CHECKED_EN}.

Up to $${FREE}: fully exempt, with no VAT, customs duty or purchase tax [1].

Above $${FREE} and up to $${CEILING}: no customs duty, but ${VAT_PCT}% VAT. Some goods also carry purchase tax, for example televisions and car spare parts [1].

Above $${CEILING}: VAT on everything, plus customs duty and purchase tax on some goods, depending on what they are. Above $1,000 you are taxed like a commercial importer [1].

Tobacco and alcohol are never exempt, whatever they cost [1]. In the Tax Authority's calculator you pick a product category, enter the price and get the tax [4]. Use it before any order over $${CEILING}, where the type of product decides the bill.`,
      },
    },
    {
      heading: { he: 'הפרט שמפתיע: שני סכומים שונים', en: 'The detail that catches people out' },
      body: {
        he: `כדי לבדוק אם עברתם את ה-${FREE}$ סופרים רק את הסחורה, בלי משלוח ובלי ביטוח, בתנאי שהם רשומים בנפרד. אם אי אפשר להפריד ביניהם, בודקים את הסכום הכולל [1]. ברגע שעברתם, המע״מ מחושב על הסחורה יחד עם המשלוח והביטוח [1].

דוגמה: הזמנה של ${UNDER}$ עם משלוח של ${SHIPPING}$ פטורה. הזמנה של ${OVER}$ עם אותו משלוח חייבת ב-${VAT_PCT}% על ${TAXED}$, כלומר ${VAT_DUE}$. הפרש של ${OVER - UNDER}$ במחיר הביא חשבון מס של כמעט ${Math.ceil(Number(VAT_DUE))}$. אם אתם קצת מעל הרף, שווה לבדוק אם אפשר לוותר על פריט אחד.

את המחיר ממירים לשקלים לפי השער היציג של בנק ישראל בתוספת ${FX_PCT}% [1], לכן הסכום בשקלים יוצא קצת גבוה ממה שחישבתם.`,
        en: `The $${FREE} test counts only the goods, without shipping or insurance, as long as those are listed separately. If they can't be told apart, the total is tested instead [1]. Once you are over the line, VAT is charged on the goods together with shipping and insurance [1].

A 2026 example: a $${UNDER} order with $${SHIPPING} shipping is exempt. A $${OVER} order with the same shipping is taxed ${VAT_PCT}% on $${TAXED}, which is $${VAT_DUE}. A $${OVER - UNDER} difference in price brought a tax bill of almost $${Math.ceil(Number(VAT_DUE))}. If you are just over the threshold, see whether one item can go.

Prices are converted to shekels at the Bank of Israel representative rate plus ${FX_PCT}% [1], so the shekel figure comes out slightly above your own sum.`,
      },
    },
    {
      heading: { he: 'כמה הזמנות קרובות, גם מטמו', en: 'Several orders close together, Temu included' },
      body: {
        he: `המס נקבע לפי שווי החבילה ולא לפי החנות, ולכן אותן מדרגות חלות גם על טמו. הזמנה קטנה של כמה פריטים זולים נשארת בדרך כלל מתחת ל-${FREE}$.

פיצול ההזמנה לא תמיד עוזר. שתי חבילות או יותר שנשלחו מאותו ספק לאותו לקוח בהפרש של עד 72 שעות נחשבות למשלוח אחד שפוצל, והמס מחושב על השווי של כולן יחד [1]. זה חשוב בעיקר באתר שבו ספק אחד שולח את כל מה שקניתם. באליאקספרס הסל מגיע לא פעם מכמה מוכרים, אז תסתכלו מי המוכר של כל פריט.`,
        en: `Tax follows the value of the parcel and not the store, so the same brackets apply to Temu. A small order of a few cheap items usually stays below $${FREE}, the threshold in force since June 2026.

Splitting an order does not always help. Two or more parcels sent by the same supplier to the same customer within 72 hours count as one split shipment, and tax is worked out on their combined value [1]. That matters most on a site where a single supplier ships everything you bought. An AliExpress basket often comes from several sellers, so look at who sells each item.`,
      },
    },
    {
      heading: { he: 'איך משלמים', en: 'How you pay' },
      body: {
        he: `בדואר רגיל משלמים בסניף, במזומן בלבד, או מראש בכרטיס אשראי דרך יישום התשלום המקוון, ובשביל זה צריך את מספר האסמכתה [1]. בדואר מהיר (EMS) ובחברות בלדרות החברה משלמת את המס וגובה אותו מכם במסירה, ורוב החברות שולחות קודם הודעה ומאפשרות לשלם מראש [1].

דואר ישראל וחברות הבלדרות גובים בדרך כלל גם עמלה על הטיפול, בנוסף למס [1].`,
        en: `For regular post you pay at the branch, in cash only, or in advance by credit card through the online payment service, for which you need the parcel's reference number [1]. With express mail (EMS) and couriers, the company pays the tax and collects it from you on delivery, and most of them message you first and let you pay ahead [1].

Israel Post and the couriers generally charge a handling fee on top of the tax [1].`,
      },
    },
    {
      heading: { he: 'טעויות שעולות כסף', en: 'Mistakes that cost money' },
      body: {
        he: `לבקש מהמוכר לרשום ערך נמוך יותר זו הצהרה כוזבת. המכס יכול להחרים את החבילה או לדרוש קנס כדי לשחרר אותה, וזה נכון גם אם לא ידעתם שההצהרה שגויה [1]. כשהמחיר בחשבונית לא נראה סביר, נוהל המכס מאפשר להשוות אותו למחיר בארץ ולקבוע שווי אחר [5].

גם "מתנה" לא פוטרת ממס: מתנות ופריטים משומשים חייבים לפי שווי המשלוח, כמו כל חבילה [1].

ויש מוצרים שצריכים אישור בלי קשר למחיר. משרד התקשורת אחראי בין השאר על ציוד תקשורת, מוניטורים לתינוקות, שלטים ויבוא של ארבעה טלפונים חכמים ומעלה. תוספי תזונה ומזון הם בטיפול משרד הבריאות [1].`,
        en: `Asking a seller to write a lower value is a false declaration. Customs can seize the parcel or demand a fine before releasing it, and parcels are seized even when the buyer did not know the declaration was wrong [1]. When an invoice price looks unreasonable, the customs manual lets the officer compare it with prices in Israel and set a different value [5].

Calling it a gift does not help either: gifts and used items are taxed by the value of the shipment like any other parcel [1].

Some goods need approval whatever they cost. The Ministry of Communications handles communications equipment, baby monitors, remote controls and imports of four or more smartphones, among others. Food and dietary supplements belong to the Ministry of Health [1].`,
      },
    },
  ],
  faq: [
    {
      q: { he: 'האם יש מס על הזמנות מטמו לישראל?', en: 'Is there a tax on Temu orders into Israel?' },
      a: {
        he: `כן, אם הסחורה בחבילה שווה יותר מ-${FREE} דולר. אז משלמים מע״מ של ${VAT_PCT}% על הסכום המלא, כולל משלוח וביטוח. עד ${FREE} דולר החבילה פטורה. אין הבדל בין טמו, אליאקספרס או חנות אחרת.`,
        en: `Yes, if the goods in the parcel are worth more than $${FREE} (the 2026 threshold). You then pay ${VAT_PCT}% VAT on the full amount, shipping and insurance included. Below it the parcel is exempt. Temu, AliExpress and other stores are treated alike.`,
      },
    },
    {
      q: { he: `האם המשלוח נספר לתוך ה-${FREE} דולר?`, en: `Does shipping count toward the $${FREE}?` },
      a: {
        he: 'לא, כל עוד הוא רשום בנפרד ממחיר המוצרים. אבל אם עברתם את הרף, המע״מ מחושב על הסחורה יחד עם המשלוח והביטוח.',
        en: 'No, as long as it is listed separately from the goods. Once you are over the threshold, though, VAT is calculated on the goods together with shipping and insurance.',
      },
    },
    {
      q: { he: 'שתי הזמנות נפרדות באותו יום נחשבות לאחת?', en: 'Do two separate orders on the same day count as one?' },
      a: {
        he: 'אם שתיהן נשלחו מאותו ספק אליכם בהפרש של עד 72 שעות, כן, והמס מחושב לפי השווי הכולל. הזמנות מספקים שונים נבדקות כל אחת לחוד.',
        en: 'If the same supplier sent both to you within 72 hours, yes, and tax is calculated on the combined value. Orders from different suppliers are assessed separately.',
      },
    },
    {
      q: { he: 'מה קורה אם המוצר הגיע פגום אחרי ששילמתי מע״מ?', en: 'What if the item arrives damaged after I have paid VAT?' },
      a: {
        he: 'את הכסף על המוצר מבקשים מהמוכר, ואת המס מרשות המסים בבקשה מקוונת. אם החבילה הגיעה בשילוח בינלאומי, מגישים אותה בבית המכס בנתב״ג. אפשר לקבל החזר מס רק אם המוצר פגום או לא תואם להזמנה, לא השתמשתם בו מעבר למה שהיה צריך כדי לגלות את זה, והחזרתם אותו לספק תוך 6 חודשים מהיבוא. תשמרו את קבלת המס, את ההתכתבות ואת אישור הזיכוי. להחזרה ששווה יותר מ-250 דולר צריך גם טופס יצוא.',
        en: 'Ask the seller for the price of the item and the Tax Authority, through an online request, for the tax (for courier parcels, the request goes to the customs house at Ben Gurion Airport). You can get the tax back only if the item was faulty or not what you ordered, you used it no more than was needed to find that out, and you returned it to the supplier within 6 months of import. Keep the tax receipt, the messages and the proof of credit. Returns worth over 250 dollars also need an export form.',
      },
    },
    {
      q: { he: 'הפטור עוד ישתנה?', en: 'Will the threshold change again?' },
      a: {
        he: `ייתכן. בתוך שנה הוא כבר עמד על 150$, על 130$ ושוב על ${FREE}$. המספרים כאן נכונים לפי הבדיקה האחרונה, ${CHECKED_HE}, ולפני הזמנה גדולה כדאי לבדוק בכל זכות או במחשבון של רשות המסים.`,
        en: `Possibly. Within a year it has stood at $150, at $130 and again at $${FREE}. The figures here are correct as of ${CHECKED_EN}, so check Kol Zchut or the Tax Authority calculator before a large order.`,
      },
    },
  ],
  sources: [
    { title: 'זכותון בנושא יבוא אישי (חבילות מחו״ל)', publisher: 'כל זכות (Kol Zchut)', url: KOL_ZCHUT_IMPORT_URL },
    { title: 'קובץ התקנות, שיעורי מק״ח 2178', publisher: 'רשומות (Israel official gazette)', url: 'https://www.gov.il/BlobFolder/legalinfo/custom-makach-2178/he/customs_mekach_mekach-2178.pdf' },
    { title: 'קובץ התקנות, שיעורי מק״ח 2186', publisher: 'רשומות (Israel official gazette)', url: 'https://www.gov.il/BlobFolder/legalinfo/custom-makach-2186/he/customs_mekach_mekach-2186.pdf' },
    { title: 'מחשבון מסי יבוא למוצרים ביבוא אישי', publisher: 'רשות המסים (Israel Tax Authority)', url: TAX_AUTHORITY_CALC_URL },
    { title: 'אוגדן מכס (סחר-חוץ), פרק 2: הערכה', publisher: 'רשות המסים (Israel Tax Authority)', url: 'https://www.gov.il/BlobFolder/policy/noaalmeches2/he/Noal_2_Aarcha_ACC.pdf' },
  ],
  keywords: ['מכס אליאקספרס', 'מע״מ אליאקספרס', 'יבוא אישי פטור 75 דולר', 'כמה מכס משלמים על חבילה', 'מכס טמו', 'מס על הזמנות מטמו', 'temu israel customs tax', 'aliexpress israel customs', 'israel import vat threshold'],
  relatedProducts: [
    { name: 'Earbuds', label: { en: 'Wireless earbuds', he: 'אוזניות אלחוטיות' }, keyword: 'QCY T13 ANC', maxPriceUsd: 60, titleIncludes: ['QCY T13'], titleExcludes: ['case for', 'cover', 'ear tips'] },
    { name: 'USB-C cable', label: { en: 'USB-C charging cable', he: 'כבל טעינה USB-C' }, keyword: 'usb c to usb c cable 100w', maxPriceUsd: 20, titleIncludes: ['cable', 'כבל'], titleExcludes: ['adapter', 'organizer', 'hub', 'מתאם', 'מארגן', 'מגן'] },
    { name: 'Smart plug', label: { en: 'Smart plug', he: 'שקע חכם' }, keyword: 'tuya wifi smart plug', maxPriceUsd: 30, plug: true, titleIncludes: ['smart plug', 'smart socket', 'שקע חכם', 'תקע חכם'], titleExcludes: ['power strip', 'camera', 'מצלמה', 'מפצל'] },
  ],
  relatedPosts: ['best-power-bank-guide-2026', 'best-dash-cam-70mai-guide'],
  publishDate: '2026-08-08',
  updatedDate: '2026-12-15',
  category: 'tips',
};
