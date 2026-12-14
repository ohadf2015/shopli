import type { BlogPost } from '../blog';

export const post: BlogPost = {
  slug: 'budget-gaming-mouse-keyboard',
  title: {
    en: 'Budget Gaming Mouse or Keyboard: Which to Upgrade First',
    he: 'עכבר גיימינג או מקלדת: מה לשדרג קודם בתקציב קטן',
  },
  metaDesc: {
    en: 'Mouse first for shooters, keyboard first if keys go missing. What DPI, polling rate, switches and rollover mean on a cheap listing, with the research behind it.',
    he: 'עכבר קודם למשחקי יריות, מקלדת קודם אם לחיצות נעלמות. מה אומרים DPI, קצב דגימה, סוויצ׳ים ו-rollover במודעה זולה, ומה מראים המחקרים.',
  },
  intro: {
    en: "For shooters, upgrade the mouse first: aiming happens there, and an inexpensive wired gaming mouse already has all the sensor most players need. Upgrade the keyboard first if yours drops key presses when you hold several keys, or if you type all day and play in the evening. Neither one will fix a slow computer or a 60 Hz screen, so check those before you spend anything. Below is what the numbers on a cheap listing mean and which ones you can ignore.",
    he: 'אם אתם משחקים בעיקר משחקי יריות, שדרגו קודם את העכבר. שם קורה הכיוון, וגם לעכבר גיימינג חוטי וזול יש חיישן שמספיק לרוב השחקנים. אם המקלדת שלכם מפספסת לחיצות כשמחזיקים כמה מקשים, או שאתם מקלידים כל היום ומשחקים בערב, התחילו ממנה. אף אחד מהשניים לא יתקן מחשב איטי או מסך של 60Hz, אז בדקו אותם לפני שמוציאים כסף. בהמשך נסביר מה אומרים המספרים במודעה זולה, וממה אפשר להתעלם.',
  },
  sections: [
    {
      heading: { en: 'DPI: you need far less than the listing says', he: 'DPI: צריך הרבה פחות ממה שכתוב במודעה' },
      body: {
        en: `DPI is how finely the mouse reports movement. Cheap listings compete on it because a bigger number is easy to print. In an NVIDIA study of mouse sensitivity in shooters, every player used the same Logitech G203 at 3,200 DPI, and the researchers noted that this was fine enough to move the view pixel by pixel on a Full HD screen at all the sensitivities they tried. [1]

The same study found something more useful. Players did best when a full turn in the game took between 20 and 80 cm of mouse travel, roughly 8 to 31 inches. [1] If your setting is far outside that range, changing it costs nothing and may help more than a new mouse. You'll also need a mouse pad wide enough to make the movement.

For comparison, the G203 itself adjusts from 200 to 8,000 DPI and has six buttons. [2] A listing that promises 25,000 DPI isn't offering you anything you would use.`,
        he: `DPI הוא רמת הפירוט שבה העכבר מדווח על תנועה. המודעות הזולות מתחרות עליו כי קל להדפיס מספר גדול. במחקר של NVIDIA על רגישות עכבר במשחקי יריות כל השחקנים השתמשו באותו עכבר, Logitech G203, על 3,200 DPI. החוקרים ציינו שזה הספיק כדי להזיז את המבט פיקסל אחר פיקסל במסך Full HD, בכל הרגישויות שבדקו. [1]

באותו מחקר יש ממצא שימושי יותר. השחקנים הצליחו הכי טוב כשסיבוב שלם במשחק דרש בין 20 ל-80 ס״מ של תנועת עכבר. [1] אם ההגדרה שלכם רחוקה מהטווח הזה, לשנות אותה לא עולה כלום, ואולי זה יעזור יותר מעכבר חדש. צריך גם משטח רחב מספיק לתנועה כזאת.

לשם השוואה, ב-G203 אפשר לכוון בין 200 ל-8,000 DPI, ויש לו שישה כפתורים. [2] מודעה שמבטיחה 25,000 DPI לא נותנת לכם משהו שתשתמשו בו.`,
      },
    },
    {
      heading: { en: 'Polling rate: look for 1,000 Hz and stop there', he: 'קצב דגימה: 1,000Hz וזהו' },
      body: {
        en: `Polling rate is how often the mouse talks to the computer. At 1,000 Hz it reports every millisecond, and at 8,000 Hz every 0.125 ms. [3] An old office mouse at 125 Hz reports every 8 ms, so moving to 1,000 Hz is the step that counts.

Delay does affect aim. In an NVIDIA experiment using data from over 15,000 players of an aim trainer, people hit over 20% more targets in the easier of two tasks when total system delay was 25 ms than when it was 85 ms. [4] But that is the delay of the whole chain, with the computer and screen included.

A smaller NVIDIA study compared 12 ms with 20 ms. The group as a whole was faster at 12 ms, yet only three of the eight players showed a clear difference of their own. [5] The last fraction of a millisecond is not where a small budget should go.`,
        he: `קצב הדגימה (polling rate) הוא התדירות שבה העכבר מדווח למחשב. ב-1,000Hz הוא מדווח כל אלפית שנייה, וב-8,000Hz כל 0.125 אלפיות. [3] עכבר משרדי ישן של 125Hz מדווח רק כל 8 אלפיות, אז הקפיצה ל-1,000Hz היא זו ששווה משהו.

השהיה באמת פוגעת בכיוון. בניסוי של NVIDIA בתוכנת אימון, עם נתונים של יותר מ-15,000 שחקנים, פגעו במשימה הקלה מבין השתיים ביותר מ-20% יותר מטרות כשההשהיה הכוללת הייתה 25 אלפיות השנייה, לעומת 85. [4] אבל זו ההשהיה של כל השרשרת, כולל המחשב והמסך.

במחקר קטן יותר של NVIDIA השוו 12 אלפיות ל-20. הקבוצה כולה הייתה מהירה יותר ב-12, אבל רק אצל שלושה מתוך שמונה שחקנים נמצא הבדל ברור. [5] על השבריר האחרון של האלפית לא כדאי להוציא תקציב קטן.`,
      },
    },
    {
      heading: { en: 'When the keyboard should come first', he: 'מתי המקלדת קודמת' },
      body: {
        en: `Many basic keyboards can't register certain combinations of three keys. Microsoft's researchers explain that the simplest keyboard design has thousands of three-key combinations that fail, and they have a free online demo that shows which ones fail on yours. Hold A, S, D and W, then press the other keys one at a time. [6]

If sprint, crouch or jump disappears while you are moving, you've found a real fault that a new mouse won't fix. On a listing, look for "N-key rollover" or at least "6-key rollover". "Anti-ghosting" with no number beside it can mean that only a few keys around WASD are covered.

If everything registers, the case for a new keyboard is comfort, sound and how the keys feel. Those are fair reasons to buy one. They just won't improve your aim.`,
        he: `מקלדות בסיסיות רבות לא קולטות צירופים מסוימים של שלושה מקשים. החוקרים של Microsoft מסבירים שבמבנה המקלדת הפשוט ביותר יש אלפי צירופים כאלה שלא עובדים, ויש להם הדגמה חינמית באתר שמראה מה לא נקלט אצלכם. מחזיקים A, S, D ו-W ולוחצים על שאר המקשים אחד אחד. [6]

אם הריצה, ההתכופפות או הקפיצה נעלמות בזמן תנועה, מצאתם תקלה אמיתית שעכבר חדש לא יפתור. במודעה חפשו N-key rollover או לפחות 6-key rollover. המילה anti-ghosting בלי מספר לידה יכולה להתייחס רק לכמה מקשים סביב WASD.

אם הכול נקלט, הסיבות להחליף מקלדת הן נוחות, רעש ותחושת ההקשה. אלה סיבות טובות, הן פשוט לא ישפרו לכם את הכיוון.`,
      },
    },
    {
      heading: { en: 'Choosing switches', he: 'איזה סוויצ׳ים לבחור' },
      body: {
        en: `Most budget boards copy the colour names that Cherry made common. In Cherry's own range, Red is smooth all the way down and needs 45 cN of force, Brown has a small bump you can feel and needs 55, and Blue clicks out loud and needs 60. Cherry suggests Red for fast games, and says Blue isn't a good fit for an open office. [7]

Other makers use the same colours for their own parts, so treat the colour as a description of the feel and check the force on the listing. The word to look for is "mechanical". "Mechanical feel" usually means a rubber dome underneath.

A hot-swap board lets you pull out a switch and replace it without soldering, which is handy when one key fails. A 60% layout leaves more room for the mouse, but drops the arrow keys and the F row. Check too that the layout matches the language you type in.`,
        he: `רוב המקלדות הזולות משתמשות בשמות הצבעים שהתפרסמו בזכות Cherry. אצל Cherry עצמה, Red חלק לכל אורך הלחיצה ודורש כוח של 45cN, ב-Brown מרגישים בליטה קטנה והוא דורש 55, ו-Blue נותן קליק שנשמע בחדר ודורש 60. החברה ממליצה על Red למשחקים מהירים, ואומרת ש-Blue לא מתאים למשרד פתוח. [7]

יצרנים אחרים משתמשים באותם צבעים לחלקים שלהם, אז הצבע מתאר את התחושה, ואת הכוח כדאי לבדוק במודעה. המילה שמחפשים היא mechanical. הניסוח mechanical feel אומר בדרך כלל שמתחת למקש יש כיפת גומי.

במקלדת hot-swap אפשר לשלוף סוויץ׳ ולהחליף אותו בלי הלחמה, וזה נוח כשמקש אחד מתקלקל. פריסת 60% משאירה יותר מקום לעכבר, אבל מוותרת על החיצים ועל שורת ה-F. בדקו בתמונות גם אם יש על המקשים אותיות בעברית, אם אתם צריכים אותן.`,
      },
    },
    {
      heading: { en: 'Comfort and what fails on cheap gear', he: 'נוחות ומה מתקלקל בציוד זול' },
      body: {
        en: `The US workplace safety agency OSHA advises relaxed shoulders, elbows close to the body at about keyboard height, and straight wrists, with the mouse close to the keyboard so you don't keep reaching for it. [8] If your wrist hurts after an hour, fix the chair and desk height first. Pain that doesn't go away is something to take to a doctor, and no mouse is a treatment for it.

On cheap mice, the usual weak points are the main buttons, which start double-clicking, and a stiff cable that drags on the desk. Search the recent reviews for "double click" before you order. On keyboards, search for "key stopped working" and check that the cable comes off, because then a broken cable is a small repair.`,
        he: `הרשות האמריקאית לבטיחות בעבודה, OSHA, ממליצה על כתפיים רפויות, מרפקים קרובים לגוף ובערך בגובה המקלדת, ופרקי ידיים ישרים, כשהעכבר צמוד למקלדת כדי שלא תצטרכו להושיט אליו יד כל הזמן. [8] אם פרק היד כואב אחרי שעה, טפלו קודם בגובה הכיסא והשולחן. עם כאב שלא עובר הולכים לרופא, ועכבר הוא לא טיפול.

בעכברים זולים נחלשים בדרך כלל הכפתורים הראשיים, שמתחילים ללחוץ פעמיים, ומפריע גם כבל קשיח שנגרר על השולחן. לפני שמזמינים, חפשו double click בביקורות האחרונות. במקלדות חפשו מקשים שהפסיקו לעבוד, ובדקו שהכבל מתנתק, כי אז כבל קרוע הוא תיקון קטן.`,
      },
    },
  ],
  faq: [
    {
      q: { en: 'Which matters more for FPS games?', he: 'מה חשוב יותר במשחקי יריות?' },
      a: {
        en: 'The mouse, as long as your keyboard registers every key you hold. Set a comfortable sensitivity and get a large mouse pad before you pay for a more expensive sensor.',
        he: 'העכבר, כל עוד המקלדת קולטת את כל המקשים שאתם מחזיקים. לפני שמשלמים על חיישן יקר יותר, כדאי לכוון רגישות נוחה ולקנות משטח גדול.',
      },
    },
    {
      q: { en: 'Wired or wireless on a small budget?', he: 'חוטי או אלחוטי בתקציב קטן?' },
      a: {
        en: "Wired. There is no battery to charge or wear out, and the money goes into the sensor and buttons. If you want wireless, choose one with its own 2.4 GHz USB receiver for games and keep Bluetooth for office work.",
        he: 'חוטי. אין סוללה להטעין או להחליף, והכסף הולך לחיישן ולכפתורים. אם חשוב לכם אלחוטי, קחו דגם עם מקלט USB משלו ב-2.4GHz למשחקים, ואת ה-Bluetooth תשאירו לעבודה.',
      },
    },
    {
      q: { en: 'Is a mouse and keyboard bundle worth it?', he: 'משתלם לקנות סט של עכבר ומקלדת?' },
      a: {
        en: 'Only if the listing gives real specs for both parts. Many bundles pair a rubber-dome keyboard with a basic mouse and spend the rest on lights. If you need only one of them, buy one good one.',
        he: 'רק אם יש במודעה מפרט אמיתי לשני החלקים. בהרבה סטים מקבלים מקלדת גומי ועכבר בסיסי, והשאר הולך על תאורה. אם אתם צריכים רק אחד מהם, קנו אחד טוב.',
      },
    },
    {
      q: { en: 'Do I need special software?', he: 'צריך להתקין תוכנה?' },
      a: {
        en: 'Often only to change lights or button functions. Prefer a model that saves its settings in its own memory, and download any software from the maker\'s site only.',
        he: 'בדרך כלל רק כדי לשנות תאורה או תפקידי כפתורים. עדיף דגם ששומר את ההגדרות בזיכרון שלו, ואת התוכנה מורידים רק מהאתר של היצרן.',
      },
    },
  ],
  keywords: ['gaming mouse vs keyboard', 'budget gaming setup', 'best cheap gaming mouse', 'best cheap mechanical keyboard', 'gaming mouse dpi explained', 'עכבר גיימינג זול', 'מקלדת מכנית זולה', 'עכבר גיימינג או מקלדת'],
  relatedProducts: [
    { name: 'Gaming Mouse', label: { en: 'Wired gaming mouse', he: 'עכבר גיימינג חוטי' }, keyword: 'wired gaming mouse programmable', minPriceUsd: 6, titleIncludes: ['gaming mouse', 'gamer mouse', 'game mouse'], titleExcludes: ['pad', 'skate', 'grip tape', 'cable for', 'wireless only', 'feet', 'keyboard', 'shell'] },
    { name: 'Mechanical Keyboard', label: { en: 'Hot-swap mechanical keyboard', he: 'מקלדת מכנית hot-swap' }, keyword: 'hot swappable mechanical keyboard wired red switch', minPriceUsd: 15, titleIncludes: ['mechanical keyboard', 'mechanical gaming keyboard', 'gaming mechanical keyboard'], titleExcludes: ['keycap set', 'keycaps set', 'switches set', 'cable for', 'sticker', 'membrane', 'barebone', 'diy kit', 'numpad', 'macro', 'switch tester'] },
    { name: 'Large mouse pad', label: { en: 'Large mouse pad', he: 'משטח עכבר גדול' }, keyword: 'large gaming mouse pad 900x400', minPriceUsd: 3, titleIncludes: ['mouse pad', 'mousepad', 'desk mat', 'mause pad'], titleExcludes: ['wrist', 'gel', 'charging', 'skate'] },
  ],
  relatedPosts: ['budget-streaming-setup-guide', 'standing-desk-setup-ergonomics'],
  publishDate: '2026-07-16',
  updatedDate: '2026-12-15',
  category: 'comparison',
  sources: [
    { title: 'Mouse Sensitivity Effects in First-Person Targeting Tasks', publisher: 'NVIDIA researchers, arXiv', url: 'https://arxiv.org/pdf/2203.12050' },
    { title: 'G203 LIGHTSYNC Gaming Mouse: features and specs', publisher: 'Logitech G', url: 'https://www.logitechg.com/en-us/shop/p/g203-lightsync-rgb-gaming-mouse' },
    { title: 'HyperPolling Technology: what polling rate is', publisher: 'Razer', url: 'https://www.razer.com/technology/razer-hyperpolling' },
    { title: 'Improving Player Performance with Low Latency: FPS Aim Trainer Experiments', publisher: 'NVIDIA', url: 'https://developer.nvidia.com/blog/improving-player-performance-with-low-latency-as-evident-from-fps-aim-trainer-experiments/' },
    { title: 'A Case Study of First Person Aiming at Low Latency for Esports', publisher: 'NVIDIA researchers, arXiv', url: 'https://arxiv.org/pdf/2105.10498' },
    { title: 'Keyboard Ghosting Interactive Demonstration', publisher: 'Microsoft Applied Sciences', url: 'https://www.microsoft.com/applied-sciences/projects/anti-ghosting-demo' },
    { title: 'CHERRY MX Switches at a Glance', publisher: 'Cherry', url: 'https://www.cherry.de/en-gb/company/news/cherry-blog/article/cherry-mx-switches-at-a-glance' },
    { title: 'Computer Workstations eTool: Keyboards', publisher: 'OSHA', url: 'https://www.osha.gov/etools/computer-workstations/components/keyboards' },
  ],
};
