import type { SlotRule } from './slot-match';

/** Gift edits are written in English and Hebrew; every other region has no copy to show, so no page. */
export type GiftLang = 'en' | 'he';
export const GIFT_LANGS: GiftLang[] = ['en', 'he'];
export const GIFT_REGIONS = ['il', 'eu', 'us', 'uk'] as const;

export const isGiftLang = (lang: string): lang is GiftLang => (GIFT_LANGS as string[]).includes(lang);

type L = Record<GiftLang, string>;

export interface GiftSlot extends SlotRule {
  key: string;
  keywords: string[];
  caption: L;
  line: L;
  /** What to check on the listing before ordering. */
  tip: L;
}

export interface GiftTheme {
  slug: string;
  glyph: string;
  /** Two colours for the page's hero and tiles. */
  tones: [string, string];
  /** Light text on the tones. */
  title: L;
  metaTitle: L;
  metaDesc: L;
  hub: L;
  h1: L;
  intro: L;
  slots: GiftSlot[];
  /** Highest price a card may show, in each region's currency. */
  priceCap?: Record<string, number>;
}

export const FIDGET_CAP: Record<string, number> = { il: 35, eu: 9, us: 10, uk: 8 };

export const GIFT_THEMES: GiftTheme[] = [
  {
    slug: 'retro-cameras',
    glyph: '📷',
    tones: ['#2b1d3a', '#7a3b52'],
    title: { en: 'Retro and mini cameras', he: 'מצלמות רטרו ומיני' },
    metaTitle: { en: 'Retro and mini digital cameras from AliExpress', he: 'מצלמות רטרו ומצלמות דיגיטליות קטנות מאליאקספרס' },
    metaDesc: {
      en: 'Compact digital cameras, kids cameras and instant-print cameras from AliExpress, with the daily price record on each listing.',
      he: 'מצלמות דיגיטליות קטנות, מצלמות לילדים ומצלמות הדפסה מיידית מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
    },
    hub: { en: 'Pocket cameras for photos without the phone', he: 'מצלמות כיס לתמונות בלי הטלפון' },
    h1: { en: 'A camera that is only a camera', he: 'מצלמה שהיא רק מצלמה' },
    intro: {
      en: 'Small digital cameras and instant printers for kids, teens and anyone who wants pictures without a screen full of notifications.',
      he: 'מצלמות דיגיטליות קטנות ומדפסות תמונה מיידיות לילדים, לנוער ולכל מי שרוצה לצלם בלי מסך מלא התראות.',
    },
    slots: [
      {
        key: 'digital',
        keywords: ['retro digital camera vintage', 'mini digital camera for kids', 'ccd compact camera'],
        match: ['digital camera', 'compact camera', 'retro camera', 'vintage camera', 'kids camera', 'children camera', 'point and shoot', 'ccd camera', 'mini camera'],
        not: ['security', 'cctv', 'ip camera', 'dash', 'car', 'drone', 'action', 'webcam', 'surveillance', 'lens', 'tripod', 'case', 'bag', 'strap', 'cover', 'doorbell', 'wifi', 'spy', 'hidden', 'baby', 'endoscope', 'borescope'],
        caption: { en: 'Digital cameras', he: 'מצלמות דיגיטליות' },
        line: { en: 'Pocket-size cameras with a small screen and a memory card slot.', he: 'מצלמות בגודל כף יד עם מסך קטן וחריץ לכרטיס זיכרון.' },
        tip: { en: 'Check the megapixel figure: many listings state the interpolated number, not the sensor. A memory card is usually sold separately.', he: 'בדקו את מספר המגה-פיקסלים: ברוב המודעות זה המספר המחושב ולא של החיישן. כרטיס זיכרון בדרך כלל נמכר בנפרד.' },
      },
      {
        key: 'instant',
        keywords: ['instant print camera for kids', 'mini instant photo printer', 'thermal print camera'],
        match: ['instant camera', 'instant print', 'print camera', 'photo printer', 'thermal printer'],
        not: ['security', 'cctv', 'drone', 'lens', 'case', 'bag', 'label', 'receipt', 'sticker paper', 'refill'],
        caption: { en: 'Instant-print cameras', he: 'מצלמות הדפסה מיידית' },
        line: { en: 'Take a picture, get a paper print a few seconds later.', he: 'מצלמים ומקבלים הדפסה על נייר כעבור כמה שניות.' },
        tip: { en: 'Thermal paper rolls are a running cost. Check which rolls fit and whether any come in the box.', he: 'גלילי נייר תרמי הם הוצאה שוטפת. בדקו איזה נייר מתאים והאם מגיע גליל בקופסה.' },
      },
      {
        key: 'keepsakes',
        keywords: ['photo album mini pocket', 'instant photo album 3 inch', 'hanging photo frame clips'],
        match: ['photo album', 'photo frame', 'photo holder', 'photo clip', 'picture frame'],
        not: ['wedding dress', 'baby book', 'car', 'digital frame', 'ai'],
        caption: { en: 'Albums and frames', he: 'אלבומים ומסגרות' },
        line: { en: 'A place for the prints, which makes the camera a complete gift.', he: 'מקום להדפסות, ככה המצלמה הופכת למתנה שלמה.' },
        tip: { en: 'Match the sleeve size to the print size in centimetres.', he: 'התאימו את גודל הכיס לגודל ההדפסה בסנטימטרים.' },
      },
    ],
  },
  {
    slug: 'projectors',
    glyph: '🎬',
    tones: ['#10203f', '#3a2f7a'],
    title: { en: 'Mini and star projectors', he: 'מקרנים קטנים ומקרני כוכבים' },
    metaTitle: { en: 'Mini projectors and star projector night lights', he: 'מקרנים קטנים ומנורות לילה מקרינות כוכבים' },
    metaDesc: {
      en: 'Portable home-cinema projectors and galaxy night lights from AliExpress, with the daily price record on each listing.',
      he: 'מקרנים ניידים לקולנוע ביתי ומנורות לילה בצורת גלקסיה מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
    },
    hub: { en: 'A cinema on the wall, or the stars on the ceiling', he: 'קולנוע על הקיר או כוכבים על התקרה' },
    h1: { en: 'Turn any wall into a screen', he: 'כל קיר הופך למסך' },
    intro: {
      en: 'Small projectors for movie nights, and galaxy projectors for a child\'s room. Compare the listed brightness and resolution before you pick one.',
      he: 'מקרנים קטנים לערבי סרט ומקרני גלקסיה לחדר ילדים. השוו את הבהירות והרזולוציה שבמודעה לפני שבוחרים.',
    },
    slots: [
      {
        key: 'mini',
        keywords: ['mini portable projector 1080p', 'android wifi bluetooth projector', 'home cinema projector'],
        match: ['projector', 'projetor'],
        not: ['star', 'galaxy', 'night light', 'lamp', 'nebula', 'astronaut', 'screen', 'mount', 'bracket', 'lens', 'bulb', 'remote', 'cable', 'case', 'bag', 'holder', 'stand', 'tripod', 'stage', 'dj', 'disco', 'car', 'logo', 'door', 'ceiling', 'christmas', 'hologram', 'hud', 'spare', 'replacement', 'keychain', 'pen', 'torch', 'flashlight', 'cartoon'],
        caption: { en: 'Mini projectors', he: 'מקרנים קטנים' },
        line: { en: 'Pocket and shelf projectors for movies, games and slides.', he: 'מקרנים למדף ולתיק לסרטים, משחקים ומצגות.' },
        tip: { en: 'Lumens on the listing are often "supported" figures. Look for ANSI lumens, and plan for a dark room.', he: 'הלומנים במודעה הם לרוב נתון "נתמך". חפשו ANSI lumens ותכננו חדר חשוך.' },
      },
      {
        key: 'star',
        keywords: ['galaxy star projector night light', 'astronaut projector lamp', 'aurora projector light'],
        match: ['star projector', 'galaxy projector', 'astronaut projector', 'nebula projector', 'starry projector', 'sky projector', 'galaxy night light', 'aurora projector', 'starry sky'],
        not: ['screen', 'mount', 'replacement', 'car'],
        caption: { en: 'Star and galaxy projectors', he: 'מקרני כוכבים וגלקסיה' },
        line: { en: 'A night light that fills the ceiling with moving stars.', he: 'מנורת לילה שממלאת את התקרה בכוכבים נעים.' },
        tip: { en: 'Check the power source (USB or battery) and whether the remote or a speaker is included.', he: 'בדקו את מקור המתח (USB או סוללה) והאם שלט או רמקול כלולים.' },
      },
      {
        key: 'screens',
        keywords: ['projector screen portable foldable', 'projector tripod stand'],
        match: ['projector screen', 'projection screen', 'projector stand', 'projector tripod'],
        not: ['replacement', 'car'],
        caption: { en: 'Screens and stands', he: 'מסכים ומעמדים' },
        line: { en: 'A fold-up screen or a stand to aim the picture where you want it.', he: 'מסך מתקפל או מעמד שמכוון את התמונה לאן שרוצים.' },
        tip: { en: 'Match the screen\'s diagonal in inches to how far the projector sits from the wall.', he: 'התאימו את אלכסון המסך באינצ\'ים למרחק המקרן מהקיר.' },
      },
    ],
  },
  {
    slug: 'cozy-winter',
    glyph: '🧣',
    tones: ['#3a2417', '#8a4b2d'],
    title: { en: 'Cozy winter and draft-proofing', he: 'חורף חם ואטימת חללים' },
    metaTitle: { en: 'Draft-proofing, blankets and warm socks for winter', he: 'אטימת חלונות ודלתות, שמיכות וגרבי חורף' },
    metaDesc: {
      en: 'Weather stripping, door draft stoppers, heated blankets and warm slippers from AliExpress, with the daily price record on each listing.',
      he: 'סרטי איטום, מגיני רוח לדלת, שמיכות חימום ונעלי בית חמות מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
    },
    hub: { en: 'Keep the cold out, then keep the warmth in', he: 'להשאיר את הקור בחוץ ואת החום בפנים' },
    h1: { en: 'Stop the draft before you turn up the heat', he: 'לאטום את הרוח לפני שמגבירים את החימום' },
    intro: {
      en: 'Seals for gaps around doors and windows, blankets for the sofa and slippers for the floor. Cheap fixes that make a room feel warmer.',
      he: 'איטום לפערים סביב דלתות וחלונות, שמיכות לספה ונעלי בית לרצפה. פתרונות זולים שגורמים לחדר להרגיש חם יותר.',
    },
    slots: [
      {
        key: 'draft',
        keywords: ['door draft stopper under door', 'window weather stripping seal tape', 'door bottom seal strip'],
        match: ['draft stopper', 'draught', 'weather strip', 'weatherstrip', 'window seal', 'door seal', 'sealing strip', 'insulation tape', 'door bottom', 'foam tape', 'window insulation'],
        not: ['car', 'auto', 'vehicle', 'truck', 'refrigerator', 'fridge', 'oven', 'rv', 'boat', 'pet', 'dog', 'cat', 'baby'],
        caption: { en: 'Doors and windows', he: 'דלתות וחלונות' },
        line: { en: 'Self-adhesive strips and door-bottom seals for the gaps you can feel.', he: 'סרטים דביקים ואיטום לתחתית הדלת לפערים שאפשר להרגיש.' },
        tip: { en: 'Measure the gap first. Strips come in different thicknesses, and a thick one can stop the door closing.', he: 'מדדו את הפער קודם. לסרטים יש עוביים שונים, וסרט עבה מדי יכול למנוע מהדלת להיסגר.' },
      },
      {
        key: 'blankets',
        keywords: ['electric heated blanket throw', 'flannel fleece throw blanket', 'sherpa blanket winter'],
        match: ['heated blanket', 'electric blanket', 'fleece blanket', 'flannel blanket', 'throw blanket', 'sherpa blanket', 'weighted blanket', 'wearable blanket'],
        not: ['pet', 'dog', 'cat', 'baby', 'newborn', 'car', 'printer', 'travel', 'swaddle'],
        caption: { en: 'Blankets', he: 'שמיכות' },
        line: { en: 'Fleece, sherpa and electric throws for the sofa.', he: 'שמיכות פליז, שרפה וחשמליות לספה.' },
        tip: { en: 'For an electric blanket, check the plug type and the voltage for your country before ordering.', he: 'בשמיכה חשמלית בדקו את סוג התקע והמתח למדינה שלכם לפני ההזמנה.' },
      },
      {
        key: 'feet',
        keywords: ['plush warm house slippers', 'thermal wool socks winter', 'fuzzy fleece socks'],
        match: ['slipper', 'thermal sock', 'wool sock', 'fuzzy sock', 'fleece sock', 'heated sock'],
        not: ['summer', 'sandal', 'bathroom', 'shower', 'baby', 'pet', 'dog', 'cat', 'toddler'],
        caption: { en: 'Slippers and socks', he: 'נעלי בית וגרביים' },
        line: { en: 'Warm feet make the whole body feel warmer.', he: 'כפות רגליים חמות גורמות לכל הגוף להרגיש חם יותר.' },
        tip: { en: 'Slippers often run small. Compare the insole length in centimetres with your own foot.', he: 'נעלי בית נוטות להיות קטנות. השוו את אורך הסוליה בסנטימטרים לכף הרגל שלכם.' },
      },
    ],
  },
  {
    slug: 'fidget-toys',
    glyph: '🫧',
    tones: ['#143a3a', '#2d7a6a'],
    title: { en: 'Fidget and squishy toys at small prices', he: 'צעצועי פידג\'ט וסקווישי במחירים קטנים' },
    metaTitle: { en: 'Fidget toys and squishies: small gifts and stocking fillers', he: 'צעצועי פידג\'ט וסקווישי: מתנות קטנות לילדים' },
    metaDesc: {
      en: 'Squishies, fidget toys and thinking putty from AliExpress, every pick at a small price, with the daily price record on each listing.',
      he: 'סקווישי, צעצועי פידג\'ט ופוטי מאליאקספרס, כל הבחירות במחיר קטן, עם היסטוריית המחיר היומית של כל מוצר.',
    },
    hub: { en: 'Small gifts for kids, party bags and gift swaps', he: 'מתנות קטנות לילדים, לשקיות הפתעה ולהחלפת מתנות' },
    h1: { en: 'Little gifts that fit in a pocket', he: 'מתנות קטנות שנכנסות לכיס' },
    intro: {
      en: 'Squeezable, clickable and stretchy toys that cost little. Good for party bags, classroom swaps and the small present that completes a bigger one.',
      he: 'צעצועים ללחיצה, למתיחה ולקליקים שעולים מעט. מתאימים לשקיות הפתעה, להחלפת מתנות בכיתה ולמתנה הקטנה שמשלימה מתנה גדולה.',
    },
    priceCap: FIDGET_CAP,
    slots: [
      {
        key: 'squishy',
        keywords: ['squishy toy slow rising', 'mochi squishy stress ball', 'squeeze cube toy'],
        match: ['squishy', 'squish', 'mochi', 'stress ball', 'squeeze toy', 'squeeze cube'],
        not: ['case', 'sticker', 'bag', 'phone', 'keyboard', 'adult', 'sex'],
        caption: { en: 'Squishies', he: 'סקווישי' },
        line: { en: 'Soft toys that squash and slowly spring back.', he: 'צעצועים רכים שנלחצים וחוזרים לצורה לאט.' },
        tip: { en: 'These are not for children under three. Look for an age mark on the listing.', he: 'לא מתאימים לילדים מתחת לגיל שלוש. חפשו סימון גיל במודעה.' },
      },
      {
        key: 'fidget',
        keywords: ['fidget toy pack sensory', 'infinity cube fidget', 'push pop bubble fidget'],
        match: ['fidget', 'pop it', 'popit', 'pop tube', 'infinity cube', 'sensory toy', 'push pop', 'click toy'],
        not: ['spinner ring', 'fishing', 'car', 'adult', 'sex', 'case'],
        caption: { en: 'Fidget toys', he: 'צעצועי פידג\'ט' },
        line: { en: 'Clicks, pops and spins for restless hands.', he: 'קליקים, פופים וסיבובים לידיים שלא נחות.' },
        tip: { en: 'Packs vary in how many pieces you get. Count them against the price.', he: 'בין המארזים יש הבדל בכמות החלקים. חשבו כמה חלקים מקבלים לפי המחיר.' },
      },
      {
        key: 'putty',
        keywords: ['thinking putty magnetic', 'slime kit for kids', 'fluffy slime'],
        match: ['putty', 'slime', 'dough', 'stretchy'],
        not: ['clay oven', 'cutter', 'bread', 'pizza', 'adult', 'sex', 'case', 'dispenser'],
        caption: { en: 'Putty and slime', he: 'פוטי וסלים' },
        line: { en: 'Stretch it, fold it, press it flat. A quiet desk toy.', he: 'למתוח, לקפל, ללחוץ. צעצוע שקט לשולחן.' },
        tip: { en: 'Slime dries out if left open. Check that the tub has a lid that closes.', he: 'סלים מתייבש כשהוא נשאר פתוח. בדקו שלמיכל יש מכסה שנסגר.' },
      },
    ],
  },
  {
    slug: 'christmas-lights',
    glyph: '✨',
    tones: ['#3a1018', '#7a2b2b'],
    title: { en: 'Christmas and New Year lights and decor', he: 'תאורה ועיצוב לכריסמס ולראש השנה האזרחית' },
    metaTitle: { en: 'Christmas and New Year lights, ornaments and party decor', he: 'אורות, קישוטים ועיצוב למסיבת סילבסטר וכריסמס' },
    metaDesc: {
      en: 'String lights, tree ornaments and New Year party decor from AliExpress, with the daily price record on each listing.',
      he: 'שרשראות אורות, קישוטים לעץ ועיצוב למסיבת סילבסטר מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
    },
    hub: { en: 'String lights, ornaments and party decor', he: 'שרשראות אורות, קישוטים ועיצוב למסיבה' },
    h1: { en: 'Light up the room for the holidays', he: 'להאיר את החדר לחגים' },
    intro: {
      en: 'String lights, ornaments and party decor for the end of the year. Delivery from AliExpress takes time, so check the estimate at checkout before you rely on a date.',
      he: 'שרשראות אורות, קישוטים ועיצוב למסיבות סוף השנה. משלוח מאליאקספרס לוקח זמן, ולכן בדקו את מועד ההגעה בקופה לפני שאתם סומכים על תאריך.',
    },
    slots: [
      {
        key: 'lights',
        keywords: ['christmas string lights led', 'fairy lights battery operated copper wire', 'led curtain lights'],
        match: ['string light', 'fairy light', 'christmas light', 'led string', 'cluster light', 'curtain light', 'icicle light', 'garland light', 'twinkle light'],
        not: ['car', 'strobe', 'laser', 'projector', 'spare', 'bulb only', 'neon', 'sunset', 'pet', 'grow'],
        caption: { en: 'String lights', he: 'שרשראות אורות' },
        line: { en: 'Fairy, curtain and cluster lights for windows, shelves and the tree.', he: 'אורות פיות, וילון וצרור לחלונות, למדפים ולעץ.' },
        tip: { en: 'Check the power source (USB, battery or mains plug) and the length in metres.', he: 'בדקו את מקור המתח (USB, סוללות או תקע) ואת האורך במטרים.' },
      },
      {
        key: 'ornaments',
        keywords: ['christmas ornaments set baubles', 'christmas tree topper star', 'christmas wreath door'],
        match: ['ornament', 'tree topper', 'baubles', 'bauble', 'hanging decoration', 'wreath', 'garland', 'christmas decoration'],
        not: ['string light', 'fairy light', 'led light', 'sticker', 'wedding', 'halloween', 'easter', 'birthday'],
        caption: { en: 'Ornaments and wreaths', he: 'קישוטים וזרים' },
        line: { en: 'Baubles, toppers and wreaths for the tree and the door.', he: 'כדורים, כוכבים לפסגה וזרים לעץ ולדלת.' },
        tip: { en: 'Glass looks better but breaks in the post. Plastic and wood travel safer.', he: 'זכוכית נראית יפה יותר אבל נשברת בדרך. פלסטיק ועץ מגיעים בטוח יותר.' },
      },
      {
        key: 'party',
        keywords: ['new year party decoration', 'confetti party popper', 'party photo booth props banner'],
        match: ['new year', 'nye', 'party popper', 'confetti', 'balloon', 'photo booth', 'banner', 'tinsel', 'fringe curtain', 'party hat', 'party glasses'],
        not: ['wedding', 'birthday', 'baby shower', 'halloween', 'easter', 'graduation', 'gender'],
        caption: { en: 'New Year party', he: 'מסיבת סילבסטר' },
        line: { en: 'Poppers, banners, balloons and props for midnight.', he: 'פופרים, באנרים, בלונים ואביזרים לחצות.' },
        tip: { en: 'Confetti poppers and some balloons may be restricted in post to some countries. Read the listing\'s shipping note.', he: 'פופרים ובלונים מסוימים עשויים להיות מוגבלים במשלוח לחלק מהמדינות. קראו את הערת המשלוח במודעה.' },
      },
    ],
  },
  {
    slug: 'beauty-tools',
    glyph: '🪞',
    tones: ['#3a1f33', '#8a4a6a'],
    title: { en: 'At-home beauty and spa tools', he: 'כלי יופי וספא לבית' },
    metaTitle: { en: 'At-home beauty tools: face sculpting, eye masks, nails', he: 'כלי יופי לבית: עיסוי פנים, מסכות עיניים וציפורניים' },
    metaDesc: {
      en: 'Gua sha and facial massagers, eye and hand masks, scalp and nail tools from AliExpress, with the daily price record on each listing.',
      he: 'גואה שה ומסאז\'רים לפנים, מסכות עיניים וידיים, כלים לקרקפת ולציפורניים מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
    },
    hub: { en: 'Spa evening, home edition', he: 'ערב ספא בבית' },
    h1: { en: 'A spa evening that costs less than the spa', he: 'ערב ספא שעולה פחות מהספא' },
    intro: {
      en: 'Face massagers, eye masks and nail kits for a night in. These are comfort tools, not treatments, so read what each listing actually claims.',
      he: 'מסאז\'רים לפנים, מסכות עיניים וערכות ציפורניים לערב בבית. אלה כלי פינוק ולא טיפולים, אז קראו מה כל מודעה באמת מבטיחה.',
    },
    slots: [
      {
        key: 'face',
        keywords: ['gua sha jade facial roller', 'face sculpting massager lifting', 'ems facial massager'],
        match: ['gua sha', 'jade roller', 'face roller', 'facial roller', 'face massager', 'facial massager', 'ems facial', 'face lift', 'sculpting', 'ice roller', 'face brush'],
        not: ['body', 'car', 'pet', 'dog', 'cat', 'hair removal', 'foot'],
        caption: { en: 'Face massagers', he: 'מסאז\'רים לפנים' },
        line: { en: 'Stone rollers, gua sha and small electric massagers.', he: 'גלילי אבן, גואה שה ומסאז\'רים חשמליים קטנים.' },
        tip: { en: 'Electric ones should list a charging method and a skin-contact material. Skip any that promise medical results.', he: 'במכשירים חשמליים צריכים להופיע אופן הטעינה וחומר המגע בעור. דלגו על כאלה שמבטיחים תוצאות רפואיות.' },
      },
      {
        key: 'comfort',
        keywords: ['heated eye mask usb', 'hand mask moisturizing gloves', 'eye massager'],
        match: ['eye mask', 'eye massager', 'hand mask', 'moisturizing glove', 'spa glove', 'paraffin'],
        not: ['costume', 'halloween', 'cosplay', 'party', 'carnival', 'dog', 'pet'],
        caption: { en: 'Eye and hand comfort', he: 'פינוק לעיניים ולידיים' },
        line: { en: 'Warm eye masks and moisturising gloves for a tired day.', he: 'מסכות עיניים חמות וכפפות לחות ליום עמוס.' },
        tip: { en: 'Heated masks run on USB or on a single-use pack. Check which, and the heat time.', he: 'מסכות מחוממות פועלות על USB או על שקית חד-פעמית. בדקו איזה סוג וכמה זמן החימום נמשך.' },
      },
      {
        key: 'hair-nails',
        keywords: ['scalp massager shampoo brush', 'heatless hair curlers overnight', 'gel nail polish kit with lamp'],
        match: ['scalp massager', 'heatless curl', 'hair curler', 'nail kit', 'gel polish', 'nail lamp', 'nail art', 'manicure set'],
        not: ['dog', 'pet', 'cat', 'car', 'cutter', 'clipper', 'drill bit'],
        caption: { en: 'Hair and nails', he: 'שיער וציפורניים' },
        line: { en: 'Scalp brushes, overnight curlers and manicure kits.', he: 'מברשות קרקפת, רולרים ללילה וערכות מניקור.' },
        tip: { en: 'A gel kit needs a UV or LED lamp. Check that one is in the box and that the plug fits.', he: 'ערכת ג\'ל צריכה מנורת UV או LED. בדקו שהיא בקופסה ושהתקע מתאים.' },
      },
    ],
  },
  {
    slug: 'pet-toys',
    glyph: '🐾',
    tones: ['#16303f', '#3b6f8a'],
    title: { en: 'Smart pet toys', he: 'צעצועים חכמים לחיות מחמד' },
    metaTitle: { en: 'Smart cat and dog toys, automatic and interactive', he: 'צעצועים חכמים לחתולים ולכלבים, אוטומטיים ואינטראקטיביים' },
    metaDesc: {
      en: 'Self-moving cat toys, interactive dog toys and warm pet beds from AliExpress, with the daily price record on each listing.',
      he: 'צעצועי חתולים שזזים לבד, צעצועי כלבים אינטראקטיביים ומיטות חמות לחיות מחמד מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
    },
    hub: { en: 'Toys that keep a pet busy while you are out', he: 'צעצועים שמעסיקים חיית מחמד כשאתם בחוץ' },
    h1: { en: 'Toys that play back', he: 'צעצועים שמשחקים בחזרה' },
    intro: {
      en: 'Rolling balls, moving tails and puzzle toys for cats and dogs, plus a warm bed to nap on afterwards. Supervise new toys at first.',
      he: 'כדורים מתגלגלים, זנבות זזים וצעצועי חשיבה לחתולים ולכלבים, ומיטה חמה לנמנום אחר כך. השגיחו על צעצוע חדש בהתחלה.',
    },
    slots: [
      {
        key: 'cat',
        keywords: ['smart cat toy automatic rolling ball', 'interactive cat toy electric tail', 'automatic cat laser toy'],
        match: ['cat toy', 'cat ball', 'interactive cat', 'cat teaser', 'cat laser', 'kitten toy', 'cat tail'],
        also: ['electric', 'automatic', 'usb', 'rechargeable', 'smart', 'interactive', 'motion', 'laser', 'self-playing', 'rolling', 'battery'],
        not: ['dog', 'litter', 'food', 'bowl', 'collar', 'harness', 'tree', 'tower', 'clothes', 'costume'],
        caption: { en: 'Cat toys', he: 'צעצועי חתולים' },
        line: { en: 'Self-moving balls, tails and lasers that start a chase.', he: 'כדורים, זנבות ולייזרים שזזים לבד ומתחילים מרדף.' },
        tip: { en: 'Check how the battery charges and whether it shuts off by itself. Laser toys should not be left running unattended.', he: 'בדקו איך הסוללה נטענת והאם המכשיר נכבה לבד. לא משאירים צעצוע לייזר פועל ללא השגחה.' },
      },
      {
        key: 'dog',
        keywords: ['interactive dog toy puzzle', 'dog treat dispenser toy', 'dog squeaky chew toy'],
        match: ['dog toy', 'dog ball', 'dog puzzle', 'dog chew', 'treat dispenser', 'dog feeder toy', 'dog squeaky'],
        not: ['cat', 'collar', 'harness', 'leash', 'bed', 'clothes', 'coat', 'bowl', 'car seat', 'costume'],
        caption: { en: 'Dog toys', he: 'צעצועי כלבים' },
        line: { en: 'Puzzle feeders and chew toys that use the nose as well as the teeth.', he: 'צעצועי חשיבה ללעיסה שמפעילים גם את האף ולא רק את השיניים.' },
        tip: { en: 'Match the size to the dog. A toy that is too small is a choking risk.', he: 'התאימו את הגודל לכלב. צעצוע קטן מדי הוא סכנת חנק.' },
      },
      {
        key: 'beds',
        keywords: ['cute pet bed warm', 'self-heating cat pad', 'cat nest bed winter'],
        match: ['pet bed', 'cat bed', 'dog bed', 'pet mat', 'pet blanket', 'cat house', 'pet heating pad', 'heated pet pad', 'cat nest', 'cat cave'],
        not: ['car', 'seat', 'travel', 'carrier', 'crate', 'costume'],
        caption: { en: 'Warm beds', he: 'מיטות חמות' },
        line: { en: 'Soft nests and warming pads for the cold months.', he: 'קני נמנום רכים ומשטחי חימום לחודשי הקור.' },
        tip: { en: 'Measure your pet curled up and stretched out, then compare to the bed in centimetres.', he: 'מדדו את החיה כשהיא מקופלת וכשהיא נמתחת, והשוו למיטה בסנטימטרים.' },
      },
    ],
  },
  {
    slug: 'creator-gear',
    glyph: '🎙️',
    tones: ['#1c1c3a', '#4b3b8a'],
    title: { en: 'Creator gear for phone video', he: 'ציוד יוצרים לסרטוני טלפון' },
    metaTitle: { en: 'Creator gear: lights, microphones and tripods', he: 'ציוד יוצרים: תאורה, מיקרופונים וחצובות' },
    metaDesc: {
      en: 'Video lights, USB and lavalier microphones, tripods and phone stands from AliExpress, with the daily price record on each listing.',
      he: 'תאורת וידאו, מיקרופוני USB וגימבל, חצובות ומעמדי טלפון מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
    },
    hub: { en: 'Light, sound and a steady shot', he: 'אור, סאונד ותמונה יציבה' },
    h1: { en: 'Light, sound and a steady shot', he: 'אור, סאונד ותמונה יציבה' },
    intro: {
      en: 'The three upgrades that matter most for phone video, for the creator on your list: a better light, a better microphone and a tripod.',
      he: 'שלושת השדרוגים החשובים ביותר לוידאו בטלפון, ליוצר ברשימה שלכם: תאורה טובה יותר, מיקרופון טוב יותר וחצובה.',
    },
    slots: [
      {
        key: 'light',
        keywords: ['led video light tripod kit', 'selfie ring light tripod', 'rgb photography light'],
        match: ['video light', 'ring light', 'led light kit', 'photography light', 'fill light', 'softbox', 'led panel', 'studio light'],
        not: ['car', 'aquarium', 'plant', 'grow', 'bike', 'headlight', 'flashlight', 'neon sign', 'christmas', 'string', 'bulb only'],
        caption: { en: 'Lights', he: 'תאורה' },
        line: { en: 'Ring lights and LED panels that light a face evenly.', he: 'טבעות אור ופאנלי LED שמאירים פנים באופן אחיד.' },
        tip: { en: 'Look for adjustable colour temperature and a stand in the box. Battery or USB power makes a light easier to move.', he: 'חפשו טמפרטורת צבע מתכווננת ומעמד בקופסה. סוללה או USB מקלים על הזזת התאורה.' },
      },
      {
        key: 'audio',
        keywords: ['usb podcast microphone condenser', 'lavalier wireless microphone phone', 'lapel microphone type c'],
        match: ['microphone', 'lavalier', 'lapel mic'],
        not: ['karaoke', 'speaker', 'car', 'stand only', 'toy', 'kid', 'headset', 'earphone', 'earbud', 'headphone', 'bracket', 'windscreen only', 'wired speaker'],
        caption: { en: 'Microphones', he: 'מיקרופונים' },
        line: { en: 'Clip-on and desktop microphones for clear voice.', he: 'מיקרופונים להצמדה ולשולחן לקול ברור.' },
        tip: { en: 'Check the connector: USB-C, Lightning or 3.5 mm. A phone needs the matching one.', he: 'בדקו את המחבר: USB-C, Lightning או 3.5 מ"מ. הטלפון צריך את המחבר המתאים.' },
      },
      {
        key: 'support',
        keywords: ['phone tripod stand bluetooth selfie stick', 'phone gimbal stabilizer', 'overhead phone holder desk'],
        match: ['tripod', 'gimbal', 'stabilizer', 'selfie stick', 'phone holder', 'overhead', 'phone stand'],
        not: ['car', 'bike', 'motorcycle', 'bicycle', 'dash', 'telescope', 'binocular', 'gun', 'bag', 'speaker', 'floor lamp', 'camera bag', 'wall mount'],
        caption: { en: 'Tripods and stands', he: 'חצובות ומעמדים' },
        line: { en: 'Tripods, stabilisers and desk arms that hold the phone still.', he: 'חצובות, מייצבים וזרועות שולחן שמחזיקים את הטלפון יציב.' },
        tip: { en: 'Check the maximum load and the height range. A tall tripod folds big, a short one fits a bag.', he: 'בדקו את העומס המרבי וטווח הגובה. חצובה גבוהה מתקפלת גדול, נמוכה נכנסת לתיק.' },
      },
    ],
  },
];

export const giftThemeBySlug = (slug: string): GiftTheme | undefined => GIFT_THEMES.find((t) => t.slug === slug);

/** Copy the visitor reads on the gift pages. Written once so the hub, theme pages and footer agree. */
export const GIFT_COPY: Record<GiftLang, {
  nav: string; hubTitle: string; hubMeta: string; hubH1: string; hubIntro: string; open: string; home: string;
  start: string; mostOrdered: (n: string) => string; orders: string; empty: string; retry: string; more: string;
  check: string; sections: string; note: string; capNote: (amount: string) => string; winter: string; collections: string;
  homeRow: string; homeRowSub: string;
}> = {
  en: {
    nav: 'Gift edits',
    hubTitle: 'Gift edits: eight themes with real AliExpress prices | Shopli',
    hubMeta: 'Cameras, projectors, winter comfort, small toys, lights, beauty tools, pet toys and creator gear. Every pick links to AliExpress with the price record Shopli keeps.',
    hubH1: 'Gift edits',
    hubIntro: 'Eight themes, each with a few live AliExpress picks. Prices are recorded every day, so you can see whether a deal is real before you buy.',
    open: 'See the picks',
    home: 'Home',
    start: 'Start here',
    mostOrdered: (n) => `Most ordered of these picks: ${n} sold`,
    orders: 'sold',
    empty: 'Prices did not load here.',
    retry: 'Reload the page',
    more: 'More gift edits',
    check: 'Check before ordering',
    sections: 'Jump to',
    note: 'Buy buttons open AliExpress, and we may earn a commission at no extra cost to you. AliExpress ships from overseas, so check the delivery estimate at checkout before you rely on a date.',
    capNote: (a) => `Every pick on this page costs ${a} or less.`,
    winter: 'Heated winter gear',
    collections: 'All collections',
    homeRow: 'Gift edits',
    homeRowSub: 'Eight themed pages with live AliExpress picks',
  },
  he: {
    nav: 'מתנות לפי נושא',
    hubTitle: 'מתנות לפי נושא: שמונה נושאים עם מחירים אמיתיים מאליאקספרס | שופלי',
    hubMeta: 'מצלמות, מקרנים, חורף חם, צעצועים קטנים, אורות, כלי יופי, צעצועי חיות וציוד יוצרים. כל בחירה מקשרת לאליאקספרס עם היסטוריית המחיר ששופלי שומרת.',
    hubH1: 'מתנות לפי נושא',
    hubIntro: 'שמונה נושאים, ובכל אחד כמה בחירות חיות מאליאקספרס. המחירים נרשמים כל יום, כך שאפשר לראות אם המבצע אמיתי לפני שקונים.',
    open: 'לבחירות',
    home: 'בית',
    start: 'מתחילים כאן',
    mostOrdered: (n) => `הנמכר ביותר מבין הבחירות: ${n} הזמנות`,
    orders: 'הזמנות',
    empty: 'המחירים לא נטענו כאן.',
    retry: 'לרענן את הדף',
    more: 'עוד נושאים',
    check: 'לבדוק לפני שמזמינים',
    sections: 'לדלג אל',
    note: 'כפתורי הקנייה פותחים את אליאקספרס, ויכול להיות ששופלי תקבל עמלה ללא עלות נוספת עבורכם. אליאקספרס שולחת מחו"ל, ולכן בדקו את מועד ההגעה בקופה לפני שסומכים על תאריך.',
    capNote: (a) => `כל מוצר בדף עולה ${a} או פחות.`,
    winter: 'ציוד חימום לחורף',
    collections: 'כל הקולקציות',
    homeRow: 'מתנות לפי נושא',
    homeRowSub: 'שמונה דפי נושא עם בחירות חיות מאליאקספרס',
  },
};

export const giftCopy = (lang: string) => GIFT_COPY[isGiftLang(lang) ? lang : 'en'];

/** The theme's text in the page language, English where a string has no translation. */
export const gt = (l: L, lang: string): string => l[isGiftLang(lang) ? lang : 'en'] || l.en;

/** Highest price for a themed page in this region, or undefined when the theme has no cap. */
export function priceCapFor(theme: GiftTheme, region: string): number | undefined {
  return theme.priceCap?.[region];
}

/** Drops cards above the theme's cap; with no cap, keeps them all. */
export function withinCap<T extends { price: number }>(products: T[], cap: number | undefined): T[] {
  return cap === undefined ? products : products.filter((p) => p.price > 0 && p.price <= cap);
}

/** The most-ordered product across the sections, or null when none reports orders. */
export function mostOrdered<T extends { volume?: number }>(products: T[]): T | null {
  const best = [...products].sort((a, b) => (b.volume || 0) - (a.volume || 0))[0];
  return best && (best.volume || 0) > 0 ? best : null;
}
