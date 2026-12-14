import type { BlogPost } from '../blog';

export const post: BlogPost = {
  slug: 'travel-hacks-gadgets-packing',
  title: {
    en: 'Travel Gadgets Worth Packing, and the Airline Rules They Have to Meet',
    he: 'גאדג׳טים לטיסה: מה שווה לארוז ומה מותר להעלות למטוס',
  },
  metaDesc: {
    en: 'Power bank limits in watt hours, the 100 ml liquid rule, what a plug adapter does not do, and what to check on packing cubes and luggage scales before buying.',
    he: 'כמה וואט-שעה מותר במטען נייד, מה קורה עם נוזלים מעל 100 מ״ל, מה מתאם שקע לא עושה, ומה לבדוק לפני שקונים קוביות אריזה ומשקל מזוודות.',
  },
  intro: {
    en: "Pack a power bank of 100 Wh or less, refillable bottles of 100 ml or less, a set of packing cubes and a small luggage scale, and you have what most trips need. The power bank has the strictest rules, and they got tighter in 2026, so check that one first if you are flying.",
    he: 'לרוב הטיסות מספיקים ארבעה דברים: מטען נייד של עד 100 וואט-שעה, בקבוקונים למילוי של עד 100 מ״ל, סט קוביות אריזה ומשקל מזוודות קטן. על המטען הנייד חלים הכללים הכי נוקשים, והם הוחמרו ב-2026, אז כדאי להתחיל ממנו.',
  },
  sections: [
    {
      heading: { en: 'Power banks: stay at 100 Wh or below', he: 'מטען נייד: לא יותר מ-100 וואט-שעה' },
      body: {
        en: "A power bank flies in the cabin. The US Federal Aviation Administration allows spare lithium batteries, power banks included, in carry-on baggage only, and if your bag is taken from you at the gate you have to remove them and keep them with you [1]. The ordinary limit is 100 watt hours per battery [1].\n\nListings advertise milliamp hours, so you have to convert. Multiply volts by amp hours [1]. Most power banks are rated at a cell voltage of about 3.7 V, which makes 20,000 mAh come out at 74 Wh and 26,800 mAh at about 99 Wh. Look for the Wh figure on the case in the product photos, and choose another bank if it isn't there, because airport staff may ask to see it.\n\nIn March 2026 the UN aviation agency, ICAO, allowed no more than two power banks per person and banned recharging the bank itself on board. It also recommends against charging your phone from one during the flight [2]. Countries adopt these rules on their own timetable [2], and airlines can set stricter limits [1], so read your airline's page before you leave. Don't buy a bank above 100 Wh for flying. The option to carry one of 100 to 160 Wh with airline approval was left out of the IATA rulebook that takes effect on 1 January 2027 [2].",
        he: `מטען נייד טס איתכם בתא הנוסעים. רשות התעופה האמריקאית, FAA, מתירה סוללות ליתיום רזרביות, כולל מטענים ניידים, רק בתיק היד. אם לוקחים לכם את התיק בשער כדי להכניס אותו לבטן המטוס, צריך להוציא ממנו את המטען ולהשאיר אותו עליכם [1]. המגבלה הרגילה היא 100 וואט-שעה לסוללה [1].

במודעות כתוב מיליאמפר-שעה, אז צריך להמיר: מכפילים וולט באמפר-שעה [1]. רוב המטענים מדורגים לפי מתח תא של בערך 3.7 וולט, ולכן 20,000 מיליאמפר-שעה הם 74 וואט-שעה, ו-26,800 הם בערך 99. חפשו בתמונות המוצר את המספר ב-Wh שמודפס על המטען עצמו. אם הוא לא מופיע, עדיף לבחור מטען אחר, כי בשדה עלולים לבקש לראות אותו.

במרץ 2026 קבע ארגון התעופה של האו״ם, ICAO, שמותר לקחת עד שני מטענים ניידים לאדם ושאסור לטעון את המטען עצמו בזמן הטיסה. הוא גם ממליץ לא לטעון ממנו את הטלפון באוויר [2]. כל מדינה מאמצת את הכללים בקצב שלה [2], וחברות תעופה יכולות להחמיר [1], אז תבדקו באתר של החברה שלכם לפני הטיסה. מטען של יותר מ-100 וואט-שעה לא כדאי לקנות לטיסות: האפשרות לקחת מטען של 100 עד 160 באישור חברת התעופה לא נכנסה לספר הכללים של IATA שבתוקף מ-1 בינואר 2027 [2].`,
      },
    },
    {
      heading: { en: 'Keeping batteries safe inside the bag', he: 'איך אורזים סוללות בתיק' },
      body: {
        en: "IATA, the airlines' trade body, tells passengers to keep spare batteries and power banks in their original packaging or to tape over the terminals, so that a key or coin can't short them [3]. A cable pouch with a separate zipped pocket does this well: the bank goes in one side, cables and plugs in the other. Leave a swollen, punctured or damaged battery at home [3].\n\nSuitcases with a built-in charger need the same care. IATA says they are accepted only if the battery comes out, and you then carry it in your hand luggage [3]. If the listing doesn't show how the battery is removed, skip the suitcase.",
        he: `IATA, ארגון חברות התעופה, מבקש להשאיר סוללות רזרביות ומטענים ניידים באריזה המקורית או לכסות את המגעים בנייר דבק, כדי שמפתח או מטבע לא יגרמו לקצר [3]. נרתיק כבלים עם תא נפרד שנסגר ברוכסן פותר את זה: המטען בצד אחד, הכבלים והתקעים בצד השני. סוללה נפוחה, מנוקבת או פגומה משאירים בבית [3].

גם במזוודה עם מטען מובנה צריך לשים לב. לפי IATA מקבלים אותה רק אם אפשר להוציא את הסוללה, ואז לוקחים את הסוללה בתיק היד [3]. אם לא רואים במודעה איך מוציאים אותה, ותרו על המזוודה.`,
      },
    },
    {
      heading: { en: 'Liquids: the bottle counts, not what is left in it', he: 'נוזלים: קובע גודל הבקבוק, לא כמה נשאר בו' },
      body: {
        en: "In the US, each container in your carry-on can hold up to 3.4 ounces (100 ml), and they all have to fit in one quart-sized bag [4]. The European Commission gives the same 100 ml per container, in one transparent resealable bag of up to a litre [5].\n\nThe UK now depends on the airport. Most still refuse containers over 100 ml, even when they are only part full, while some allow up to 2 litres. The government's advice is to check every airport on the trip, including the one you fly home from [6]. A big bottle that was fine on the way out can be taken from you on the way back.\n\nSo buy refillable bottles marked 100 ml or less, with the volume printed on them, and a clear bag of about 20 by 20 cm, which is the size UK airports describe [6]. Fill each bottle with water and leave it on its side overnight before the trip, since a flip cap that leaks at home will leak in your bag.",
        he: `בארה״ב כל בקבוק בתיק היד יכול להכיל עד 100 מ״ל (3.4 אונקיות), וכולם צריכים להיכנס לשקית אחת של קווארט, קצת פחות מליטר [4]. באיחוד האירופי הכלל דומה: עד 100 מ״ל לבקבוק, בשקית שקופה אחת שנסגרת שוב, בנפח של עד ליטר [5].

בבריטניה זה כבר תלוי בשדה התעופה. ברובם עדיין לא מעבירים בקבוק של יותר מ-100 מ״ל, גם אם הוא חצי ריק, ובחלקם מותר עד 2 ליטר. ההמלצה הרשמית היא לבדוק כל שדה במסלול, כולל זה שחוזרים ממנו [6]. בקבוק גדול שעבר בהלוך עלול להישאר אצל הבודקים בחזור.

לכן כדאי לקנות בקבוקונים למילוי של עד 100 מ״ל, עם הנפח מודפס עליהם, ושקית שקופה של בערך 20 על 20 ס״מ, המידה שמופיעה בהנחיות הבריטיות [6]. לפני הנסיעה תמלאו כל בקבוקון במים ותשאירו אותו שוכב לילה שלם. אם הפקק נוזל בבית, הוא ינזול גם בתיק.`,
      },
    },
    {
      heading: { en: 'Plug adapters: buy this one from a shop', he: 'מתאם שקע: את זה עדיף לקנות בחנות' },
      body: {
        en: "An adapter changes the shape of the pins. It doesn't change the voltage. Read the rating plate on your charger first: one marked \"INPUT: 110-240V\" works on either supply, while an appliance made for a single voltage needs a converter or transformer where the supply is different [7]. Most phone and laptop chargers cover both. Check hair dryers and straighteners one by one. An appliance mustn't exceed the power rating on the adapter, so compare the watts or amps [7].\n\nElectrical Safety First, a UK charity, advises buying from a reputable retailer instead of a third-party seller online, because the adapter may not have passed its safety checks [7]. That is why there is no mains adapter among the picks below. Some adapters also have no earth connection and suit only double-insulated devices [7]. Ireland's consumer regulator adds that you should use one only in the countries listed on it, and unplug it before going to sleep or leaving the room [8].",
        he: `מתאם משנה את צורת הפינים ולא את המתח. קודם תקראו את התווית על המטען שלכם: אם כתוב עליה INPUT: 110-240V הוא יעבוד בכל מקום, ומכשיר שמיועד למתח אחד בלבד צריך ממיר או שנאי במדינה עם מתח אחר [7]. בישראל המתח הוא 230 וולט, כמו באירופה, ובארה״ב בערך 120. מטענים של טלפון ומחשב נייד מתאימים בדרך כלל לשניהם. מייבש ומחליק שיער בודקים אחד אחד. אסור שמכשיר יצרוך יותר ממה שכתוב על המתאם, אז תשוו את הוואטים או האמפרים [7].

העמותה הבריטית Electrical Safety First ממליצה לקנות מתאם מקמעונאי מוכר ולא ממוכר צד שלישי ברשת, כי ייתכן שהמתאם לא עבר את בדיקות הבטיחות [7]. לכן אין מתאם שקע ברשימת המוצרים למטה. יש גם מתאמים בלי הארקה, שמתאימים רק למכשירים עם בידוד כפול [7]. הרשות להגנת הצרכן באירלנד מוסיפה שמשתמשים במתאם רק במדינות שרשומות עליו, ומנתקים אותו לפני השינה ולפני שיוצאים מהחדר [8]. אם הטלפון נטען ב-USB, חפשו תקע עם פינים שמתאימים לשקע הישראלי וליעד.`,
      },
    },
    {
      heading: { en: 'Packing cubes, scales and pillows', he: 'קוביות אריזה, משקל וכרית צוואר' },
      body: {
        en: "Packing cubes keep a suitcase sorted: one for shirts, one for underwear, one for the dirty clothes. Compression cubes add a second zip that squeezes the pile flat. Sellers print all sorts of figures for the space saved, but we found no independent measurement behind them, so don't choose by that number. Check the dimensions against the inside of your own case, and look for a mesh panel and a zip that runs smoothly around the corners in the review photos. Squeezing clothes doesn't make them lighter, so a fuller case can end up over the limit.\n\nA luggage scale is the cheap answer to that. Choose one that reads in both kilograms and pounds, holds the displayed weight after you put the bag down, and is rated for more than your airline's checked-bag limit. Weigh something you know, such as a six-pack of 1.5 litre water bottles at about 9 kg (20 lb), to see whether it can be trusted.\n\nWith a neck pillow, look at the packed size as well as the filling. Memory foam that doesn't roll down takes up half a small backpack.",
        he: `קוביות אריזה עושות סדר במזוודה: אחת לחולצות, אחת לתחתונים וגרביים, אחת לכביסה. בקוביות דחיסה יש רוכסן נוסף שמשטח את הערימה. מוכרים כותבים כל מיני מספרים על המקום שנחסך, אבל לא מצאנו מדידה עצמאית שתומכת בהם, אז אל תבחרו לפי זה. תשוו את המידות לפנים של המזוודה שלכם, ותבדקו בתמונות של קונים שיש חלון רשת ושהרוכסן עובר חלק בפינות. דחיסה לא מורידה משקל. להפך, נכנס יותר, ואפשר לעבור את המגבלה בלי לשים לב.

בשביל זה יש משקל מזוודות. חפשו אחד שמראה גם קילו וגם ליברה, שהמספר נשאר עליו אחרי שמורידים את המזוודה, ושמיועד למשקל גבוה ממה שחברת התעופה מרשה. כדי לדעת אם הוא מדויק, תשקלו שישיית מים של 1.5 ליטר. היא אמורה להראות בערך 9 קילו.

בכרית צוואר תסתכלו גם על הגודל כשהיא ארוזה. כרית זיכרון שלא מתגלגלת תופסת חצי תיק גב קטן. עדיף כיסוי שיורד ונכנס לכביסה.`,
      },
    },
    {
      heading: { en: 'What you can leave at home', he: 'על מה אפשר לוותר' },
      body: {
        en: "For a weekend with one small bag, skip the luggage scale and the compression cubes. A single 10,000 mAh bank, about 37 Wh, is lighter than a 20,000 mAh one and enough for most phones over two days.\n\nA second power bank rarely earns its weight, and the limit of two counts everything you bring [2]. One bank with two outputs is simpler to carry.",
        he: `לסוף שבוע עם תיק אחד קטן לא צריך משקל מזוודות ולא קוביות דחיסה. מטען אחד של 10,000 מיליאמפר-שעה, בערך 37 וואט-שעה, קל יותר מאחד של 20,000 ומספיק לרוב הטלפונים ליומיים.

מטען נייד שני כמעט אף פעם לא שווה את המשקל, והמגבלה של שניים כוללת את כל מה שהבאתם [2]. מטען אחד עם שתי יציאות נוח יותר לסחוב.`,
      },
    },
  ],
  faq: [
    {
      q: { en: 'Can I take a 20,000 mAh power bank on a plane?', he: 'מותר לעלות למטוס עם מטען נייד של 20,000 מיליאמפר-שעה?' },
      a: {
        en: 'Usually yes, in your carry-on. At 3.7 V it holds about 74 Wh, which is under the 100 Wh limit. Check that the Wh figure is printed on it, and check your airline, because some set stricter limits.',
        he: 'בדרך כלל כן, בתיק היד. לפי 3.7 וולט יש בו בערך 74 וואט-שעה, פחות מהמגבלה של 100. תוודאו שהמספר ב-Wh מודפס עליו, ותבדקו גם את הכללים של חברת התעופה, כי יש כאלה שמחמירות.',
      },
    },
    {
      q: { en: 'Can I charge my phone from a power bank during the flight?', he: 'אפשר לטעון את הטלפון ממטען נייד בזמן הטיסה?' },
      a: {
        en: "The 2026 international guidance says you should not. Recharging the power bank itself on board is prohibited under the same rules. Charge your phone before you board, or use the seat's USB socket if there is one.",
        he: 'ההנחיה הבינלאומית מ-2026 ממליצה שלא. לטעון את המטען עצמו במטוס אסור לפי אותם כללים. תטענו את הטלפון לפני העלייה, או בשקע ה-USB שבמושב אם יש.',
      },
    },
    {
      q: { en: 'Do I need a voltage converter?', he: 'צריך גם ממיר מתח?' },
      a: {
        en: 'Not if the label on your charger shows a range such as 110-240V. If it shows only one voltage and your destination uses another, you need a converter or a transformer, or a dual-voltage version of the appliance.',
        he: 'לא, אם על התווית של המטען כתוב טווח כמו 110-240V. אם כתוב רק מתח אחד וביעד יש מתח אחר, צריך ממיר או שנאי, או מכשיר שמתאים לשני המתחים.',
      },
    },
  ],
  sources: [
    { title: 'PackSafe: Lithium Batteries', publisher: 'US Federal Aviation Administration', url: 'https://www.faa.gov/hazmat/packsafe/lithium-batteries' },
    { title: 'Changes Regarding Power Banks: Guidance Document for Operators (March 2026)', publisher: 'IATA', url: 'https://www.iata.org/contentassets/90f8038b0eea42069554b2f4530f49ea/guidance-to-operators---power-banks.pdf' },
    { title: 'Safe Travel with Lithium Batteries', publisher: 'IATA', url: 'https://www.iata.org/en/youandiata/travelers/batteries/' },
    { title: 'Liquids, Aerosols, and Gels Rule', publisher: 'US Transportation Security Administration', url: 'https://www.tsa.gov/travel/security-screening/liquids-aerosols-gels-rule' },
    { title: 'Information for air travellers', publisher: 'European Commission', url: 'https://transport.ec.europa.eu/transport-modes/air/aviation-security/information-air-travellers_en' },
    { title: 'Hand luggage restrictions at UK airports: Liquids', publisher: 'GOV.UK', url: 'https://www.gov.uk/hand-luggage-restrictions/liquids' },
    { title: 'Information for travellers: using electricals overseas', publisher: 'Electrical Safety First', url: 'https://www.electricalsafetyfirst.org.uk/guidance/advice-for-you/when-travelling/' },
    { title: 'Travel adapter safety', publisher: 'Competition and Consumer Protection Commission, Ireland', url: 'https://www.ccpc.ie/consumers/product-safety/travel-adaptors/' },
  ],
  keywords: ['travel gadgets', 'packing gadgets', 'power bank flight limit', 'power bank 100Wh plane', 'travel bottles 100ml', 'compression packing cubes', 'luggage scale', 'מטען נייד בטיסה', 'קוביות אריזה', 'נוזלים בתיק יד'],
  relatedProducts: [
    { name: 'Compression Packing Cubes', label: { en: 'Compression packing cubes', he: 'קוביות אריזה עם דחיסה' }, keyword: 'compression packing cubes set', minPriceUsd: 6, titleIncludes: ['packing cube', 'compression bag', 'compressible'], titleExcludes: ['vacuum', 'pump'] },
    { name: 'Travel Bottles', label: { en: 'Refillable 100 ml bottles', he: 'בקבוקונים למילוי עד 100 מ״ל' }, keyword: 'silicone travel bottles refillable shampoo', minPriceUsd: 2, titleIncludes: ['travel bottle', 'travel bottles', 'refillable bottle', 'silicone bottle', 'silicone travel', 'travel size'], titleExcludes: ['vial', 'peptide', 'water bottle', 'perfume', 'pet', 'dog', '1l', 'feeding', 'baby'] },
    { name: 'Luggage Scale', label: { en: 'Luggage scale', he: 'משקל מזוודות' }, keyword: 'digital luggage scale 50kg', minPriceUsd: 3, titleIncludes: ['luggage scale'], titleExcludes: ['battery only'] },
    { name: 'Cable Organizer', label: { en: 'Cable and power bank pouch', he: 'נרתיק לכבלים ולמטען' }, keyword: 'cable organizer travel case', minPriceUsd: 3, titleIncludes: ['cable organizer', 'cable storage', 'electronics organizer', 'electronic organizer'], titleExcludes: ['clip', 'desk', 'tie', 'winder', 'box', 'tray'] },
    { name: 'Travel Neck Pillow', label: { en: 'Neck pillow', he: 'כרית צוואר' }, keyword: 'memory foam travel neck pillow', minPriceUsd: 5, titleIncludes: ['neck pillow', 'travel pillow'], titleExcludes: ['cover only', 'inflatable', 'massager', 'bed', 'cervical', 'case'] },
  ],
  relatedPosts: ['best-power-bank-guide-2026'],
  publishDate: '2026-07-16',
  updatedDate: '2026-12-15',
  category: 'tips',
};
