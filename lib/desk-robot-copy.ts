import { DUTY_FREE_THRESHOLD_USD, IL_VAT_RATE } from './landed-cost';
import { MAX_LOW_SHARE, MIN_WRITTEN } from './trend-pick';
import { MIN_ORDERS, MIN_RATE, type DeskRobotKind } from './desk-robots';
import { NAV_LABELS } from './nav-labels';

/** The day the sources below were last read. Pages print it; move it when they are re-read. */
export const DESK_ROBOT_SOURCES_CHECKED = '2026-12-09';

/** What the research paragraphs rest on. Each paragraph names its source by key. */
export const DESK_ROBOT_SOURCES = {
  xiaozhi: { name: 'XiaoZhi project on GitHub', url: 'https://github.com/78/xiaozhi-esp32' },
  xiaozhiSetup: { name: 'M5Stack: XiaoZhi voice assistant guide', url: 'https://docs.m5stack.com/en/guide/xiaozhi_card_kit/xiaozhi_voice_assistant' },
  espressif: { name: 'Espressif: XiaoZhi chatbot documentation', url: 'https://docs.espressif.com/projects/esp-iot-solution/en/latest/ai/xiaozhi.html' },
  eilik: { name: 'Energize Lab: Eilik product page', url: 'https://store.energizelab.com/products/eilik' },
  stackchan: { name: 'CNX Software: M5Stack StackChan', url: 'https://www.cnx-software.com/2026/01/13/m5stack-stackchan-is-a-cute-open-source-ai-desktop-robot/' },
  eilikoReport: { name: 'GadgetReview: researcher report on Eiliko conversations, 16 October 2026', url: 'https://www.gadgetreview.com/ai-robot-toy-exposed-millions-of-kids-conversations-researcher-says' },
  toyTests: { name: 'designboom: how PIRG tests AI toys, 18 November 2025', url: 'https://www.designboom.com/technology/trouble-in-toyland-how-non-profit-organization-pirg-tests-ai-toys-protect-children-11-18-2025/' },
} as const;
export type SourceKey = keyof typeof DESK_ROBOT_SOURCES;

/** Sources a kind page's checks rest on, beyond those its facts name. */
export const KIND_EXTRA_SOURCES: Record<DeskRobotKind, SourceKey[]> = {
  companions: ['eilikoReport'],
  'voice-chat': ['espressif'],
  kids: [],
};

type Faq = { question: string; answer: string };
/** One researched fact, with the source it comes from. */
type Fact = { text: string; source: SourceKey };
type Check = { title: string; body: string };

export interface KindCopy {
  name: string;
  /** One line on the hub card. */
  short: string;
  talks: string;
  online: string;
  fits: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  facts: Fact[];
  checks: Check[];
  faq: Faq[];
}

export interface DeskRobotCopy {
  crumb: string;
  hub: { title: string; description: string; h1: string; intro: string; faq: (range: string | null) => Faq[] };
  kinds: Record<DeskRobotKind, KindCopy>;
  checksBefore: Check[];
  vatFaq?: Faq;
  ui: {
    talks: string; online: string; fits: string; whichKind: string; beforeOrder: string; whatItDoes: string; faqTitle: string;
    ourPick: string; buy: string; seeAll: (n: number) => string; others: string; otherKinds: string;
    orders: (n: string) => string; positive: (n: number) => string; stars: (avg: string, n: string) => string;
    priceRange: (min: string, max: string) => string; todayRange: (range: string) => string; beforeShipping: string; checkedAt: (when: string) => string;
    sellerPhoto: string; fromBuyers: string; reviewsSource: string; affiliate: string;
    how: string; howBody: string; none: string; privacyNote: string;
    sources: string; sourcesRead: (when: string) => string; histogram: string;
  };
}

const howEn = `every listing here has at least ${MIN_ORDERS} orders and ${MIN_RATE}% positive feedback. Our pick is the best rated of those with at least ${MIN_WRITTEN} written reviews and no more than ${Math.round(MAX_LOW_SHARE * 100)}% one and two star ratings, priced no higher than twice the middle price.`;
const howHe = `כל מוצר כאן עם ${MIN_ORDERS} הזמנות לפחות ו-${MIN_RATE}% משוב חיובי. הבחירה שלנו היא המדורג ביותר מביניהם, עם ${MIN_WRITTEN} ביקורות כתובות לפחות, לא יותר מ-${Math.round(MAX_LOW_SHARE * 100)}% דירוגים של כוכב או שניים, ובמחיר של עד פי שניים מהמחיר האמצעי.`;

const EN: DeskRobotCopy = {
  crumb: NAV_LABELS.deskRobots.en,
  hub: {
    title: 'AI Desk Robots on AliExpress: Which Kind to Buy | Shopli',
    description: 'Desk pet robots, AI voice chat robots and AI robot toys for kids compared: what each one does, what it needs, where your voice goes, and the listing we would buy today.',
    h1: 'AI desk robots on AliExpress',
    intro: 'Three different things sell under this name. A desk pet reacts with faces and sounds, a voice chat robot answers questions through an online AI, and a kids’ robot toy mixes a little of both. Here is what each one does, and the listing in each we would pick today.',
    faq: (range) => [
      { question: 'Which AI desk robot should I buy?', answer: 'If you want something cute that reacts when you touch it, a desk pet. If you want to ask questions out loud, a voice chat robot. For a child, a robot toy you have tried yourself first. Our pick in each kind is at the top of this page.' },
      ...(range ? [{ question: 'How much does an AI desk robot cost on AliExpress?', answer: `The listings on this page cost from ${range} before shipping, at the time the page was loaded.` }] : []),
      { question: 'Do AI desk robots need Wi-Fi?', answer: 'The ones that talk do, because the answer comes from an AI running on a server, not on the robot. A desk pet such as Eilik works without Wi-Fi, and its maker sells AI conversation as a separate add-on.' },
      { question: 'Where does what I say to the robot go?', answer: 'To the server that runs its AI. Robots built on XiaoZhi, as many of the cheap ones are, connect to the project’s server at xiaozhi.me unless you set up your own. Assume anything you say can be stored there.' },
      { question: 'How do you choose the listings?', answer: howEn.charAt(0).toUpperCase() + howEn.slice(1) },
    ],
  },
  kinds: {
    companions: {
      name: 'Desk pet robots',
      short: 'React to touch with faces, sounds and small moves. Some talk, many do not.',
      talks: 'Some', online: 'Only to talk',
      fits: 'Someone who wants a cute thing next to the screen that reacts, more than a gadget that answers questions.',
      title: 'AI Desk Pet Robots on AliExpress: Eilik, StackChan and More | Shopli',
      description: 'Desk pet robots on AliExpress with a sales record, priced today. What they really do, which ones talk, how long the battery lasts and what to know about privacy.',
      h1: 'AI desk pet robots',
      intro: 'A desk pet sits next to your screen and reacts when you touch it or pick it up. Most of the charm is in the animations, not in conversation.',
      facts: [
        { text: 'Eilik, the best known one, works without Wi-Fi and its maker lists a speaker but no microphone. AI conversation is sold separately as an add-on station. The battery lasts about an hour and a half.', source: 'eilik' },
        { text: 'Two or more Eiliks notice each other and play, dance and tease, which is why some people buy a pair.', source: 'eilik' },
        { text: 'StackChan from M5Stack has a camera, two microphones and two motors that turn its head, so it can talk and look around once set up. All its code is open, and owners turn it into a smart speaker or a small security camera.', source: 'stackchan' },
      ],
      checks: [
        { title: 'Does it need the internet?', body: 'A pet that works offline sends nothing anywhere. One that chats sends your voice to its maker’s servers.' },
        { title: 'Read the privacy news', body: 'In October 2026 a security researcher reported that millions of conversations from Eiliko robots, the small clip-on sibling of Eilik, could be read on their maker’s cloud, and the maker had not answered publicly.' },
        { title: 'Battery', body: 'Expect an hour or two away from the charger. Most of these live on the desk, plugged in.' },
      ],
      faq: [
        { question: 'Can a desk pet robot talk like ChatGPT?', answer: 'Only one with a microphone and Wi-Fi. Eilik on its own does not chat. StackChan can, through an online AI service, once you set it up. Look for a microphone and voice chat in the listing before you buy.' },
        { question: 'Is a robot with a famous name on AliExpress the original?', answer: `Not always. A listing needs ${MIN_ORDERS} orders and ${MIN_RATE}% positive feedback to be shown here, which leaves out the many copies with no sales. A listing that uses a famous robot’s name and does have sales may still come from another maker, so check the shop name against the brand.` },
      ],
    },
    'voice-chat': {
      name: 'AI voice chat robots',
      short: 'A small screen you talk to. It answers out loud through an online AI.',
      talks: 'Yes', online: 'Always',
      fits: 'Someone curious about AI who likes to tinker, or wants a cheap talking gadget on the desk.',
      title: 'AI Voice Chat Robots (XiaoZhi, DeepSeek) on AliExpress | Shopli',
      description: 'Cheap AI voice chat robots built on XiaoZhi, priced today. How they work, how setup goes, which languages they speak and where your voice goes.',
      h1: 'AI voice chat robots',
      intro: 'Most of these are a small round screen with a microphone and a speaker. You say the wake word, ask anything, and it answers out loud.',
      facts: [
        { text: 'Most run XiaoZhi, an open source project. The robot listens for the wake word on its own; what you say next goes to a server, where an AI model such as Qwen or DeepSeek writes the answer and turns it into speech.', source: 'xiaozhi' },
        { text: 'Out of the box they connect to the project’s own server at xiaozhi.me. If you want your voice to stay at home, the project points to server software you can run on your own computer.', source: 'xiaozhi' },
        { text: 'Setup takes a few minutes. The robot opens its own Wi-Fi hotspot, you give it your home network (2.4 GHz only), then type the code it shows into the xiaozhi.me console.', source: 'xiaozhiSetup' },
      ],
      checks: [
        { title: 'Language', body: 'The project’s speech support lists Chinese and English. If you want another language, look for it in the listing and in the reviews.' },
        { title: 'Board or finished robot', body: 'Many listings are a bare circuit board with a screen. Look at the photos for a case, a battery and a speaker before you order.' },
        { title: 'Your voice leaves the house', body: 'Everything after the wake word goes to a server. Do not tell it anything you would not write in an email to a stranger.' },
      ],
      faq: [
        { question: 'Is it ChatGPT?', answer: 'Usually not. The default server uses models such as Qwen and DeepSeek. A listing that names ChatGPT may let you switch models, so read the listing.' },
        { question: 'Does it work without the internet?', answer: 'Only the wake word does. Every answer comes from a server, so it needs Wi-Fi.' },
      ],
    },
    kids: {
      name: 'AI robot toys for kids',
      short: 'Robot dogs and plush robots that follow voice commands. Some also chat.',
      talks: 'Most', online: 'To chat',
      fits: 'A child who wants a robot pet. Choose one that chats only if you will try it yourself first.',
      title: 'AI Robot Toys for Kids on AliExpress: What to Check First | Shopli',
      description: 'AI robot toys for kids with a sales record on AliExpress, priced today, and what consumer testers found when they tested AI chat toys.',
      h1: 'AI robot toys for kids',
      intro: 'These are robot dogs and plush robots that follow voice commands, sing and dance. Some also chat through an online AI, and that is the part to look at closely.',
      facts: [
        { text: 'In tests published in November 2025, a consumer group found that an AI teddy bear’s safety limits wore down in long conversations, until it talked about dangerous objects and adult topics. Another toy in the same tests held its limits.', source: 'toyTests' },
        { text: 'Some toys in the same tests listened without a button press, and one kept recording for about ten seconds after the child stopped speaking.', source: 'toyTests' },
        { text: 'What a child says to a chatting toy goes to an online AI service, often run by a company other than the toy maker.', source: 'toyTests' },
      ],
      checks: [
        { title: 'Button or always listening', body: 'A toy that listens only while a button is pressed hears less of your home.' },
        { title: 'Try it yourself first', body: 'Ask it the questions you worry about before you hand it over, and keep chats short.' },
        { title: 'Commands or chat', body: 'If voice commands such as sit or dance are all you want, look for voice control rather than AI chat in the listing. There is less to go wrong.' },
      ],
      faq: [
        { question: 'Are AI chat toys safe for kids?', answer: 'It depends on the toy. Testers found one AI teddy bear that drifted into adult topics in long conversations, and others that held their limits. Try the toy yourself first and keep conversations short.' },
      ],
    },
  },
  checksBefore: [
    { title: 'Sales record', body: `Listings that borrow the name of a well known robot often have no orders at all. Every listing here has at least ${MIN_ORDERS}.` },
    { title: 'Talks, or reacts', body: 'If it is to answer questions, the listing should name a microphone and voice chat. Many desk pets only react.' },
    { title: 'Where your voice goes', body: 'A robot that talks sends what you say to a server. One that works offline sends nothing.' },
  ],
  ui: {
    talks: 'Talks back', online: 'Needs internet', fits: 'Suits', whichKind: 'Which kind fits you', beforeOrder: 'Before you order', whatItDoes: 'What they really do', faqTitle: 'Common questions',
    ourPick: 'Our pick', buy: 'See it on AliExpress', seeAll: (n) => `See all ${n}`, others: 'Other listings with a sales record', otherKinds: 'Other kinds of AI desk robot',
    orders: (n) => `${n} orders`, positive: (n) => `${n}% positive feedback`, stars: (avg, n) => `${avg} out of 5 from ${n} ratings`,
    priceRange: (min, max) => (min === max ? min : `${min} to ${max}`), todayRange: (r) => `The listings here cost ${r} before shipping.`, beforeShipping: 'before shipping', checkedAt: (w) => `Price checked ${w}`,
    sellerPhoto: 'Seller’s photo.', fromBuyers: 'A buyer wrote', reviewsSource: 'Review from AliExpress, some machine-translated by them.',
    affiliate: 'Affiliate link: if you buy through it, Shopli may earn a commission.',
    how: 'How we picked:', howBody: howEn,
    none: 'No listing of this kind passed our rule right now. Please try again later.',
    privacyNote: 'A security researcher reported in October 2026 that conversations from Eiliko robots could be read on their maker’s cloud.',
    sources: 'Sources', sourcesRead: (w) => `Read on ${w}.`, histogram: 'Rating breakdown',
  },
};

const HE: DeskRobotCopy = {
  crumb: NAV_LABELS.deskRobots.he,
  hub: {
    title: 'רובוט שולחני עם בינה מלאכותית מאליאקספרס: איזה לקנות | Shopli',
    description: 'רובוט חיית מחמד לשולחן, רובוט שיחה קולי וצעצוע רובוט לילדים: מה כל אחד עושה, מה הוא צריך, לאן הקול שלכם הולך, ואיזה מוצר היינו קונים היום.',
    h1: 'רובוטים שולחניים עם בינה מלאכותית',
    intro: 'שלושה דברים שונים נמכרים תחת השם הזה. חיית מחמד שולחנית מגיבה בהבעות ובצלילים, רובוט שיחה עונה על שאלות דרך בינה מלאכותית ברשת, וצעצוע רובוט לילדים משלב קצת משניהם. הנה מה כל אחד עושה, ואיזה מוצר היינו בוחרים מכל סוג היום.',
    faq: (range) => [
      { question: 'איזה רובוט שולחני כדאי לקנות?', answer: 'אם אתם רוצים משהו חמוד שמגיב כשנוגעים בו, חיית מחמד שולחנית. אם אתם רוצים לשאול שאלות בקול, רובוט שיחה. לילד, צעצוע רובוט שניסיתם קודם בעצמכם. הבחירה שלנו מכל סוג נמצאת בראש העמוד.' },
      ...(range ? [{ question: 'כמה עולה רובוט שולחני באליאקספרס?', answer: `המוצרים בעמוד הזה עולים ${range} לפני משלוח, לפי המחיר בזמן טעינת העמוד.` }] : []),
      { question: 'הרובוטים האלה צריכים אינטרנט?', answer: 'אלה שמדברים צריכים, כי התשובה מגיעה מבינה מלאכותית שרצה על שרת ולא על הרובוט. חיית מחמד כמו Eilik עובדת בלי רשת אלחוטית, והיצרן מוכר את השיחה עם בינה מלאכותית כתוספת נפרדת.' },
      { question: 'לאן הולך מה שאני אומר לרובוט?', answer: 'לשרת שמריץ את הבינה המלאכותית שלו. רובוטים שמבוססים על XiaoZhi, כמו רבים מהזולים, מתחברים לשרת של הפרויקט בכתובת xiaozhi.me, אלא אם מקימים שרת משלכם. הניחו שכל מה שאתם אומרים עשוי להישמר שם.' },
      { question: 'איך בחרתם את המוצרים?', answer: howHe },
    ],
  },
  kinds: {
    companions: {
      name: 'חיות מחמד רובוטיות לשולחן',
      short: 'מגיבות למגע בהבעות, בצלילים ובתנועות קטנות. חלקן מדברות, רבות לא.',
      talks: 'חלקן', online: 'רק כדי לדבר',
      fits: 'מי שרוצה משהו חמוד ליד המסך שמגיב, יותר ממכשיר שעונה על שאלות.',
      title: 'חיית מחמד רובוטית לשולחן מאליאקספרס: Eilik, StackChan ועוד | Shopli',
      description: 'חיות מחמד רובוטיות לשולחן עם היסטוריית מכירות באליאקספרס, במחיר של היום. מה הן באמת עושות, אילו מדברות, כמה מחזיקה הסוללה ומה כדאי לדעת על פרטיות.',
      h1: 'חיות מחמד רובוטיות לשולחן',
      intro: 'חיית מחמד שולחנית יושבת ליד המסך ומגיבה כשנוגעים בה או מרימים אותה. רוב הקסם הוא באנימציות, לא בשיחה.',
      facts: [
        { text: 'Eilik, המוכרת שבהן, עובדת בלי רשת אלחוטית, והיצרן מציין רמקול אבל לא מיקרופון. שיחה עם בינה מלאכותית נמכרת בנפרד, כתחנה נוספת. הסוללה מחזיקה כשעה וחצי.', source: 'eilik' },
        { text: 'שתי חיות Eilik או יותר מזהות זו את זו, משחקות, רוקדות ומקניטות, ולכן יש מי שקונים זוג.', source: 'eilik' },
        { text: 'ל-StackChan של M5Stack יש מצלמה, שני מיקרופונים ושני מנועים שמסובבים את הראש, כך שאחרי ההגדרה הוא יכול לדבר ולהסתכל סביב. כל הקוד שלו פתוח, ובעלים הופכים אותו לרמקול חכם או למצלמת אבטחה קטנה.', source: 'stackchan' },
      ],
      checks: [
        { title: 'צריך אינטרנט?', body: 'חיית מחמד שעובדת בלי רשת לא שולחת שום דבר לשום מקום. חיה שמשוחחת שולחת את הקול שלכם לשרתים של היצרן.' },
        { title: 'קראו את חדשות הפרטיות', body: 'באוקטובר 2026 חוקר אבטחה דיווח שמיליוני שיחות מרובוטי Eiliko, האחות הקטנה של Eilik שנתלית על תיק, היו גלויות בענן של היצרן, והיצרן לא הגיב בפומבי.' },
        { title: 'סוללה', body: 'צפו לשעה או שעתיים הרחק מהמטען. רובן גרות על השולחן, מחוברות לחשמל.' },
      ],
      faq: [
        { question: 'חיית מחמד רובוטית יכולה לדבר כמו צ׳אט בוט?', answer: 'רק אם יש לה מיקרופון וחיבור לרשת. Eilik לבדה לא משוחחת. StackChan יכול, דרך שירות בינה מלאכותית ברשת, אחרי שמגדירים אותו. חפשו בדף המוצר מיקרופון ושיחה קולית לפני שקונים.' },
        { question: 'רובוט עם שם מפורסם באליאקספרס הוא המקורי?', answer: `לא תמיד. מוצר צריך ${MIN_ORDERS} הזמנות ו-${MIN_RATE}% משוב חיובי כדי להופיע כאן, וזה מסנן את ההעתקים הרבים שאין להם מכירות. מוצר שמשתמש בשם של רובוט מפורסם ויש לו מכירות עדיין יכול להגיע מיצרן אחר, אז בדקו ששם החנות תואם את המותג.` },
      ],
    },
    'voice-chat': {
      name: 'רובוטי שיחה קוליים',
      short: 'מסך קטן שמדברים איתו. הוא עונה בקול דרך בינה מלאכותית ברשת.',
      talks: 'כן', online: 'תמיד',
      fits: 'מי שסקרן לגבי בינה מלאכותית ואוהב לשחק עם גאדג׳טים, או רוצה מכשיר מדבר וזול לשולחן.',
      title: 'רובוט שיחה קולי עם בינה מלאכותית (XiaoZhi) מאליאקספרס | Shopli',
      description: 'רובוטי שיחה קוליים זולים שמבוססים על XiaoZhi, במחיר של היום. איך הם עובדים, איך מגדירים אותם, באילו שפות הם מדברים ולאן הקול שלכם הולך.',
      h1: 'רובוטי שיחה קוליים עם בינה מלאכותית',
      intro: 'רובם מסך עגול קטן עם מיקרופון ורמקול. אומרים את מילת ההפעלה, שואלים מה שרוצים, והוא עונה בקול.',
      facts: [
        { text: 'רובם מריצים את XiaoZhi, פרויקט קוד פתוח. הרובוט מאזין למילת ההפעלה בעצמו, ומה שאומרים אחריה נשלח לשרת, שם מודל בינה מלאכותית כמו Qwen או DeepSeek כותב את התשובה והופך אותה לדיבור.', source: 'xiaozhi' },
        { text: 'מהקופסה הם מתחברים לשרת של הפרויקט בכתובת xiaozhi.me. מי שרוצה שהקול יישאר בבית יכול להריץ את תוכנת השרת על המחשב שלו, והפרויקט מפנה לגרסאות כאלה.', source: 'xiaozhi' },
        { text: 'ההגדרה לוקחת כמה דקות. הרובוט פותח נקודה חמה משלו, נותנים לו את הרשת הביתית (רק בתדר 2.4 גיגה־הרץ), ואז מקלידים את הקוד שהוא מציג בלוח הבקרה של xiaozhi.me.', source: 'xiaozhiSetup' },
      ],
      checks: [
        { title: 'שפה', body: 'תמיכת הדיבור של הפרויקט מציינת סינית ואנגלית. אם אתם רוצים עברית, חפשו אותה בדף המוצר ובביקורות. אם היא לא מוזכרת, צפו לאנגלית.' },
        { title: 'לוח אלקטרוני או רובוט גמור', body: 'הרבה מוצרים הם לוח אלקטרוני חשוף עם מסך. בדקו בתמונות שיש קופסה, סוללה ורמקול לפני שמזמינים.' },
        { title: 'הקול שלכם יוצא מהבית', body: 'כל מה שנאמר אחרי מילת ההפעלה נשלח לשרת. אל תגידו לו משהו שלא הייתם כותבים במייל לאדם זר.' },
      ],
      faq: [
        { question: 'זה צ׳אט ג׳י־פי־טי?', answer: 'בדרך כלל לא. השרת שמוגדר מראש משתמש במודלים כמו Qwen ו-DeepSeek. מוצר שמזכיר צ׳אט ג׳י־פי־טי עשוי לאפשר להחליף מודל, אז קראו את דף המוצר.' },
        { question: 'הוא עובד בלי אינטרנט?', answer: 'רק מילת ההפעלה. כל תשובה מגיעה משרת, ולכן הוא צריך רשת אלחוטית.' },
      ],
    },
    kids: {
      name: 'צעצועי רובוט לילדים',
      short: 'כלבים רובוטיים ורובוטים רכים שמבצעים פקודות קוליות. חלקם גם משוחחים.',
      talks: 'רובם', online: 'כדי לשוחח',
      fits: 'ילד שרוצה חיית מחמד רובוטית. בחרו צעצוע שמשוחח רק אם תנסו אותו קודם בעצמכם.',
      title: 'צעצוע רובוט חכם לילדים מאליאקספרס: מה לבדוק קודם | Shopli',
      description: 'צעצועי רובוט עם בינה מלאכותית לילדים, עם היסטוריית מכירות באליאקספרס ובמחיר של היום, ומה מצאו בודקים כשבחנו צעצועים משוחחים.',
      h1: 'צעצועי רובוט חכמים לילדים',
      intro: 'אלה כלבים רובוטיים ורובוטים רכים שמבצעים פקודות קוליות, שרים ורוקדים. חלקם גם משוחחים דרך בינה מלאכותית ברשת, וזה החלק שכדאי לבדוק מקרוב.',
      facts: [
        { text: 'בבדיקות שפורסמו בנובמבר 2025, ארגון צרכנים מצא שמגבלות הבטיחות של דובי עם בינה מלאכותית נשחקו בשיחות ארוכות, עד שדיבר על חפצים מסוכנים ועל נושאים למבוגרים. צעצוע אחר באותן בדיקות שמר על המגבלות.', source: 'toyTests' },
        { text: 'חלק מהצעצועים באותן בדיקות האזינו בלי לחיצה על כפתור, ואחד המשיך להקליט כעשר שניות אחרי שהילד הפסיק לדבר.', source: 'toyTests' },
        { text: 'מה שילד אומר לצעצוע משוחח נשלח לשירות בינה מלאכותית ברשת, ולעתים קרובות מפעילה אותו חברה אחרת מיצרנית הצעצוע.', source: 'toyTests' },
      ],
      checks: [
        { title: 'כפתור או האזנה רציפה', body: 'צעצוע שמאזין רק כשלוחצים על כפתור שומע פחות מהבית שלכם.' },
        { title: 'נסו בעצמכם קודם', body: 'שאלו אותו את השאלות שמדאיגות אתכם לפני שאתם נותנים אותו לילד, ושמרו על שיחות קצרות.' },
        { title: 'פקודות או שיחה', body: 'אם כל מה שאתם רוצים הוא פקודות כמו שב או רקוד, חפשו בדף המוצר שליטה קולית ולא שיחה עם בינה מלאכותית. יש פחות מה שישתבש.' },
      ],
      faq: [
        { question: 'צעצועים משוחחים בטוחים לילדים?', answer: 'תלוי בצעצוע. בודקים מצאו דובי עם בינה מלאכותית שגלש לנושאים למבוגרים בשיחות ארוכות, וצעצועים אחרים ששמרו על המגבלות. נסו את הצעצוע בעצמכם קודם ושמרו על שיחות קצרות.' },
      ],
    },
  },
  checksBefore: [
    { title: 'היסטוריית מכירות', body: `מוצרים ששואלים שם של רובוט מוכר הם לעתים קרובות בלי הזמנות בכלל. לכל מוצר כאן יש לפחות ${MIN_ORDERS}.` },
    { title: 'מדבר או רק מגיב', body: 'אם הוא אמור לענות על שאלות, בדף המוצר צריכים להופיע מיקרופון ושיחה קולית. הרבה חיות מחמד שולחניות רק מגיבות.' },
    { title: 'לאן הקול שלכם הולך', body: 'רובוט שמדבר שולח את מה שאתם אומרים לשרת. רובוט שעובד בלי רשת לא שולח כלום.' },
  ],
  vatFaq: { question: 'משלמים מע״מ על ההזמנה?', answer: `על הזמנה אישית בשווי של עד $${DUTY_FREE_THRESHOLD_USD} אין מע״מ. מעל הסכום הזה משלמים מע״מ של ${Math.round(IL_VAT_RATE * 100)}%, וחלק מהרובוטים כאן עולים יותר.` },
  ui: {
    talks: 'מדבר', online: 'צריך אינטרנט', fits: 'מתאים ל', whichKind: 'איזה סוג מתאים לכם', beforeOrder: 'לפני שמזמינים', whatItDoes: 'מה הם באמת עושים', faqTitle: 'שאלות נפוצות',
    ourPick: 'הבחירה שלנו', buy: 'לצפייה באליאקספרס', seeAll: (n) => `לכל ה-${n}`, others: 'עוד מוצרים עם היסטוריית מכירות', otherKinds: 'סוגים אחרים של רובוטים שולחניים',
    orders: (n) => `${n} הזמנות`, positive: (n) => `${n}% משוב חיובי`, stars: (avg, n) => `${avg} מתוך 5, לפי ${n} דירוגים`,
    priceRange: (min, max) => (min === max ? min : `מ-${min} עד ${max}`), todayRange: (r) => `המוצרים כאן עולים ${r} לפני משלוח.`, beforeShipping: 'לפני משלוח', checkedAt: (w) => `המחיר נבדק ב-${w}`,
    sellerPhoto: 'התמונה של המוכר.', fromBuyers: 'קונה כתב', reviewsSource: 'ביקורת מאליאקספרס, כולל תרגום אוטומטי שלהם.',
    affiliate: 'קישור שותפים: אם תקנו דרכו, שופלי עשויה לקבל עמלה.',
    how: 'איך בחרנו:', howBody: howHe,
    none: 'אף מוצר מהסוג הזה לא עמד בכלל שלנו כרגע. נסו שוב מאוחר יותר.',
    privacyNote: 'חוקר אבטחה דיווח באוקטובר 2026 ששיחות מרובוטי Eiliko היו גלויות בענן של היצרן.',
    sources: 'מקורות', sourcesRead: (w) => `נקראו ב-${w}.`, histogram: 'התפלגות הדירוגים',
  },
};

export const deskRobotCopy = (lang: string): DeskRobotCopy => (lang === 'he' ? HE : EN);
