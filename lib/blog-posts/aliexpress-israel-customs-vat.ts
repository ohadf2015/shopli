import type { BlogPost } from '../blog';

export const post: BlogPost = {
    slug: 'aliexpress-israel-customs-vat',
    regions: ['il'],
    title: {
      he: 'מכס ומע"מ על אליאקספרס וטמו: כמה באמת תשלמו (עדכון נובמבר 2026)',
      en: 'AliExpress and Temu Import Tax in Israel: What You Actually Pay (November 2026)',
    },
    metaDesc: {
      he: 'האם יש מס על הזמנות מטמו ואליאקספרס לישראל? עד 75$ פטור, מעל זה מע"מ 18%. מה פטור, איך מחשבים, ולמה החישוב שונה מזה שבעגלה. כולל דוגמאות.',
      en: 'Is there tax on Temu and AliExpress orders to Israel? Up to $75 is exempt; above it, 18% VAT. What is exempt, how it is calculated, and why the sum differs from your cart. With examples.',
    },
    intro: {
      he: 'כן, יש מס על הזמנות מטמו — אבל רק כשהחבילה עוברת 75 דולר שווי סחורה. עד הסכום הזה אין מע"מ ואין מכס, ומעליו משלמים מע"מ של 18% על כל הסכום. הכללים זהים לכל חבילה שמגיעה מחו"ל, ולכן הם חלים על טמו בדיוק כמו על אליאקספרס. רוב האנשים שמוותרים על הזמנה מאליאקספרס עושים את זה כי הם לא בטוחים כמה יעלה המכס. התשובה הקצרה: מתחת ל-75 דולר שווי סחורה — לא תשלמו כלום. מעל זה — 18% מע"מ, ולא מכס. הבעיה היא שהסכום שממנו סופרים את ה-75$ והסכום שעליו גובים את המע"מ הם שני סכומים שונים, וזה בדיוק המקום שבו אנשים מופתעים.',
      en: 'Yes, Temu orders can be taxed, but only when a parcel goes over $75 of goods. Up to that figure there is no VAT and no duty; above it you pay 18% VAT on the whole amount. The rules are the same for any parcel arriving from abroad, so they apply to Temu exactly as they do to AliExpress. Most people who abandon an AliExpress cart do it because they cannot tell what the tax will be. Short answer: under $75 of goods, nothing. Above it, 18% VAT and no customs duty. The catch is that the figure used to test the $75 threshold and the figure the VAT is charged on are two different numbers — which is exactly where the surprises come from.',
    },
    sections: [
      {
        heading: { he: 'המצב נכון לאוגוסט 2026', en: 'Where the rules stand in August 2026' },
        body: {
          he: 'בין 25 בפברואר ל-1 ביוני 2026 הפטור חל על חבילות עד 130$, ואז הכנסת ביטלה את הצו והסף חזר ל-75$. כלומר: חבילות בשווי 75$–130$ שהיו פטורות לגמרי באותה תקופה חייבות היום ב-18% מע"מ. אם ראיתם מדריך שמדבר על 130$ או 150$ — הוא לא מעודכן. הסף השתנה כמה פעמים בתוך שנה, אז לפני הזמנה גדולה שווה לוודא באתר רשות המסים או בכל זכות.',
          en: 'From 25 February to 1 June 2026 the exemption covered parcels up to $130; then the Knesset cancelled that order and the threshold went back to $75. Parcels worth $75–$130, fully exempt during that window, now carry 18% VAT. Any guide still quoting $130 or $150 is out of date. The figure has moved several times in a year, so check the Tax Authority or Kol Zchut before a large order.',
        },
      },
      {
        heading: { he: 'שלוש המדרגות', en: 'The three brackets' },
        body: {
          he: 'עד 75$ שווי סחורה: פטור מלא — בלי מע"מ, בלי מכס, בלי מס קנייה. מ-75$ עד 500$: מכס לא נגבה, אבל מע"מ 18% כן, ובתוספת מס קנייה אם המוצר חייב בו. מעל 500$: נכנסים גם מכס וגם מס קנייה לפי סיווג המוצר, וזה כבר תלוי מאוד במה קניתם. רוב הזמנות אליאקספרס נופלות במדרגה הראשונה או השנייה.',
          en: 'Up to $75 of goods: fully exempt — no VAT, no duty, no purchase tax. From $75 to $500: no customs duty, but 18% VAT applies, plus purchase tax on the categories that carry it. Above $500: customs duty and purchase tax both enter, at rates that depend on how the item is classified. Most AliExpress orders sit in the first two brackets.',
        },
      },
      {
        heading: { he: 'מה זה אומר להזמנות מטמו', en: 'What this means for Temu orders' },
        body: {
          he: 'המס תלוי בערך החבילה ולא בחנות שממנה היא הגיעה, ולכן אותן שלוש מדרגות חלים גם על טמו. הזמנה קטנה של כמה פריטים זולים בדרך כלל נשארת מתחת ל-75$ ולא נושאת מס. כשהסל גדול יותר, החבילה חייבת ב-18% מע"מ על הערך המלא, ואת התשלום גובים בדרך כלל דואר ישראל או חברת השילוח בעת המסירה, בתוספת עמלת טיפול. אם כמה חבילות מאותו ספק מגיעות בהפרש של עד 72 שעות, הן נבדקות יחד.',
          en: 'Tax depends on the value of the parcel, not on the store it came from, so the same brackets apply to Temu. A small order of a few cheap items usually stays under $75 and carries no tax. A bigger basket is charged 18% VAT on its full value, normally collected by Israel Post or the courier at delivery along with a handling fee. If several parcels from the same seller arrive within 72 hours, they are assessed together.',
        },
      },
      {
        heading: { he: 'הפרט שמפתיע: שני סכומים שונים', en: 'The detail that catches people out' },
        body: {
          he: 'כדי לבדוק אם עברתם את ה-75$ סופרים רק את שווי הסחורה — בלי משלוח ובלי ביטוח. אבל ברגע שעברתם, המע"מ מחושב על ה-CIF: סחורה + משלוח + ביטוח. הזמנה של 72$ עם משלוח 10$ נשארת פטורה. הזמנה של 78$ עם אותו משלוח חייבת ב-18% על 88$, כלומר בערך 15.8$ — קפיצה של כמעט 16 דולר על הפרש של 6 דולר במחיר המוצר. שימו לב: שתי חבילות או יותר מאותו ספק לאותו לקוח בהפרש של עד 72 שעות נחשבות משלוח אחד שפוצל, והמס מחושב על הערך המצטבר.',
          en: 'The $75 test looks only at the goods — shipping and insurance are excluded. Once you cross it, VAT is charged on the CIF value: goods plus shipping plus insurance. A $72 order with $10 shipping stays exempt. A $78 order with the same shipping is taxed 18% on $88, about $15.80 — nearly sixteen dollars triggered by a six-dollar difference in item price. Note that two or more parcels from the same seller to the same customer within 72 hours are treated as one split shipment, with tax calculated on the combined value.',
        },
      },
      {
        heading: { he: 'איך זה נגבה בפועל', en: 'How it actually gets collected' },
        body: {
          he: 'על חבילות קטנות אליאקספרס בדרך כלל גובה את המע"מ בקופה ומעביר אותו — במקרה כזה החבילה מגיעה בלי דרישת תשלום נוספת. אם המע"מ לא נגבה מראש, חברת השילוח או דואר ישראל יגבו אותו לפני המסירה, בתוספת דמי טיפול. שווה להסתכל בעמוד התשלום: אם כתוב שם "VAT" או "מע"מ" בשורה נפרדת, כבר שילמתם ולא אמורה להגיע דרישה שנייה.',
          en: 'On small parcels AliExpress usually collects the VAT at checkout and remits it, so the package arrives with nothing further to pay. Where it is not collected upfront, the courier or Israel Post collects it before delivery and adds a handling fee. Check the payment page: if VAT appears as its own line, you have already paid it and no second demand should follow.',
        },
      },
      {
        heading: { he: 'טעויות שעולות כסף', en: 'Mistakes that cost money' },
        body: {
          he: 'לבקש מהמוכר להצהיר על ערך נמוך יותר זה הצהרה כוזבת — החבילה עלולה להיתפס, והביטוח לא יכסה אובדן מעבר לערך שהוצהר. לצרף כמה פריטים למשלוח אחד עלול לדחוף אתכם מעל הסף בלי שהתכוונתם. ומוצרים מסוימים חייבים באישור רגולטורי בלי קשר למחיר — מכשירי חשמל עם תקע, ציוד סלולרי ומוצרי תינוקות הם הקטגוריות שנתקעות הכי הרבה.',
          en: 'Asking a seller to under-declare is a false declaration: the parcel can be seized, and insurance will not cover a loss beyond the declared value. Consolidating items into one shipment can push you over the threshold unintentionally. And some goods need regulatory approval regardless of price — mains-powered electronics, cellular equipment and baby products are the categories that get held most often.',
        },
      },
    ],
    faq: [
      {
        q: { he: 'האם יש מס על הזמנות מטמו לישראל?', en: 'Is there a tax on Temu orders into Israel?' },
        a: {
          he: 'כן, אם שווי הסחורה בחבילה עובר 75 דולר: אז משלמים מע"מ של 18% על הערך המלא, כולל משלוח וביטוח. עד 75 דולר החבילה פטורה מכל מס. הכללים זהים לכל חבילה מחו"ל, כך שאין הבדל בין טמו, אליאקספרס או חנות אחרת.',
          en: 'Yes, if the goods in a parcel are worth more than $75: you then pay 18% VAT on the full value, shipping and insurance included. Up to $75 the parcel is exempt from all tax. The rules are the same for any parcel from abroad, so Temu, AliExpress and other stores are treated alike.',
        },
      },
      {
        q: { he: 'האם המשלוח נספר לתוך ה-75 דולר?', en: 'Does shipping count toward the $75?' },
        a: {
          he: 'לא לצורך הפטור — הסף נבדק על שווי הסחורה בלבד. אבל אם עברתם את הסף, המע"מ כן מחושב על הסחורה יחד עם המשלוח והביטוח.',
          en: 'Not for the exemption — the threshold is tested on the goods alone. But once you are over it, the VAT is calculated on the goods together with shipping and insurance.',
        },
      },
      {
        q: { he: 'שתי הזמנות נפרדות באותו יום — זה נחשב לאחת?', en: 'Do two separate orders on the same day count as one?' },
        a: {
          he: 'לא תמיד. שתי חבילות או יותר מאותו ספק לאותו לקוח בהפרש של עד 72 שעות נחשבות משלוח אחד שפוצל, והמס מחושב לפי הערך הכולל של כולן.',
          en: 'Not always. Two or more parcels from the same seller to the same customer within 72 hours are treated as one split shipment, and tax is calculated on their combined value.',
        },
      },
      {
        q: { he: 'מה קורה אם החבילה מגיעה פגומה אחרי ששילמתי מע"מ?', en: 'What if the parcel arrives damaged after I have paid VAT?' },
        a: {
          he: 'החזר מהמוכר דרך אליאקספרס והחזר מס הם שני מסלולים נפרדים. את המע"מ מבקשים חזרה מרשות המסים עם אסמכתאות, וזה תהליך שלוקח זמן — סיבה טובה להישאר מתחת לסף כשאפשר.',
          en: 'A seller refund through AliExpress and a tax refund are two separate processes. VAT is reclaimed from the Tax Authority with documentation, and it takes time — a good reason to stay under the threshold where you can.',
        },
      },
      {
        q: { he: 'הפטור עוד ישתנה?', en: 'Will the threshold change again?' },
        a: {
          he: 'ייתכן. הוא עלה ל-130$ בפברואר 2026 וחזר ל-75$ ביוני, אחרי שהכנסת ביטלה את הצו. המספרים כאן נכונים לנובמבר 2026 — לפני הזמנה גדולה בדקו באתר רשות המסים או בכל זכות.',
          en: 'Possibly. It went to $130 in February 2026 and back to $75 in June, after the Knesset cancelled the order. The figures here are current as of November 2026; check the Tax Authority or Kol Zchut before a large order.',
        },
      },
    ],
    keywords: ['מכס אליאקספרס', 'מע"מ אליאקספרס', 'יבוא אישי פטור 75 דולר', 'כמה מכס משלמים על חבילה', 'מכס טמו', 'מס על הזמנות מטמו', 'temu israel customs tax', 'aliexpress israel customs', 'israel import vat threshold'],
    relatedProducts: [
      { name: 'Under $75 Picks', keyword: 'best value gadgets under 20' },
      { name: 'Phone Accessories', keyword: 'phone accessories bundle' },
      { name: 'Home Gadgets', keyword: 'home gadgets useful' },
    ],
    publishDate: '2026-08-08',
    category: 'tips',
  };
