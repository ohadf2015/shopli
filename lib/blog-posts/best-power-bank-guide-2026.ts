import type { BlogPost } from '../blog';
import { DUTY_FREE_THRESHOLD_USD } from '../landed-cost';

export const post: BlogPost = {
  slug: 'best-power-bank-guide-2026',
  title: {
    en: 'Best Power Bank for Your Phone, Laptop or Flight (2026 Buying Guide)',
    he: 'איזה מטען נייד לקנות? מדריך לבחירת סוללת גיבוי לטלפון, למחשב ולטיסה (2026)',
  },
  metaDesc: {
    en: 'Why a 20,000 mAh power bank gives about 12,000 mAh, the wattage a laptop needs, the 2026 limit of two power banks per passenger, and the listings to skip.',
    he: 'למה מטען נייד של 20,000mAh נותן בערך 12,000, כמה וואט צריך למחשב נייד, כמה מטענים מותר להעלות לטיסה ב-2026 ועל אילו מודעות כדאי לדלג.',
  },
  intro: {
    en: "A 10,000 mAh power bank is enough to get most phones through a long day, and a 20,000 mAh one suits a weekend away, two phones or a small laptop. Whichever you buy, expect roughly 60% of the printed number to come out of the USB port. That gap is normal physics and explains a lot of disappointed reviews. Here is how to choose by what you charge and where you take it, including the flight rules that changed in March 2026.",
    he: 'מטען נייד של 10,000mAh מספיק לרוב הטלפונים ליום ארוך, ו-20,000 מתאים לסוף שבוע, לשני טלפונים או למחשב נייד קטן. בכל גודל, רק כ-60% מהמספר שמודפס על המטען יוצאים בפועל מה-USB. זה לא בהכרח מטען פגום, ככה עובדת המרת מתח, ומכאן באות הרבה ביקורות מאוכזבות. במדריך הזה בוחרים לפי מה שטוענים ולאן לוקחים, כולל כללי הטיסה שהשתנו במרץ 2026.',
  },
  sections: [
    {
      heading: { en: '1. Capacity: what 10,000 and 20,000 mAh really give you', he: '1. קיבולת: כמה באמת מקבלים מ-10,000 ומ-20,000' },
      body: {
        en: `The printed capacity is measured at the battery cell's 3.7 V, while USB starts at 5 V. Anker's own sum for a 20,000 mAh bank goes like this: 74 Wh in the cells, about 82% of it left after conversion, so roughly 60.7 Wh, or 12,140 mAh at 5 V [1]. The phone then loses about another 15% while charging, which leaves around 2.8 full charges of a phone with an 18.5 Wh battery [1]. That is about 5,000 mAh, the size in many large phones. Halve it for a 10,000 mAh bank: not quite one and a half charges.

Good listings give a second, lower figure called "rated capacity". That is the honest one, so compare banks by it or by Wh.

Weight is what you pay for the extra charge. Anker puts a typical 10,000 mAh bank at 180-250 g (6-9 oz) and a 20,000 mAh one at 350-500 g (12-18 oz) [2]. The first fits a pocket. The second belongs in a bag.`,
        he: `הקיבולת שמודפסת על המטען נמדדת במתח של התא, 3.7V, אבל USB מתחיל ב-5V. החישוב של Anker למטען של 20,000mAh הולך ככה: יש בתאים 74 ואט-שעה, אחרי ההמרה נשארים בערך 82% מזה, כלומר 60.7 ואט-שעה, שהם 12,140mAh במתח של 5V [1]. גם הטלפון מאבד עוד כ-15% בזמן הטעינה, ובסוף יוצאות בערך 2.8 טעינות מלאות של טלפון עם סוללה של 18.5 ואט-שעה [1]. זו סוללה של כ-5,000mAh, כמו בהרבה טלפונים גדולים. במטען של 10,000 מקבלים חצי: קצת פחות מטעינה וחצי.

במודעות טובות מופיע גם מספר שני ונמוך יותר, הקיבולת בפועל (באנגלית Rated Capacity). זה המספר שצריך להשוות לפיו, או לפי ואט-שעה (Wh).

על הקיבולת הנוספת משלמים במשקל. לפי Anker, מטען טיפוסי של 10,000 שוקל 180-250 גרם, ושל 20,000 שוקל 350-500 גרם [2]. הראשון נכנס לכיס, השני כבר הולך לתיק.`,
      },
    },
    {
      heading: { en: '2. Watts: match the bank to the laptop, not the phone', he: '2. וואטים: מתאימים למחשב, לא לטלפון' },
      body: {
        en: `Capacity says how much, wattage says how fast. Around 20 W from a USB-C Power Delivery (PD) port is plenty for overnight and desk charging of a phone. Some recent phones accept more, so check yours if speed matters to you.

Laptops are stricter. Apple advises using at least the wattage of the adapter recommended for your Mac, and its list runs from 30 W to 70 W for recent MacBook Air models, 67 W to 96 W for the 14-inch MacBook Pro and 140 W for the 16-inch one [3]. Look at the number printed on your own charger and buy a bank whose single USB-C port reaches it. Many listings advertise the total of all ports added together, which no single device can get.

A stronger bank will not push too much power into a phone. Under USB Power Delivery each device takes only the power it requires [4]. Cables matter at the top end, because 100 W over USB-C needs a cable rated for 5 A [4].`,
        he: `הקיבולת אומרת כמה, הוואטים אומרים כמה מהר. לטלפון, יציאת USB-C עם Power Delivery (בקיצור PD) של בערך 20W מספיקה לטעינה בלילה או ליד השולחן. יש טלפונים חדשים שמקבלים יותר, אז אם המהירות חשובה לכם תבדקו את המפרט של הטלפון.

מחשב נייד פחות סלחן. Apple ממליצה על הספק שהוא לפחות כמו של המטען שמומלץ למחשב, וברשימה שלה זה 30W עד 70W לדגמי MacBook Air האחרונים, 67W עד 96W ל-MacBook Pro בגודל 14 אינץ' ו-140W לדגם 16 אינץ' [3]. תסתכלו מה כתוב על המטען של המחשב שלכם, וחפשו מטען נייד שיציאת USB-C אחת שלו מגיעה לזה. בהרבה מודעות מפרסמים את הסכום של כל היציאות יחד, ואף מכשיר בודד לא יקבל אותו.

מטען חזק לא יזיק לטלפון: ב-Power Delivery כל מכשיר לוקח רק את ההספק שהוא צריך [4]. בהספקים הגבוהים גם הכבל קובע, כי 100W דרך USB-C דורשים כבל שמיועד ל-5A [4].`,
      },
    },
    {
      heading: { en: '3. Flying with a power bank in 2026', he: '3. מטען נייד בטיסה: הכללים של 2026' },
      body: {
        en: `Power banks travel in the cabin, never in checked luggage, and if your carry-on is taken at the gate the bank comes out and stays with you [5]. Treat 100 Wh as the limit: the FAA still mentions airline approval for 101-160 Wh [5], but IATA's 2026 guidance lists power banks of that size as forbidden [6]. To find the Wh, multiply mAh by 3.7 and divide by 1,000. A 20,000 mAh bank is 74 Wh, and the 100 Wh limit works out at about 27,000 mAh.

Since 27 March 2026 stricter international rules apply. Each passenger may carry no more than two power banks, they must not be recharged on board, and they should not be used to charge other devices during the flight [6]. Countries adopt these rules on their own timetable [6]. Each bank has to be protected against short circuits, for example in its own pouch.

Airlines can be stricter. El Al's battery table allows one power bank per passenger and refuses those of 101-160 Wh altogether [7]. Buy a bank with the Wh printed on its case, so nobody at the airport has to guess, and read your airline's page before you pack.`,
        he: `מטען נייד טס רק בתא הנוסעים, אף פעם לא במזוודה שנשלחת לבטן המטוס. אם לוקחים לכם את הטרולי בשער, מוציאים ממנו את המטען ומשאירים אותו אצלכם [5]. כדאי להתייחס ל-100 ואט-שעה כגבול: רשות התעופה האמריקאית עדיין מזכירה אישור מחברת התעופה ל-101 עד 160 [5], אבל בהנחיה של IATA מ-2026 מטענים ניידים בגודל הזה מסומנים כאסורים [6]. החישוב פשוט: מכפילים את ה-mAh ב-3.7 ומחלקים ב-1,000. מטען של 20,000 הוא 74Wh, והגבול של 100Wh יוצא בערך 27,000.

מאז 27 במרץ 2026 חלים כללים בינלאומיים מחמירים יותר. כל נוסע יכול להעלות עד שני מטענים ניידים, אסור להטעין אותם במטוס, ולא מומלץ לטעון מהם מכשירים אחרים בזמן הטיסה [6]. כל מדינה מאמצת את הכללים בקצב שלה [6]. כל מטען צריך להיות מוגן מקצר, למשל בשקית נפרדת.

חברות תעופה יכולות להחמיר. בטבלת הסוללות של אל על מותר מטען נייד אחד לנוסע, ומטענים של 101-160Wh אסורים לגמרי [7]. כדאי לקנות מטען שה-Wh מודפס עליו, כדי שאף אחד בשדה לא יצטרך לנחש, ולקרוא את הכללים של החברה לפני שאורזים.`,
      },
    },
    {
      heading: { en: '4. Magnetic wireless banks: handy, but warmer', he: '4. מטענים מגנטיים: נוחים, אבל מתחממים' },
      body: {
        en: `A magnetic bank snaps onto the back of the phone, needs no cable and lets you keep using the screen. The cost is heat. University of Warwick researchers charged a phone three ways: with a cable it stayed at 27°C (81°F) or below, while on a wireless pad it peaked at 30.5°C (87°F), and it stayed hot for more than twice as long when the coils were badly aligned [8]. Energy lost as heat never reaches your battery, and batteries kept above 30°C risk a shorter life [8].

So treat a magnetic bank as a top-up you will really carry, make sure the magnets line up with your phone or its case, and pick one that also has a USB-C port for days when you need every bit of the capacity.`,
        he: `מטען מגנטי נצמד לגב הטלפון, לא צריך כבל, ואפשר להמשיך להשתמש במסך. המחיר הוא חום. חוקרים מאוניברסיטת Warwick טענו טלפון בשלוש דרכים: עם כבל הוא לא עבר 27 מעלות, ובטעינה אלחוטית הגיע ל-30.5 מעלות. כשהטלפון לא היה מיושר על המשטח, הוא נשאר חם למשך יותר מפי שניים זמן: 125 דקות לעומת 55 [8]. אנרגיה שהופכת לחום לא מגיעה לסוללה, וסוללה שנמצאת מעל 30 מעלות עלולה להחזיק פחות שנים [8].

לכן מטען מגנטי טוב בעיקר לתוספת קטנה באמצע היום. תוודאו שהמגנטים מתאימים לטלפון או לכיסוי שלכם, וקחו דגם עם יציאת USB-C לימים שבהם צריך את כל הקיבולת.`,
      },
    },
    {
      heading: { en: '5. Listings to skip', he: '5. על אילו מודעות לדלג' },
      body: {
        en: `Two traps turn up in power bank searches. The first is the empty shell: a "power bank case" for 18650 cells is a box with no batteries in it. One sat third in our own search for 20,000 mAh banks on November 15, at a price no real bank of that size could match.

The second is impossible capacity. If a real 20,000 mAh bank weighs 350-500 g [2], a slim "30,000 mAh" one at half that weight cannot be telling the truth. Look for the weight, the Wh and the rated capacity on the listing, and skip it if all three are missing.

Safety is the other reason to buy from a brand's official store: you can look the model up if it is ever recalled. Damaged or recalled batteries may not go on a plane unless they have been made safe [5]. Stop using a bank that swells, smells or gets too hot to hold, and take it to a battery collection point instead of the bin.`,
        he: `בחיפוש מטענים ניידים חוזרות שתי מלכודות. הראשונה היא קופסה ריקה: מודעה למארז לתאי 18650 (באנגלית Power Bank Case) מוכרת קופסה בלי סוללות. אחת כזאת הופיעה במקום השלישי בחיפוש שלנו אחרי מטענים של 20,000 ב-15 בנובמבר, במחיר שאף מטען אמיתי בגודל הזה לא מגיע אליו.

השנייה היא קיבולת בלתי אפשרית. אם מטען אמיתי של 20,000 שוקל 350-500 גרם [2], מטען דק של "30,000" ששוקל חצי מזה לא יכול להיות אמיתי. חפשו במודעה את המשקל, את ה-Wh ואת הקיבולת בפועל. אם אף אחד מהם לא כתוב, עוברים הלאה.

יש גם עניין של בטיחות. כשקונים מהחנות הרשמית של המותג יש שם דגם שאפשר לבדוק אם יש עליו ריקול. סוללה פגומה או כזאת שהוכרז עליה ריקול אסורה בטיסה, אלא אם כבר טופלה ונעשתה בטוחה [5]. אם המטען התנפח, מריח מוזר או מתחמם עד שקשה להחזיק אותו, מפסיקים להשתמש בו ולוקחים אותו למתקן לאיסוף סוללות, לא לפח.`,
      },
    },
    {
      heading: { en: 'What it costs', he: 'כמה זה עולה' },
      body: {
        en: 'On November 15, 2026, 20,000 mAh, 22.5 W banks from brand stores (Toocki, Essager and QOOVI) listed between ₪50 and ₪82 shipped to Israel, roughly $15-25. Laptop-grade 65 W banks and magnetic banks cost more. The cards below show the current price for your region.',
        he: `ב-15 בנובמבר 2026 מטענים של 20,000mAh ו-22.5W מחנויות של מותגים (Toocki, Essager ו-QOOVI) הוצעו ב-50 עד 82 ש״ח כולל משלוח לישראל, הרבה מתחת לרף הפטור ממע״מ של ${DUTY_FREE_THRESHOLD_USD}$. מטענים של 65W למחשב ומטענים מגנטיים עולים יותר. בכרטיסים כאן מופיע המחיר הנוכחי.`,
      },
    },
  ],
  faq: [
    {
      q: { en: 'How many times will a 20,000 mAh power bank charge my phone?', he: 'כמה פעמים מטען של 20,000mAh יטען לי את הטלפון?' },
      a: {
        en: 'A little under three full charges for a phone with a 5,000 mAh battery, and about four for one with 3,500 mAh, once conversion losses in the bank and the phone are counted.',
        he: 'קצת פחות משלוש טעינות מלאות לטלפון עם סוללה של 5,000mAh, ובערך ארבע לטלפון עם 3,500mAh. זה אחרי מה שהולך לאיבוד בהמרה במטען ובטלפון.',
      },
    },
    {
      q: { en: 'Can I take a 20,000 mAh power bank on a plane?', he: 'אפשר לעלות לטיסה עם מטען של 20,000mAh?' },
      a: {
        en: 'Yes, in your cabin bag. It holds about 74 Wh, under the 100 Wh limit. The international limit is two power banks per passenger, some airlines allow only one, and you may not recharge it on board.',
        he: 'כן, בתיק שעולה איתכם לתא. יש בו בערך 74Wh, מתחת לגבול של 100Wh. הכלל הבינלאומי מתיר עד שני מטענים לנוסע, באל על מותר רק אחד, ואסור להטעין אותו במטוס.',
      },
    },
    {
      q: { en: 'Can a power bank charge a laptop?', he: 'מטען נייד יכול לטעון מחשב נייד?' },
      a: {
        en: "Yes, if the laptop charges over USB-C and one port on the bank reaches the wattage of the laptop's own charger. A 22.5 W phone bank will charge it slowly or not at all. Even 20,000 mAh fills a typical laptop battery about once at best.",
        he: 'כן, אם המחשב נטען ב-USB-C ויציאה אחת במטען מגיעה להספק של המטען המקורי. מטען של 22.5W יטען אותו לאט או בכלל לא. גם 20,000mAh ימלאו סוללה של מחשב נייד רגיל פעם אחת לכל היותר.',
      },
    },
    {
      q: { en: 'Is a magnetic power bank worth it?', he: 'שווה לקנות מטען נייד מגנטי?' },
      a: {
        en: 'For convenience, yes. For capacity, no: more of the energy turns into heat, so a bank of the same size used with a cable gives your phone more.',
        he: 'בשביל הנוחות, כן. בשביל הקיבולת, לא: יותר אנרגיה הופכת לחום, ומטען באותו גודל עם כבל ייתן לטלפון יותר.',
      },
    },
  ],
  sources: [
    { title: 'Why is the Rated Capacity of Power Banks Lower Than Expected?', publisher: 'Anker Support', url: 'https://service.anker.com/article-description/Why-is-the-Rated-Capacity-of-Power-Banks-Lower-Than-Expected' },
    { title: '10000 vs 20000 mAh power bank', publisher: 'Anker', url: 'https://www.anker.com/blogs/power-banks/10000-vs-20000-power-bank' },
    { title: 'Use a power adapter with your Mac', publisher: 'Apple Support', url: 'https://support.apple.com/en-us/109509' },
    { title: 'USB Charger (USB Power Delivery)', publisher: 'USB Implementers Forum', url: 'https://www.usb.org/usb-charger-pd' },
    { title: 'PackSafe: Lithium Batteries', publisher: 'US Federal Aviation Administration', url: 'https://www.faa.gov/hazmat/packsafe/lithium-batteries' },
    { title: 'Guidance to Operators: Power Banks', publisher: 'IATA', url: 'https://www.iata.org/contentassets/90f8038b0eea42069554b2f4530f49ea/guidance-to-operators---power-banks.pdf' },
    { title: "Batteries allowance table in El Al passengers' baggage", publisher: 'El Al', url: 'https://www.elal.com/media/d3shhvoe/batteries-en.pdf' },
    { title: 'How you charge your mobile phone could compromise its battery lifespan', publisher: 'University of Warwick', url: 'https://warwick.ac.uk/news/pressreleases/how_you_charge' },
  ],
  keywords: ['best power bank', 'power bank 20000mAh', 'power bank for laptop', 'power bank flight rules 100Wh', 'מטען נייד', 'סוללה ניידת', 'פאוור בנק', 'מטען נייד לטיסה'],
  relatedProducts: [
    { name: '10,000 mAh, built-in cable', label: { en: '10,000 mAh, built-in cable', he: '10,000 עם כבל מובנה' }, keyword: 'power bank 10000mAh 22.5W built in cable', minPriceUsd: 8, titleIncludes: ['power bank', 'powerbank'], titleExcludes: ['insta360', 'gopro', 'handle', 'case', 'diy', 'shell', 'solar', 'jump starter', 'car'] },
    { name: '20,000 mAh, 22.5 W', label: { en: '20,000 mAh, 22.5 W', he: '20,000 ו-22.5W' }, keyword: 'power bank 20000mAh 22.5W fast charging', minPriceUsd: 10, titleIncludes: ['20000mah'], titleExcludes: ['insta360', 'gopro', 'handle', 'case', 'diy', 'shell', 'solar', 'magnetic', 'wireless', 'jump starter', 'car'] },
    { name: 'Magnetic wireless', label: { en: 'Magnetic wireless', he: 'מגנטי אלחוטי' }, keyword: 'magnetic power bank 10000mAh wireless charging', minPriceUsd: 10, titleIncludes: ['magnetic', 'magsafe'], titleExcludes: ['insta360', 'gopro', 'handle', 'case', 'diy', 'shell', 'solar', 'jump starter', 'car'] },
    { name: 'Laptop, 65 W+', label: { en: 'Laptop, 65 W+', he: 'למחשב נייד, 65W ומעלה' }, keyword: 'power bank 20000mAh 65W laptop', minPriceUsd: 20, titleIncludes: ['65w', '100w', '140w'], titleExcludes: ['insta360', 'gopro', 'handle', 'case', 'diy', 'shell', 'solar', 'jump starter', 'car'] },
  ],
  relatedPosts: ['travel-hacks-gadgets-packing', 'aliexpress-israel-customs-vat'],
  publishDate: '2026-11-15',
  updatedDate: '2026-12-15',
  category: 'buying-guide',
};
