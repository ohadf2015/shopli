import type { BlogPost } from '../blog';
import { DUTY_FREE_THRESHOLD_USD, IL_VAT_RATE } from '../landed-cost';

const VAT_PCT = Math.round(IL_VAT_RATE * 100);

export const post: BlogPost = {
  slug: 'best-dash-cam-70mai-guide',
  title: {
    en: 'Best Dash Cam for the Money (2026): 70mai M310 Plus vs A210 vs A810S',
    he: 'איזו מצלמת רכב לקנות? 70mai M310 Plus מול A210 מול A810S (2026)',
  },
  metaDesc: {
    en: 'Three 70mai dash cams for three budgets: what each records, which have GPS and a rear camera, how they cope with a hot car, and what parking mode needs.',
    he: 'שלוש מצלמות רכב של 70mai לשלושה תקציבים: מה כל אחת מצלמת, לאילו יש GPS ומצלמה אחורית, איך הן מתמודדות עם רכב לוהט ומה צריך בשביל מצב חניה.',
  },
  intro: {
    en: 'For most drivers the 70mai A210 is the one to buy: it has GPS, a supercapacitor and room for a rear camera without the price of 4K. Choose the cheaper M310 Plus 2K if you only want a simple front camera, and the A810S if you want 4K and a rear camera in the same set. Whether footage helps after a crash depends less on "4K" than on three things: surviving months in a hot parked car, recording where and how fast you were going, and filming while you are away. Here is how the three compare on those.',
    he: 'לרוב הנהגים מתאימה ה-70mai A210: יש בה GPS, סופר-קבל ואפשרות להוסיף מצלמה אחורית, בלי לשלם על 4K. אם מספיקה לכם מצלמה קדמית פשוטה, קחו את ה-M310 Plus 2K הזולה יותר. אם אתם רוצים 4K ומצלמה אחורית באותו סט, זו ה-A810S. אחרי תאונה, "4K" על הקופסה חשוב פחות משלושה דברים: שהמצלמה שרדה חודשים ברכב חונה בשמש, שהיא תיעדה איפה הייתם ובאיזו מהירות, ושהיא צילמה גם כשלא הייתם ליד הרכב. ככה נראית ההשוואה לפי זה.',
  },
  sections: [
    {
      heading: { en: '1. Heat: look for a supercapacitor', he: '1. חום: מחפשים סופר-קבל' },
      body: {
        en: `Researchers at Arizona State University measured cars parked in summer sun. After one hour the cabin air averaged 47°C (116°F) and the dashboard 69°C (157°F), while a dashboard in the shade averaged 48°C (118°F) [1]. The A810S and the M310 Plus 2K are both rated to run from -10°C to 60°C (14-140°F) [2][3], so a camera in direct sun can be pushed close to its limit or past it.

That is why the part that stores power matters. 70mai fits the A810S with a supercapacitor built to withstand up to 85°C (185°F), in place of the 500 mAh lithium battery in the older A810 [2]. The A210 has a supercapacitor too [4]. The M310 Plus 2K page does not say what it uses, so ask the seller if your car lives outdoors. A sunshade or a shaded spot helps every camera.`,
        he: `חוקרים מאוניברסיטת אריזונה סטייט מדדו מכוניות שחנו בשמש בקיץ. אחרי שעה האוויר בתא הנוסעים היה בממוצע 47 מעלות והדשבורד 69 מעלות. בצל הדשבורד הגיע ל-48 [1]. ה-A810S וה-M310 Plus 2K מיועדות לעבוד בין מינוס 10 ל-60 מעלות [2][3], כך שמצלמה בשמש ישירה יכולה להגיע לגבול שלה ואפילו לעבור אותו.

לכן חשוב איפה המצלמה שומרת חשמל. ב-A810S יש סופר-קבל שלפי 70mai עומד בחום של עד 85 מעלות, במקום סוללת הליתיום של 500mAh שהייתה ב-A810 הקודמת [2]. גם ב-A210 יש סופר-קבל [4]. בעמוד של ה-M310 Plus 2K לא כתוב מה יש בפנים, אז אם הרכב חונה בחוץ כל הקיץ תשאלו את המוכר. מגן שמש או חניה בצל עוזרים לכל מצלמה.`,
      },
    },
    {
      heading: { en: '2. 70mai M310 Plus 2K: the budget pick', he: '2. 70mai M310 Plus 2K: הבחירה התקציבית' },
      body: {
        en: `It records 2560×1440 at 30 frames per second with a 143° view and an f/1.55 lens, takes microSD cards up to 256 GB and sends clips to your phone over Wi-Fi [3]. There is no screen, so you aim it and watch footage in the 70mai app. The lens rotates 360°, which lets you mount it on the rear windshield instead, though some cars need an extension cable for that [3]. GPS is not in the specification.

It listed at ₪104 (about $31) on November 15, 2026. Buy the 2K by its full name, because 70mai also sells 3K and 4K versions of the M310 Plus.`,
        he: `היא מצלמת ב-2560×1440 וב-30 פריימים לשנייה, עם זווית של 143° ועדשת f/1.55, מקבלת כרטיסי microSD עד 256GB ומעבירה קטעים לטלפון ב-Wi-Fi [3]. אין לה מסך, אז מכוונים אותה וצופים בצילומים דרך האפליקציה של 70mai. העדשה מסתובבת 360°, ואפשר להתקין אותה גם על השמשה האחורית, אבל בחלק מהרכבים צריך לזה כבל מאריך [3]. GPS לא מופיע במפרט.

ב-15 בנובמבר 2026 היא הוצעה ב-104 ש״ח. שימו לב לשם המלא, 2K, כי 70mai מוכרת גם גרסאות 3K ו-4K של ה-M310 Plus.`,
      },
    },
    {
      heading: { en: '3. 70mai A210: GPS, and a rear camera when you want one', he: '3. 70mai A210: GPS, ומצלמה אחורית כשתרצו' },
      body: {
        en: `The A210 films 1080p with a 132° view, at 60 frames per second, or at 30 with HDR switched on for tunnels and low sun. It has GPS, Wi-Fi 6 and a small 1.9 inch screen [4]. The RC21 rear camera is sold separately [4], so you can start with the front and add the back later. After a collision it keeps up to 190 seconds from before the impact and 30 seconds after it [4].

GPS is the reason to choose it over the cheaper camera: it ties a clip to a place and a speed, and without it the video shows only what the lens saw. The A210 listed at ₪146-150 (about $44) on November 15, 2026.`,
        he: `ה-A210 מצלמת ב-1080p בזווית של 132°, ב-60 פריימים לשנייה, או ב-30 כשמפעילים HDR למנהרות ולשמש נמוכה. יש בה GPS, Wi-Fi 6 ומסך קטן של 1.9 אינץ' [4]. המצלמה האחורית RC21 נמכרת בנפרד [4], כך שאפשר להתחיל מקדימה ולהוסיף אותה אחר כך. אחרי התנגשות נשמרות עד 190 שניות מלפני המכה ועוד 30 שניות אחריה [4].

ה-GPS הוא הסיבה לבחור בה ולא בזולה יותר: הוא מחבר את הקטע למקום ולמהירות, ובלעדיו יש לכם רק את מה שהעדשה ראתה. ב-15 בנובמבר 2026 היא הוצעה ב-146-150 ש״ח.`,
      },
    },
    {
      heading: { en: '4. 70mai A810S: 4K front and a rear camera', he: '4. 70mai A810S: 4K מקדימה ומצלמה אחורית' },
      body: {
        en: `The front camera records 3840×2160 on a Sony STARVIS 2 IMX678 sensor. The matching RC24 rear camera records 1080p with HDR at 30 frames per second. You also get GPS, Wi-Fi 6, a 3 inch screen, up to 3 minutes saved from before a collision and cards up to 512 GB [2]. The extra pixels earn their price when you need to read a plate further up the road.

The front-and-rear set listed at ₪350 (about $105) on November 15, 2026. Check that the listing says A810S and not A810, which is the older model with the lithium battery, and that the rear camera is in the box. 70mai runs an official store on AliExpress, and that is the safest seller to choose.`,
        he: `המצלמה הקדמית מצלמת ב-3840×2160 על חיישן Sony STARVIS 2 IMX678. המצלמה האחורית שלה, RC24, מצלמת ב-1080p עם HDR וב-30 פריימים לשנייה. יש גם GPS, Wi-Fi 6, מסך של 3 אינץ', שמירה של עד 3 דקות מלפני התנגשות וכרטיסים עד 512GB [2]. הפיקסלים הנוספים מצדיקים את המחיר כשצריך לקרוא לוחית רישוי רחוקה.

ב-15 בנובמבר 2026 הסט עם שתי המצלמות הוצע ב-350 ש״ח, מעל רף הפטור של ${DUTY_FREE_THRESHOLD_USD}$, כך שמתווסף מע״מ של ${VAT_PCT}%. תוודאו שכתוב במודעה A810S ולא A810, הדגם הקודם עם סוללת הליתיום, ושהמצלמה האחורית כלולה בקופסה. ל-70mai יש חנות רשמית באליאקספרס, ושם הכי בטוח לקנות.`,
      },
    },
    {
      heading: { en: '5. Parking mode and the memory card', he: '5. מצב חניה וכרטיס הזיכרון' },
      body: {
        en: `A camera that runs only with the engine misses the scratch in the car park. Parking mode on both the A210 and the A810S needs a 70mai hardwire kit, sold separately [2][4]. The UP06 kit connects to the fuse box and switches the camera off when a 12 V battery stays below 11.8, 12.1 or 12.4 V for 3 minutes; you choose the level [5]. 70mai also makes a kit that plugs into the car's OBD port, with four voltage and six time settings, so nobody touches the fuses [6]. That one listed at ₪63 on November 15, 2026.

Constant rewriting wears out ordinary memory cards, so get one sold for dash cams. Size buys lifespan as well as hours: SanDisk rates its dash cam card at 5,000 hours of Full HD recording for 64 GB and 20,000 hours for 256 GB, and less for 4K [7]. Play back a clip every month or so, because a dead card gives little warning.`,
        he: `מצלמה שעובדת רק כשהרכב מונע מפספסת את השריטה בחניון. מצב חניה ב-A210 וב-A810S דורש ערכת חיבור קבוע (Hardwire Kit) של 70mai, שנמכרת בנפרד [2][4]. ערכת UP06 מתחברת לתיבת הנתיכים ומכבה את המצלמה כשמצבר של 12V נשאר 3 דקות מתחת ל-11.8, 12.1 או 12.4 וולט, לפי מה שבחרתם [5]. יש גם ערכה שמתחברת לשקע ה-OBD של הרכב, עם ארבע רמות מתח ושש הגדרות זמן, ואז לא נוגעים בנתיכים [6]. היא הוצעה ב-63 ש״ח ב-15 בנובמבר 2026.

כתיבה בלי הפסקה שוחקת כרטיסי זיכרון רגילים, ולכן קונים כרטיס שמיועד למצלמות רכב. כרטיס גדול יותר גם מחזיק יותר: SanDisk מדרגת את הכרטיס שלה למצלמות רכב ב-5,000 שעות הקלטה ב-Full HD לגרסת 64GB וב-20,000 שעות ל-256GB, ופחות מזה ב-4K [7]. פעם בחודש תפתחו קטע ותראו שהוא נשמר, כי כרטיס שמת לא תמיד מודיע.`,
      },
    },
    {
      heading: { en: '6. Privacy: record, but think before you post', he: '6. פרטיות: לצלם כן, לפרסם בזהירות' },
      body: {
        en: `Rules differ by country, so check yours before you fit a camera, and again before you drive abroad. Ireland's data protection regulator has published guidance for drivers that shows how European privacy law (GDPR) is read. Putting footage on a public social media page does not count as personal use. Professional drivers, taxis and delivery companies cannot rely on the personal-use exemption at all. Recording sound inside the car needs a very strong justification, and footage should be deleted routinely instead of kept forever [8].

In practice: switch the microphone off unless you need it, let loop recording overwrite old drives, save the clip if something happens, and give it to the police or your insurer instead of posting it.`,
        he: `הכללים משתנים ממדינה למדינה, אז כדאי לבדוק מה נהוג אצלכם וגם לפני נסיעה עם הרכב לחו״ל. רשות הגנת המידע של אירלנד פרסמה הנחיות לנהגים, ומהן אפשר להבין איך קוראים את חוק הפרטיות האירופי (GDPR). העלאת סרטון לעמוד ציבורי ברשת חברתית לא נחשבת לשימוש אישי. נהגים מקצועיים, מוניות וחברות שליחויות לא נהנים מהפטור לשימוש אישי בכלל. להקלטת קול בתוך הרכב צריך הצדקה חזקה מאוד, וצילומים אמורים להימחק באופן שוטף ולא להישמר לנצח [8].

בפועל: תכבו את המיקרופון אם אין בו צורך, תנו להקלטה המחזורית לדרוס נסיעות ישנות, ואם קרה משהו תשמרו את הקטע ותעבירו אותו למשטרה או לחברת הביטוח במקום להעלות אותו לרשת.`,
      },
    },
  ],
  faq: [
    {
      q: { en: 'Do I need a 4K dash cam?', he: 'צריך מצלמת רכב 4K?' },
      a: {
        en: 'Not to show what happened in front of you; 1080p and 2K do that. 4K helps with number plates further away. For most drivers GPS and a supercapacitor matter more.',
        he: 'לא כדי להראות מה קרה מולכם, בשביל זה מספיקים 1080p ו-2K. 4K עוזרת עם לוחיות רישוי רחוקות. לרוב הנהגים GPS וסופר-קבל חשובים יותר.',
      },
    },
    {
      q: { en: 'Does the 70mai A210 come with a rear camera?', he: 'ל-70mai A210 יש מצלמה אחורית?' },
      a: {
        en: 'It supports one, but 70mai sells the RC21 rear camera separately. Some listings bundle the two, so read what is in the box.',
        he: 'היא תומכת באחת, אבל 70mai מוכרת את המצלמה האחורית RC21 בנפרד. יש מודעות שמוכרות את שתיהן יחד, אז תקראו מה כלול בקופסה.',
      },
    },
    {
      q: { en: 'Will parking mode drain my car battery?', he: 'מצב חניה ירוקן לי את המצבר?' },
      a: {
        en: 'It can if nothing stops it. Use a hardwire or OBD kit with a low-voltage cut-off, and pick the highest cut-off level if the battery is old or the car stands for days.',
        he: 'הוא יכול, אם שום דבר לא עוצר אותו. קחו ערכה עם ניתוק במתח נמוך, ואם המצבר ישן או שהרכב עומד כמה ימים, בחרו את סף הניתוק הגבוה ביותר.',
      },
    },
    {
      q: { en: 'What size memory card should I buy?', he: 'איזה גודל של כרטיס זיכרון לקנות?' },
      a: {
        en: 'Stay within the camera limit: 256 GB for the M310 Plus 2K and the A210, 512 GB for the A810S. For 4K start at 128 GB, because the files are much larger.',
        he: 'לא עוברים את הגבול של המצלמה: 256GB ב-M310 Plus 2K וב-A210, ו-512GB ב-A810S. ל-4K כדאי להתחיל מ-128GB, כי הקבצים גדולים הרבה יותר.',
      },
    },
  ],
  sources: [
    { title: 'Hot cars can hit deadly temperatures in as little as one hour', publisher: 'Arizona State University', url: 'https://news.asu.edu/20180516-discoveries-asu-study-hot-cars-can-hit-deadly-temperatures-within-one-hour' },
    { title: 'Dash Cam 4K A810S specifications', publisher: '70mai', url: 'https://www.70mai.com/global/a810s/' },
    { title: 'Dash Cam M310 Plus 2K specifications', publisher: '70mai', url: 'https://www.70mai.com/my/m310plus2K/' },
    { title: 'Dash Cam A210 specifications', publisher: '70mai', url: 'https://www.70mai.com/global/a210/' },
    { title: 'Adjustable Hardwire Kit UP06', publisher: '70mai', url: 'https://www.70mai.com/global/up06/' },
    { title: 'OBD parking surveillance cable', publisher: '70mai', url: 'https://www.70mai.com/global/obd/' },
    { title: 'SANDISK Dash Cam Card', publisher: 'SanDisk', url: 'https://www.sandisk.com/products/memory-cards/microsd-cards/sandisk-dash-cam-card' },
    { title: 'Guidance for Drivers on the Use of Dash Cams', publisher: 'Data Protection Commission (Ireland)', url: 'https://www.dataprotection.ie/sites/default/files/uploads/2022-05/Guidance%20for%20Drivers%20on%20the%20use%20of%20Dash%20Cams_May2022_0.pdf' },
  ],
  keywords: ['best dash cam', '70mai dash cam review', '70mai A810S', '70mai M310 Plus', '70mai A210', 'dash cam parking mode', 'מצלמת רכב', 'מצלמת דרך לרכב', 'מצלמת רכב מומלצת'],
  relatedProducts: [
    { name: '70mai M310 Plus 2K', label: { en: '70mai M310 Plus 2K', he: '70mai M310 Plus 2K' }, keyword: '70mai M310 Plus dash cam', minPriceUsd: 15, titleIncludes: ['M310'] },
    { name: '70mai A210 (GPS)', label: { en: '70mai A210 (GPS)', he: '70mai A210 עם GPS' }, keyword: '70mai A210 dash cam', minPriceUsd: 20, titleIncludes: ['A210'] },
    { name: '70mai A810S 4K', label: { en: '70mai A810S 4K', he: '70mai A810S 4K' }, keyword: '70mai A810S 4K dash cam', minPriceUsd: 50, titleIncludes: ['A810S'] },
    { name: '70mai hardwire kit', label: { en: '70mai hardwire kit', he: 'ערכת חיבור קבוע 70mai' }, keyword: '70mai hardwire kit parking', minPriceUsd: 5 },
    { name: 'High-endurance microSD', label: { en: 'High-endurance microSD', he: 'כרטיס microSD עמיד' }, keyword: 'high endurance microSD card dash cam', minPriceUsd: 5 },
  ],
  relatedPosts: ['travel-hacks-gadgets-packing', 'aliexpress-israel-customs-vat'],
  publishDate: '2026-11-15',
  updatedDate: '2026-12-15',
  category: 'buying-guide',
};
