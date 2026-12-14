import type { BlogPost } from '../blog';
import { DUTY_FREE_THRESHOLD_USD, IL_VAT_RATE } from '../landed-cost';

const VAT_PCT = Math.round(IL_VAT_RATE * 100);

export const post: BlogPost = {
  slug: 'mini-projector-buying-guide-hy300',
  title: {
    en: 'Mini Projector Buying Guide: What "4K, 8000 Lumens" Really Means (HY300 and Up)',
    he: 'מקרן ביתי זול: מה באמת מקבלים מ-"4K ו-8000 לומן" (מדריך HY300 ומעלה)',
  },
  metaDesc: {
    en: 'The HY300 Pro is native 720p at 200 ANSI lumens, not 4K. Who it suits, when to pay for native 1080p, how far to place it and what to check before you buy.',
    he: 'ה-HY300 Pro הוא 720p מקורי עם 200 לומן ANSI, לא 4K. למי הוא מתאים, מתי שווה לשלם על 1080p מקורי, באיזה מרחק לשים אותו ומה לבדוק לפני שקונים.',
  },
  intro: {
    en: 'A cheap mini projector is worth buying if you have a dark room and are happy with a picture of 60-80 inches. It will not replace a TV in a bright living room, whatever the title says. One of the best-selling models on AliExpress, the Magcubic HY300 Pro, is sold under titles with "8K" and "8000 lumens" in them. The same titles also say "1280*720P" and "290ANSI", and that second pair is much closer to what arrives. This guide explains which numbers to trust and when to spend more.',
    he: 'מקרן קטן וזול הוא קנייה טובה אם יש לכם חדר חשוך ומספיקה לכם תמונה של 60-80 אינץ\'. הוא לא יחליף טלוויזיה בסלון מואר, לא משנה מה כתוב בכותרת. אחד הדגמים הנמכרים באליאקספרס, Magcubic HY300 Pro, מופיע בכותרות עם "8K" ו-"8000 לומן". באותן כותרות כתוב גם "1280*720P" ו-"290ANSI", והצמד השני קרוב הרבה יותר למה שמגיע בקופסה. המדריך הזה מסביר לאילו מספרים להאמין ומתי שווה להוסיף כסף.',
  },
  sections: [
    {
      heading: { en: '1. Native resolution vs "supports 4K"', he: '1. רזולוציה מקורית מול "תומך 4K"' },
      body: {
        en: `"Supports 4K" or "8K decoding" means the projector accepts a 4K signal and shrinks it to the pixels it really has. What decides sharpness is the native resolution. In Magcubic's own comparison table every model in the HY300 series is native 720p [1], including ones the shop menu describes with "4K".

Native 1080p has two and a quarter times as many pixels as 720p. The maker says the difference shows in sharper text, subtitles and menus [2]. If you watch with subtitles or plan to play games, that is the upgrade to pay for.

Watch the names. The HY320 Pro is 1080p [2], but the similar-sounding HY320 mini is 720p [1]. Find the line that says "native" or "physical" resolution, and ask the seller if there isn't one.`,
        he: `"תומך 4K" או "פענוח 8K" אומר שהמקרן מקבל אות 4K ומקטין אותו לפיקסלים שיש לו באמת. את החדות קובעת הרזולוציה המקורית. בטבלת ההשוואה של Magcubic עצמה כל הדגמים בסדרת HY300 הם 720p מקורי [1], גם כאלה שבתפריט של החנות שלה כתוב לידם "4K".

ב-1080p מקורי יש פי שניים ורבע פיקסלים לעומת 720p. לפי היצרנית רואים את זה בטקסט, בכתוביות ובתפריטים חדים יותר [2]. אם אתם צופים עם כתוביות או מתכננים לשחק, זה השדרוג ששווה לשלם עליו.

שימו לב לשמות. ה-HY320 Pro הוא 1080p [2], אבל ה-HY320 mini, שנשמע כמעט אותו דבר, הוא 720p [1]. חפשו במפרט את הרזולוציה המקורית (באנגלית Native או Physical), ואם היא לא שם תשאלו את המוכר.`,
      },
    },
    {
      heading: { en: '2. Lumens: look for ANSI or ISO', he: '2. לומנים: מחפשים ANSI או ISO' },
      body: {
        en: `A plain "8000 lumens" names no measuring method, so it can't be compared with anything. An ANSI figure is measured: the screen is divided into nine equal parts, and the light readings from all nine are averaged [3]. The newer standard, ISO 21118, also uses nine points but tests a sample of production units instead of a single selected one [4]. Some listings quote "LED lumens", and one projector maker puts those at 2.4 times the ANSI number [3].

Magcubic rates the HY300 Pro at 200 ANSI lumens [1], lower than the 290 in some listings. The HY320 Pro is rated at 400 [2] and the HY350 Max at 600 [1].

For scale, BenQ says most home setups with a 100-120 inch screen do well with 1,500-2,000 lumens in a dark room, and suggests 3,000 or more once there is light around [5]. Nothing in this price range gets close. The way to live with 200 lumens is a smaller picture: a 60 inch image has a quarter of the area of a 120 inch one, so the same light looks four times as strong.`,
        he: `"8000 לומן" בלי שום תוספת לא אומר איך מדדו, ולכן אי אפשר להשוות אותו לכלום. לומן ANSI הוא מספר מדוד: מחלקים את המסך לתשעה חלקים שווים ועושים ממוצע של מדידות האור בכולם [3]. בתקן החדש יותר, ISO 21118, מודדים גם כן בתשע נקודות, אבל על מדגם של מקרנים מפס הייצור ולא על מקרן אחד שנבחר [4]. יש מודעות שכותבות "לומן LED", ולפי אחת מיצרניות המקרנים המספר הזה גדול פי 2.4 מלומן ANSI [3].

Magcubic מדרגת את ה-HY300 Pro ב-200 לומן ANSI [1], פחות מה-290 שכתוב בחלק מהמודעות. ה-HY320 Pro מדורג ב-400 [2] וה-HY350 Max ב-600 [1].

כדי להבין את סדר הגודל: לפי BenQ, ברוב חדרי הקולנוע הביתיים עם מסך של 100-120 אינץ' מספיקים 1,500-2,000 לומן בחושך, וכשיש אור בחדר היא ממליצה על 3,000 ומעלה [5]. שום מקרן בטווח המחירים הזה לא מתקרב לשם. הפתרון הוא תמונה קטנה יותר: השטח של 60 אינץ' הוא רבע מזה של 120 אינץ', ולכן אותו אור נראה חזק פי ארבעה.`,
      },
    },
    {
      heading: { en: '3. Who the HY300 Pro is for', he: '3. למי ה-HY300 Pro מתאים' },
      body: {
        en: `Magcubic aims the HY300 series at dorms and small rooms, recommends 60-80 inches, and says daytime use is limited unless the room is heavily darkened [6]. Taken that way it makes sense: a film in a kids' bedroom, a picture on the ceiling, a show in bed with the lights off. For sport on a sunny afternoon or a family living room, look elsewhere.

Expect small compromises. Focus on the HY300 Pro is manual, so you set it again each time you move it, while the HY300 Max, HY320 Pro and HY350 Max focus by themselves [1][2][6]. The speaker is a single 3 W unit, but Bluetooth audio is supported [1], so a speaker you already own will improve the sound more than anything else.`,
        he: `Magcubic מכוונת את סדרת HY300 למעונות ולחדרים קטנים, ממליצה על 60-80 אינץ', ואומרת שביום השימוש מוגבל אם לא מחשיכים את החדר היטב [6]. לשימוש כזה הוא הגיוני: סרט בחדר הילדים, תמונה על התקרה, סדרה במיטה כשהאור כבוי. לכדורגל בשבת אחר הצהריים או לסלון של כל המשפחה צריך משהו אחר.

יש גם פשרות קטנות. ב-HY300 Pro הפוקוס ידני ומכוונים אותו מחדש בכל פעם שמזיזים, ואילו ה-HY300 Max, ה-HY320 Pro וה-HY350 Max עושים את זה לבד [1][2][6]. הרמקול הוא יחידה אחת של 3W, אבל יש חיבור Bluetooth לשמע [1], ורמקול שכבר יש לכם בבית ישפר את הסאונד יותר מכל דבר אחר.`,
      },
    },
    {
      heading: { en: '4. Netflix and other apps: plan on a stick', he: '4. נטפליקס ואפליקציות: קחו בחשבון סטרימר' },
      body: {
        en: `These projectors run Android, but that is no promise that every app works. Netflix says its app only works on projectors from brands that have partnered with it, and for the rest it suggests connecting a computer or a streaming stick by HDMI [7]. Magcubic was not on the Netflix list of supported projector brands when we read it in December 2026 [7].

The HY300 Pro has one HDMI input [1], and the listing should say whether it has USB. A streaming stick takes up that HDMI input, so a games console would have to swap places with it.`,
        he: `המקרנים האלה מריצים אנדרואיד, אבל זה לא מבטיח שכל אפליקציה תעבוד. לפי נטפליקס, האפליקציה שלה עובדת רק במקרנים של מותגים שיש לה איתם שיתוף פעולה. לכל השאר היא מציעה לחבר מחשב או סטרימר ב-HDMI [7]. כשקראנו את רשימת המותגים הנתמכים של נטפליקס בדצמבר 2026, Magcubic לא הופיעה בה [7].

ב-HY300 Pro יש כניסת HDMI אחת [1], ואת חיבור ה-USB כדאי לוודא במודעה. סטרימר תופס את ה-HDMI היחיד, אז אם יש לכם גם קונסולה תצטרכו להחליף ביניהם.`,
      },
    },
    {
      heading: { en: '5. Where to put it, and on what', he: '5. איפה לשים אותו ועל מה להקרין' },
      body: {
        en: `Measure the room first. The HY300 Pro has a throw ratio of 0.8:1 and works from 0.6 to 2.5 m [1], which means the distance to the wall is 0.8 times the width of the picture. A 60 inch image needs about 1.1 m (3.5 ft) and an 80 inch one about 1.4 m (4.7 ft). Set it square to the wall if you can: correcting a tilted picture in software uses up some of the few pixels you have.

With this little light the surface matters. A smooth matte white wall works. Texture and colour show through the picture and dim it. A plain folding screen is a cheap fix for a bad wall, and curtains help more than either.`,
        he: `קודם כול מודדים את החדר. יחס ההקרנה של ה-HY300 Pro הוא 0.8:1 והוא עובד ממרחק של 0.6 עד 2.5 מטר [1], כלומר המרחק מהקיר הוא 0.8 מרוחב התמונה. לתמונה של 60 אינץ' צריך בערך 1.1 מטר, ול-80 אינץ' בערך 1.4 מטר. אם אפשר, שימו אותו ישר מול הקיר: תיקון של תמונה עקומה בתוכנה בא על חשבון הפיקסלים, שגם ככה אין הרבה מהם.

כשיש כל כך מעט אור, גם הקיר משפיע. קיר חלק בלבן מט עובד טוב. שפריץ או צבע נראים דרך התמונה ומחשיכים אותה. מסך מתקפל פשוט הוא פתרון זול לקיר לא מתאים, ווילונות טובים יעזרו יותר משניהם.`,
      },
    },
    {
      heading: { en: 'What it costs', he: 'כמה זה עולה' },
      body: {
        en: "On November 15, 2026, the HY300 Pro listed at ₪171-220 from the Magcubic Flagship Store shipped to Israel, and at $47-67 across the top listings in the US. The native 1080p models with autofocus we found started near ₪700 (about $210) and came from stores with little or no sales history, so check the seller before paying that much. The cards below show the current price for your region.",
        he: `ב-15 בנובמבר 2026 ה-HY300 Pro הוצע ב-171-220 ש״ח בחנות Magcubic Flagship עם משלוח לישראל, מתחת לרף הפטור ממע״מ של ${DUTY_FREE_THRESHOLD_USD}$. הדגמים עם 1080p מקורי ופוקוס אוטומטי שמצאנו התחילו בסביבות 700 ש״ח. זה כבר מעל הרף, כך שמתווסף מע״מ של ${VAT_PCT}%, והם נמכרו בחנויות עם מעט מכירות או בלי מכירות בכלל. לפני שמשלמים סכום כזה, תבדקו את המוכר. בכרטיסים כאן מופיע המחיר הנוכחי.`,
      },
    },
  ],
  faq: [
    {
      q: { en: 'Is the HY300 Pro really 4K?', he: 'ה-HY300 Pro באמת 4K?' },
      a: {
        en: 'No. It accepts a 4K signal, but its native resolution is 1280×720 (720p), and that is how Magcubic lists it in its own comparison.',
        he: 'לא. הוא מקבל אות 4K, אבל הרזולוציה המקורית שלו היא 1280×720, כלומר 720p. ככה הוא מופיע גם בהשוואה של Magcubic.',
      },
    },
    {
      q: { en: 'Can I watch a mini projector in daylight?', he: 'אפשר לצפות במקרן קטן באור יום?' },
      a: {
        en: 'Not comfortably. At 200 ANSI lumens you need a dark room. Models with 400-600 are brighter but still far from the 3,000 lumens or so suggested for a room with light in it.',
        he: 'לא בנוחות. עם 200 לומן ANSI צריך חדר חשוך. דגמים של 400-600 בהירים יותר, אבל עדיין רחוקים מה-3,000 לומן בערך שממליצים עליהם לחדר מואר.',
      },
    },
    {
      q: { en: 'How big a picture can the HY300 Pro make?', he: 'כמה גדולה התמונה של ה-HY300 Pro?' },
      a: {
        en: 'The specification says 25-110 inches, and Magcubic recommends 60-80 for the series. Bigger is possible, but the picture gets dimmer and softer as it grows.',
        he: 'במפרט כתוב 25-110 אינץ\', ו-Magcubic ממליצה על 60-80 לסדרה הזאת. אפשר גם יותר, אבל ככל שהתמונה גדלה היא נהיית חשוכה ורכה יותר.',
      },
    },
    {
      q: { en: 'Does it play Netflix?', he: 'יש בו נטפליקס?' },
      a: {
        en: 'Do not count on the built-in app. Netflix only supports projectors from partner brands, so the reliable route is a streaming stick in the HDMI port.',
        he: 'לא כדאי לבנות על האפליקציה המובנית. נטפליקס תומכת רק במקרנים של מותגים שותפים, והדרך הבטוחה היא סטרימר בכניסת ה-HDMI.',
      },
    },
  ],
  sources: [
    { title: 'Compare Magcubic projectors', publisher: 'Magcubic', url: 'https://www.magcubic.com/pages/compare-magcubic-projectors' },
    { title: "Magcubic HY320Pro vs HY300 Pro: What's New in the Latest Upgrade?", publisher: 'Magcubic', url: 'https://www.magcubic.com/blogs/about-projector/magcubic-hy320pro-vs-hy300-pro-whats-new-in-the-latest-upgrade' },
    { title: 'Understanding the Difference Between ANSI and LED Lumens', publisher: 'BenQ', url: 'https://www.benq.com/en-us/business/resource/trends/difference-between-ansi-and-led-lumens.html' },
    { title: 'True Lumens: ISO vs ANSI lumens', publisher: 'Epson', url: 'https://www.epson.co.th/truelumens' },
    { title: 'How to Choose the Right Projector Brightness and Lumens for Your Room', publisher: 'BenQ', url: 'https://www.benq.com/en-us/knowledge-center/knowledge/projector-brightness-lumens.html' },
    { title: 'HY300 vs HY320Mini vs HY350 Max', publisher: 'Magcubic', url: 'https://www.magcubic.com/blogs/about-projector/hy300-vs-hy320mini-vs-hy350-max-which-magcubic-projector-should-you-buy-in-2026' },
    { title: 'How to watch Netflix on your projector', publisher: 'Netflix Help Center', url: 'https://help.netflix.com/en/node/360036298050660' },
  ],
  keywords: ['mini projector', 'HY300 projector review', 'cheap projector buying guide', 'ANSI lumens explained', 'מקרן', 'מקרן ביתי', 'מקרן זול', 'מקרן HY300'],
  relatedProducts: [
    { name: 'HY300 Pro (720p)', label: { en: 'HY300 Pro (720p)', he: 'HY300 Pro (720p)' }, keyword: 'HY300 Pro projector', minPriceUsd: 30, titleIncludes: ['HY300'] },
    { name: 'Native 1080p, autofocus', label: { en: 'Native 1080p, autofocus', he: '1080p מקורי, פוקוס אוטומטי' }, keyword: 'projector native 1080P autofocus', minPriceUsd: 90, maxPriceUsd: 250, titleIncludes: ['1080p'], titleExcludes: ['hy300', 'screen', 'bag', 'stand', 'remote'] },
    { name: 'Projector screen', label: { en: 'Projector screen', he: 'מסך הקרנה' }, keyword: 'projector screen 100 inch foldable', minPriceUsd: 5, titleIncludes: ['projector screen', 'projection screen'] },
    { name: 'Projector stand', label: { en: 'Projector stand', he: 'מעמד למקרן' }, keyword: 'projector stand tripod adjustable', minPriceUsd: 5, titleIncludes: ['projector', 'מקרן'] },
  ],
  relatedPosts: ['budget-streaming-setup-guide', 'smart-home-beginners-guide'],
  publishDate: '2026-11-15',
  updatedDate: '2026-12-15',
  category: 'buying-guide',
};
