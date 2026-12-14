import type { BlogPost } from '../blog';

export const post: BlogPost = {
  slug: 'budget-streaming-setup-guide',
  title: {
    en: 'Budget Streaming Setup: What to Buy First for Twitch and YouTube',
    he: 'עמדת סטרימינג בתקציב קטן: מה לקנות קודם ל-Twitch ול-YouTube',
  },
  metaDesc: {
    en: 'Start with a microphone and a light, and use your phone as the camera. What to check on cheap mics, webcams and capture cards, and the upload speed you need.',
    he: 'מתחילים ממיקרופון ותאורה, והטלפון יכול להיות המצלמה. מה לבדוק במיקרופון, במצלמת רשת ובכרטיס לכידה זולים, ואיזו מהירות העלאה צריך לשידור.',
  },
  intro: {
    en: "Buy the microphone first and a light second, and use the phone you already own as the camera. That order fits a budget of about $100 or less, because the software is free and a PC streamer needs no capture card. Before you order anything, check your upload speed: a weak connection spoils a stream in a way no microphone can fix. The rest of this guide goes through each part in buying order, with what to look for on the listing.",
    he: 'קונים קודם מיקרופון, אחריו תאורה, ובתור מצלמה משתמשים בטלפון שכבר יש לכם. הסדר הזה מתאים לתקציב של עד 100$ בערך, כי התוכנה חינמית, ומי שמשדר משחקים מהמחשב לא צריך כרטיס לכידה. לפני שמזמינים משהו, בדקו את מהירות ההעלאה בבית. חיבור חלש הורס שידור, ושום מיקרופון לא יתקן את זה. בהמשך נעבור על הציוד לפי סדר הקנייה, ועל מה שכדאי לחפש במודעה.',
  },
  sections: [
    {
      heading: { en: 'Check your upload speed before you shop', he: 'לפני הקניות: מהירות ההעלאה' },
      body: {
        en: `Run a speed test and look at upload, not download. NVIDIA's streaming guide suggests using about 75% of your upload speed for the stream, since the game and voice chat need some too. It also notes that Twitch currently caps the bitrate at 6,000 kbps. [1]

For the common H.264 format, YouTube sets a minimum of 3 Mbps for 720p at 30 frames per second and 5 Mbps for 1080p at 30, and recommends more: 8 and 14 Mbps. [2] With an upload of 5 Mbps, stream at 720p and don't buy a camera for 1080p yet. NVIDIA gives the same advice for fast games, where a lower resolution looks less blocky at the same bitrate. [1]

Use a network cable if you can. It's the cheapest upgrade on this page if your Wi-Fi drops out.`,
        he: `עשו בדיקת מהירות והסתכלו על ההעלאה, לא על ההורדה. במדריך השידור של NVIDIA ממליצים להקדיש לשידור בערך 75% ממהירות ההעלאה, כי גם המשחק והשיחה הקולית צריכים חלק ממנה. כתוב שם גם ש-Twitch מגבילה כרגע את קצב הנתונים ל-6,000kbps. [1]

בפורמט הנפוץ H.264, המינימום של YouTube הוא 3Mbps ל-720p ב-30 פריימים לשנייה ו-5Mbps ל-1080p ב-30 פריימים. ההמלצה שלהם גבוהה יותר, 8 ו-14Mbps. [2] אם יש לכם 5Mbps בהעלאה, שדרו ב-720p ואל תקנו עדיין מצלמה בשביל 1080p. גם NVIDIA ממליצה להוריד רזולוציה במשחקים מהירים, כי באותו קצב נתונים התמונה פחות מתפרקת לריבועים. [1]

אם אפשר, התחברו בכבל רשת. כשה-Wi-Fi מתנתק, זה השדרוג הכי זול בעמוד הזה.`,
      },
    },
    {
      heading: { en: 'First purchase: the microphone', he: 'קנייה ראשונה: מיקרופון' },
      body: {
        en: `Most cheap USB microphones are condensers. They sound crisp, but Shure warns that at home a condenser can pick up too much hiss from air vents and noise from the lips and tongue, which a dynamic microphone tends to mask. It recommends a cardioid pattern, which is less sensitive to sound from the sides and the back, and a distance of 2 to 12 inches (5 to 30 cm) from your mouth. [3]

So for an ordinary bedroom with a fan and a loud keyboard, look for "dynamic", "cardioid" and "USB" in the listing. If you already have a condenser, bring it closer to your mouth and turn the gain down before you replace it.

A boom arm is worth more than a nicer microphone, since it puts the mic close to you and off the desk that your keyboard shakes. A foam cover or pop filter softens hard P and B sounds. Ignore sample rates such as 192 kHz on a budget listing, because the stream is compressed anyway.`,
        he: `רוב מיקרופוני ה-USB הזולים הם מסוג קונדנסר. הם נשמעים חדים, אבל Shure מזהירה שבבית הם עלולים לקלוט יותר מדי רחש ממזגן ומפתחי אוורור ורעשים של השפתיים והלשון, ומיקרופון דינמי נוטה להסתיר אותם. היא ממליצה על קליטה בתבנית cardioid, שפחות רגישה לצלילים מהצדדים ומאחור, ועל מרחק של 5 עד 30 ס״מ מהפה. [3]

לכן בחדר רגיל עם מזגן ומקלדת רועשת חפשו במודעה dynamic, cardioid ו-USB. אם כבר יש לכם קונדנסר, קרבו אותו לפה והורידו את ההגברה לפני שאתם מחליפים אותו.

זרוע למיקרופון שווה יותר ממיקרופון קצת יותר טוב. היא מקרבת אותו אליכם ומרחיקה אותו מהשולחן שהמקלדת מרעידה. ספוג או פילטר פופ מרככים אותיות כמו פ׳ וב׳. ממספרים כמו 192kHz במודעה זולה אפשר להתעלם, השידור ממילא נדחס.`,
      },
    },
    {
      heading: { en: 'Second purchase: light', he: 'קנייה שנייה: תאורה' },
      body: {
        en: `Small camera sensors struggle in a dark room. The grain you see in a webcam picture is the visual noise of low light, which NVIDIA's own software tries to clean up afterwards. [1] A lamp solves it at the source.

A ring light or a small LED panel will do. Look for adjustable brightness and colour temperature, a stand tall enough to reach eye level when you're seated, and USB power that your computer or a phone charger can supply. Put it slightly to one side and above your eyes. If you wear glasses, a ring light straight ahead shows up as two circles in the lenses, and a panel off to the side avoids that.

Turn off the ceiling light behind you first. It costs nothing.`,
        he: `חיישנים קטנים של מצלמות מתקשים בחדר חשוך. הגרעיניות שרואים במצלמת רשת היא רעש של תאורה חלשה, והתוכנה של NVIDIA מנסה לנקות אותו בדיעבד. [1] מנורה פותרת את הבעיה מההתחלה.

רינג לייט או פאנל LED קטן מספיקים. חפשו עוצמה וגוון אור מתכווננים, מעמד שמגיע לגובה העיניים כשאתם יושבים, והזנה מ-USB שהמחשב או מטען של טלפון יכולים לספק. מציבים את האור קצת מהצד ומעל לגובה העיניים. אם אתם עם משקפיים, רינג לייט שעומד ישר מולכם ישתקף בעדשות כשני עיגולים, ופאנל מהצד לא יעשה את זה.

ועוד לפני הכול, כבו את מנורת התקרה שמאחוריכם. זה בחינם.`,
      },
    },
    {
      heading: { en: 'The camera: try your phone before a webcam', he: 'המצלמה: לפני מצלמת רשת, נסו את הטלפון' },
      body: {
        en: `An iPhone XR or later running iOS 16 can serve as a webcam for a Mac with macOS Ventura or later, by cable or wirelessly, with no extra app. [4] A Pixel phone can do it on almost any computer: connect a USB cable that carries data, tap the USB notification and choose Webcam. The phone keeps charging while it works. [5] Other recent Android phones may have the same option in the USB menu, so look there before installing an app.

All you need to buy is a phone mount that holds it at eye level. If you want a separate webcam so your phone stays free, look for real 1080p at 30 frames per second and autofocus. Words like "interpolated", or "4K" on a very cheap model, usually mean a smaller picture stretched to size.`,
        he: `אייפון XR ומעלה עם iOS 16 יכול לשמש מצלמת רשת למחשב Mac עם macOS Ventura ומעלה, בכבל או אלחוטית, בלי אפליקציה נוספת. [4] טלפון Pixel יכול לעשות את זה כמעט בכל מחשב: מחברים כבל USB שמעביר נתונים, לוחצים על התראת ה-USB ובוחרים Webcam. הטלפון ממשיך להיטען בזמן העבודה. [5] גם בטלפוני אנדרואיד חדשים אחרים ייתכן שיש אפשרות כזאת בתפריט ה-USB, אז בדקו שם לפני שמתקינים אפליקציה.

כל מה שצריך לקנות הוא מעמד שמחזיק את הטלפון בגובה העיניים. אם אתם רוצים מצלמה נפרדת כדי שהטלפון יישאר פנוי, חפשו 1080p אמיתי ב-30 פריימים לשנייה ופוקוס אוטומטי. המילה interpolated, או 4K בדגם זול מאוד, אומרות בדרך כלל שמתחו תמונה קטנה.`,
      },
    },
    {
      heading: { en: 'Capture card: only for consoles', he: 'כרטיס לכידה: רק לקונסולות' },
      body: {
        en: `If the game runs on your PC, skip this. OBS Studio, which is free and open source, records the screen directly. [6] A console can also stream by itself, so you need a card only if you want your own layout, overlays or a better camera on top of the game.

On a listing, separate two numbers: the resolution passed through to your TV and the resolution captured. Many cheap cards say "4K" for the first and record 1080p at 30. Look for a USB 3.0 connection, a stated capture rate of 1080p at 60, and an HDMI output, so you can play on the TV without the delay of the computer picture.

A black screen on a PS5 is usually a setting. The console turns on HDCP copy protection by default, and Elgato explains that the card shows black until you switch it off in the HDMI menu. Apps such as Netflix turn it back on. [7]`,
        he: `אם המשחק רץ על המחשב, דלגו על זה. OBS Studio, תוכנה חינמית בקוד פתוח, מקליטה את המסך ישירות. [6] גם קונסולה יכולה לשדר לבד, אז כרטיס צריך רק מי שרוצה עיצוב משלו, שכבות גרפיות או מצלמה טובה יותר מעל המשחק.

במודעה יש שני מספרים שונים: הרזולוציה שעוברת לטלוויזיה והרזולוציה שנלכדת. בהרבה כרטיסים זולים ה-4K הוא הראשון, וההקלטה היא 1080p ב-30 פריימים. חפשו חיבור USB 3.0, לכידה של 1080p ב-60 פריימים ויציאת HDMI, כדי לשחק על הטלוויזיה בלי ההשהיה של התמונה במחשב.

מסך שחור ב-PS5 הוא בדרך כלל עניין של הגדרה. הקונסולה מפעילה כברירת מחדל הגנת העתקה בשם HDCP, ו-Elgato מסבירה שהכרטיס יציג מסך שחור עד שמכבים אותה בתפריט ה-HDMI. אפליקציות כמו Netflix מפעילות אותה שוב. [7]`,
      },
    },
    {
      heading: { en: 'What can stop the stream', he: 'מה יכול לעצור את השידור' },
      body: {
        en: `Music is the common one. YouTube scans every live stream for content that belongs to someone else, can replace yours with a placeholder image, and may end the broadcast if the content stays. [8] Use music you have a licence for, and turn off the radio in games that play real songs.

Check that your PC can play and encode at once. Recent NVIDIA GeForce RTX cards have a separate encoder for this, so streaming doesn't load the rest of the card or the processor. [1] On other machines, make a ten-minute private recording in OBS while you play. If it stutters, lower the resolution before you buy hardware.`,
        he: `הסיבה הנפוצה היא מוזיקה. YouTube סורקת כל שידור חי ומחפשת תוכן ששייך לאחרים, יכולה להחליף את השידור בתמונה קבועה, ואם התוכן נשאר היא עשויה גם לסיים אותו. [8] השתמשו במוזיקה שיש לכם רישיון אליה, וכבו את הרדיו במשחקים עם שירים אמיתיים.

בדקו שהמחשב מצליח לשחק ולקודד בו זמנית. בכרטיסי GeForce RTX של NVIDIA יש מקודד נפרד לזה, כך שהשידור לא מעמיס על שאר הכרטיס או על המעבד. [1] במחשבים אחרים, הקליטו ב-OBS עשר דקות לעצמכם תוך כדי משחק. אם התמונה נתקעת, הורידו רזולוציה לפני שאתם קונים חומרה.`,
      },
    },
  ],
  faq: [
    {
      q: { en: 'Can I start with only a laptop?', he: 'אפשר להתחיל רק עם מחשב נייד?' },
      a: {
        en: 'Yes. Install OBS Studio, use the built-in camera and plug in the wired headset you already have. Stream a few times before buying, and you will know whether sound, light or picture bothers you most.',
        he: 'כן. מתקינים OBS Studio, משתמשים במצלמה המובנית ומחברים את האוזניות החוטיות שכבר יש לכם. שדרו כמה פעמים לפני הקנייה, ותדעו מה הכי מפריע לכם: הקול, האור או התמונה.',
      },
    },
    {
      q: { en: 'What upload speed do I need for 1080p?', he: 'איזו מהירות העלאה צריך ל-1080p?' },
      a: {
        en: 'About 8 to 10 Mbps of steady upload is a sensible floor for 1080p on Twitch or YouTube, so the stream can use 6 Mbps or more and leave room for the game. Below that, 720p looks cleaner.',
        he: 'העלאה יציבה של 8 עד 10Mbps היא מינימום סביר ל-1080p ב-Twitch או ב-YouTube. כך השידור יכול לקחת 6Mbps ויותר, ונשאר מקום למשחק. מתחת לזה, 720p ייראה נקי יותר.',
      },
    },
    {
      q: { en: 'Do I need a stream deck?', he: 'צריך Stream Deck?' },
      a: {
        en: 'No. OBS lets you set keyboard shortcuts for changing scenes and muting. A small programmable keypad is a nice later purchase if you run out of keys during a game.',
        he: 'לא. ב-OBS אפשר לקבוע קיצורי מקלדת להחלפת סצנות ולהשתקה. מקלדת קטנה לתכנות היא קנייה נחמדה להמשך, אם נגמרים לכם המקשים באמצע משחק.',
      },
    },
    {
      q: { en: 'Is there an age limit for going live?', he: 'יש הגבלת גיל לשידור חי?' },
      a: {
        en: 'On YouTube you must be at least 16 to stream live, the channel has to be verified, and it must have had no live streaming restrictions in the past 90 days. Do the verification a few days before your first stream and not on the same evening.',
        he: 'ב-YouTube צריך להיות לפחות בני 16 כדי לשדר בשידור חי, הערוץ צריך להיות מאומת, ואסור שיהיו עליו הגבלות על שידור חי ב-90 הימים האחרונים. עשו את האימות כמה ימים לפני השידור הראשון ולא באותו ערב.',
      },
    },
  ],
  keywords: ['budget streaming setup', 'streaming setup under 100', 'twitch streaming gear', 'start streaming cheap', 'budget microphone streaming', 'phone as webcam for streaming', 'עמדת סטרימינג', 'ציוד סטרימינג למתחילים', 'מיקרופון לסטרימינג'],
  relatedProducts: [
    { name: 'USB Microphone', label: { en: 'Dynamic USB microphone', he: 'מיקרופון USB דינמי' }, keyword: 'usb dynamic microphone', minPriceUsd: 15, titleIncludes: ['dynamic mic', 'dynamic usb', 'dynamic gaming mic', 'dynamic recording'], titleExcludes: ['foam', 'windscreen', 'shock mount', 'karaoke', 'handheld', 'wireless'] },
    { name: 'Microphone arm', label: { en: 'Microphone arm', he: 'זרוע למיקרופון' }, keyword: 'microphone boom arm desk stand', minPriceUsd: 8, titleIncludes: ['boom arm', 'mic arm', 'microphone arm', 'microphone stand', 'suspension'], titleExcludes: ['clip', 'adapter', 'floor', 'condenser', 'windscreen'] },
    { name: 'Ring Light', label: { en: 'Ring light with stand', he: 'רינג לייט עם מעמד' }, keyword: 'ring light with tripod 10 inch', minPriceUsd: 7, titleIncludes: ['ring light'], titleExcludes: ['car', 'phone clip', 'bulb', 'doorbell', 'microscope', 'clip on', 'selfie stick'] },
    { name: 'Phone mount', label: { en: 'Desk mount for a phone', he: 'מעמד שולחני לטלפון' }, keyword: 'phone holder desk arm clamp overhead', minPriceUsd: 4, titleIncludes: ['phone holder', 'phone mount', 'phone stand', 'mobile phone holder', 'overhead'], titleExcludes: ['car ', 'bike', 'bicycle', 'motorcycle', 'magsafe', 'ring holder', 'finger', 'waist', 'neck', 'bed'] },
    { name: 'Webcam 1080p', label: { en: '1080p webcam', he: 'מצלמת רשת 1080p' }, keyword: '1080p webcam autofocus', minPriceUsd: 10, titleIncludes: ['webcam', 'web camera', 'web cam'], titleExcludes: ['cover', 'tripod only', 'mount', 'ip camera'] },
    { name: 'Capture Card', label: { en: 'Capture card, for consoles', he: 'כרטיס לכידה לקונסולה' }, keyword: 'hdmi video capture card usb 3.0', minPriceUsd: 8, titleIncludes: ['capture card', 'video capture'], titleExcludes: ['vhs', 'av to usb', 'cable only', 'cctv', 'easycap'] },
  ],
  relatedPosts: ['best-usb-podcast-microphone-aliexpress', 'budget-gaming-mouse-keyboard'],
  publishDate: '2026-07-17',
  updatedDate: '2026-12-15',
  category: 'buying-guide',
  sources: [
    { title: 'NVENC OBS Guide', publisher: 'NVIDIA', url: 'https://www.nvidia.com/en-us/geforce/guides/broadcasting-guide/' },
    { title: 'Choose live encoder settings, bitrates and resolutions', publisher: 'YouTube Help', url: 'https://support.google.com/youtube/answer/2853702?hl=en' },
    { title: 'Choosing a Microphone for Podcasting', publisher: 'Shure', url: 'https://www.shure.com/en-US/insights/choosing-a-microphone-for-podcasting' },
    { title: 'Continuity Camera: Use iPhone as a webcam for Mac', publisher: 'Apple', url: 'https://support.apple.com/en-us/102546' },
    { title: 'Use your Pixel phone as a webcam', publisher: 'Google', url: 'https://support.google.com/pixelcamera/answer/14274129?hl=en' },
    { title: 'OBS Studio', publisher: 'OBS Project', url: 'https://obsproject.com/' },
    { title: 'How to Livestream PS5 with OBS Studio', publisher: 'Elgato', url: 'https://www.elgato.com/us/en/explorer/products/capture/how-to-livestream-ps5-with-obs-studio/' },
    { title: 'Copyright issues with live streams', publisher: 'YouTube Help', url: 'https://support.google.com/youtube/answer/3367684?hl=en' },
  ],
};
