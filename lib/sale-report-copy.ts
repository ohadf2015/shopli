/**
 * Copy for the 12.12 report. Every figure in a sentence is passed in from
 * lib/sale-report.ts (counts, percentages, dates, thresholds): nothing here
 * types a number a report computes.
 */

import { SITE_NAME, SITE_URL } from './seo';
import {
  MIN_BASELINE_READINGS,
  MIN_EARLIER_READINGS,
  MIN_JUDGED,
  MIN_RUNUP_READINGS,
  RAISE_MIN_PCT,
  REAL_DROP_MIN_PCT,
  SALE_REPORT,
  VISIBLE_CUT_PCT,
  type SaleReport,
} from './sale-report';

export type SaleReportLang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';

export const SALE_REPORT_SLUG = 'aliexpress-12-12-fake-discounts';
export const saleReportPath = `/${SALE_REPORT_SLUG}`;

/** Regions whose report is indexed and listed in the sitemap even before it has figures: the ones that were not withdrawn. */
export const SALE_REPORT_INDEXED_REGIONS = ['us'] as const;

interface Days {
  baselineFrom: string;
  baselineTo: string;
  runUpFrom: string;
  earlierTo: string;
  saleFrom: string;
  saleTo: string;
  main: string;
}

export interface SaleReportCopy {
  title: string;
  /** Short name for links and breadcrumbs. */
  name: string;
  description: (r: SaleReport) => string;
  eyebrow: string;
  h1: string;
  lead: string;
  statusWaiting: string;
  withdrawn: { title: string; body: (from: string, to: string) => string };
  waitingBody: (baselined: number, d: Days) => string;
  statusLive: (asOf: string, d: Days) => string;
  statusFinal: (asOf: string) => string;
  statsTitle: string;
  stat: { judged: string; real: string; inflated: string; dearer: string; flat: string };
  summary: (r: SaleReport) => string[];
  picksTitle: string;
  picksSub: (min: number, rating: number) => string;
  picksNone: string;
  pickLine: (sale: string, usual: string, pct: number) => string;
  pickDay: (day: string, perDay: number) => string;
  inflatedTitle: string;
  inflatedSub: (raise: number, cut: number, drop: number) => string;
  inflatedLine: (usual: string, runUp: string, sale: string, day: string) => string;
  inflatedRise: (pct: number) => string;
  methodTitle: string;
  method: (d: Days) => string[];
  limits: string;
  related: { weekly: string; trending: string };
  breadcrumbBlog: string;
  home: string;
  promo: { title: string; body: string };
  datasetName: string;
}

const COPY: Record<SaleReportLang, SaleReportCopy> = {
  en: {
    title: 'AliExpress 12.12: Fake Discounts vs Real Price Drops | Shopli',
    name: 'The 12.12 report',
    description: (r) =>
      r.status === 'waiting'
        ? 'We recorded the price of thousands of AliExpress products before the 12.12 sale. The report shows which discounts were real and which price was raised first.'
        : `Of ${r.stats.judged} AliExpress products we tracked before 12.12, ${r.stats.real} were really cheaper on sale days and ${r.stats.inflated} had been raised first. Method included.`,
    eyebrow: 'Sale report',
    h1: 'AliExpress 12.12: which discounts were real',
    lead: 'The red percentage on a sale listing is measured against a price the seller chooses. We measure something else: each product against the prices we recorded for it every day before the sale.',
    withdrawn: {
      title: 'We withdrew the figures for this region',
      body: (a, b) =>
        `The prices we recorded from ${a} to ${b} were not the prices shown to buyers in this region, so they cannot tell which discounts were real here. We now record the price each region's buyers see.`,
    },
    statusWaiting: 'The report fills in as sale-day prices are recorded',
    waitingBody: (n, d) =>
      `12.12 itself is on ${d.main}, and the report is complete once ${d.saleTo} is recorded. Until enough products have a sale-day price, we show no figures rather than guess. ${n > 0 ? `So far ${n} products have the ${MIN_BASELINE_READINGS} or more priced days before the sale that we need to judge them.` : ''}`.trim(),
    statusLive: (a, d) => `Updated with prices recorded up to ${a}. It keeps updating until ${d.saleTo}, then stays fixed.`,
    statusFinal: (a) => `Final. The last sale-day prices were recorded on ${a}.`,
    statsTitle: 'What the records show',
    stat: {
      judged: 'products judged',
      real: 'really cheaper than usual',
      inflated: 'raised first, then cut',
      dearer: 'dearer than usual',
      flat: 'about the usual price',
    },
    summary: (r) => {
      const s = r.stats;
      const lines = [
        `We could compare ${s.judged} products: each one has at least ${MIN_BASELINE_READINGS} priced days before the sale and a price recorded on a sale day.`,
        `${s.real} of them (${share(s.real, s.judged)}%) were at least ${REAL_DROP_MIN_PCT}% under their own usual price. ${s.inflated} (${share(s.inflated, s.judged)}%) had raised their price in the week before the sale and then cut it, without ending up ${REAL_DROP_MIN_PCT}% under the usual price.`,
        `${s.dearer} were ${REAL_DROP_MIN_PCT}% or more above their usual price on sale days, and ${s.flat} sat close to it.`,
      ];
      if (s.medianVsUsualPct != null)
        lines.push(
          s.medianVsUsualPct < 0
            ? `The typical product was ${Math.abs(s.medianVsUsualPct)}% below its usual price.`
            : s.medianVsUsualPct > 0
              ? `The typical product was ${s.medianVsUsualPct}% above its usual price.`
              : 'The typical product was at its usual price.'
        );
      return lines;
    },
    picksTitle: 'Real drops you can still get',
    picksSub: (min, rating) =>
      `At least ${min}% under the product's own usual price, priced in the latest record, ${rating}% positive feedback or better, and people are buying it.`,
    picksNone: 'No product clears the bar in the latest record. That happens: most sale prices are the usual price.',
    pickLine: (sale, usual, pct) => `${sale} on sale days, ${pct}% below its usual ${usual}.`,
    pickDay: (day, perDay) => `Price recorded ${day}. About ${perDay} orders a day.`,
    inflatedTitle: 'Raised first, then cut',
    inflatedSub: (raise, cut, drop) =>
      `The price in the week before the sale was ${raise}% or more above its earlier price, the sale price is ${cut}% or more below that, and it is not ${drop}% under the usual price. These are examples, not buy recommendations.`,
    inflatedLine: (usual, runUp, sale, day) => `Usually ${usual}. ${runUp} in the week before the sale. ${sale} on ${day}.`,
    inflatedRise: (pct) => `Price went up ${pct}% before the sale.`,
    methodTitle: 'How we measured',
    method: (d) => [
      `Every day we record each product's price and order count. Readings from ${d.baselineFrom} to ${d.baselineTo} are the before-sale record. A product needs at least ${MIN_BASELINE_READINGS} priced days in it to be judged.`,
      `Usual price: the median of the before-sale readings.`,
      `Sale price: the latest reading from ${d.saleFrom} to ${d.saleTo}. Readings in between are left out because the sale opens at different times in different regions.`,
      `Really cheaper: the sale price is at least ${REAL_DROP_MIN_PCT}% under the usual price.`,
      `Raised first, then cut: the median of ${d.runUpFrom} to ${d.baselineTo} is at least ${RAISE_MIN_PCT}% above the median of ${d.baselineFrom} to ${d.earlierTo}, the sale price is at least ${VISIBLE_CUT_PCT}% below the run-up price, and it is not a real drop. This needs ${MIN_RUNUP_READINGS} readings in the run-up and ${MIN_EARLIER_READINGS} earlier ones.`,
      `Figures appear once ${MIN_JUDGED} products can be judged. Seller list prices and discount stickers are never used.`,
    ],
    limits: 'We record one price per product per day, so a coupon applied at checkout or a price that changed and changed back within a day does not show here. The earlier days may include other sales, which is why we show the usual price next to every number.',
    related: { weekly: 'The Shopli Weekly: what is selling and what really got cheaper', trending: 'Trending on AliExpress' },
    breadcrumbBlog: 'Blog',
    home: 'Home',
    promo: { title: 'AliExpress 12.12: which discounts were real', body: 'Each product against its own recorded prices from before the sale.' },
    datasetName: 'AliExpress 12.12: sale prices against prices recorded before the sale',
  },
  he: {
    title: 'מבצע 12.12 באליאקספרס: הנחות מנופחות מול ירידות מחיר אמיתיות | שופלי',
    name: 'דוח 12.12',
    description: (r) =>
      r.status === 'waiting'
        ? 'רשמנו את המחיר של אלפי מוצרים באליאקספרס לפני מבצע 12.12. הדוח מראה אילו הנחות היו אמיתיות ואילו מוצרים התייקרו קודם.'
        : `מתוך ${r.stats.judged} מוצרים שעקבנו אחריהם לפני 12.12, ${r.stats.real} היו באמת זולים בימי המבצע ו-${r.stats.inflated} התייקרו קודם. כולל שיטת החישוב.`,
    eyebrow: 'דוח מבצע',
    h1: 'מבצע 12.12 באליאקספרס: אילו הנחות היו אמיתיות',
    lead: 'אחוז ההנחה האדום במודעה נמדד מול מחיר שהמוכר בחר. אנחנו מודדים משהו אחר: כל מוצר מול המחירים שרשמנו לו בכל יום לפני המבצע.',
    withdrawn: {
      title: 'הסרנו את הנתונים של הדוח לאזור הזה',
      body: (a, b) =>
        `המחירים שרשמנו בין ${a} ל-${b} לא היו המחירים שהוצגו לקונים באזור הזה, ולכן אי אפשר ללמוד מהם אילו הנחות היו אמיתיות כאן. עכשיו אנחנו רושמים את המחיר שהקונים בכל אזור רואים בפועל.`,
    },
    statusWaiting: 'הדוח מתמלא ככל שמחירי ימי המבצע נרשמים',
    waitingBody: (n, d) =>
      `12.12 עצמו ב-${d.main}, והדוח יושלם אחרי שיירשמו מחירי היום האחרון, ${d.saleTo}. עד שיהיה מחיר ביום מבצע לכמות מספיקה של מוצרים, לא נציג מספרים ולא ננחש. ${n > 0 ? `בינתיים ל-${n} מוצרים יש ${MIN_BASELINE_READINGS} ימי מחיר או יותר לפני המבצע, כמה שצריך כדי לשפוט אותם.` : ''}`.trim(),
    statusLive: (a, d) => `מעודכן עם מחירים שנרשמו עד ${a}. הדוח ממשיך להתעדכן עד ${d.saleTo} ואז נשאר קבוע.`,
    statusFinal: (a) => `סופי. מחירי ימי המבצע האחרונים נרשמו ב-${a}.`,
    statsTitle: 'מה מראים הרישומים',
    stat: {
      judged: 'מוצרים שנבדקו',
      real: 'באמת זולים מהרגיל',
      inflated: 'התייקרו קודם ואז הוזלו',
      dearer: 'יקרים מהרגיל',
      flat: 'קרוב למחיר הרגיל',
    },
    summary: (r) => {
      const s = r.stats;
      const lines = [
        `הצלחנו להשוות ${s.judged} מוצרים: לכל אחד יש לפחות ${MIN_BASELINE_READINGS} ימי מחיר לפני המבצע ומחיר שנרשם ביום מבצע.`,
        `${s.real} מהם (${share(s.real, s.judged)}%) היו זולים ב-${REAL_DROP_MIN_PCT}% ומעלה מהמחיר הרגיל שלהם עצמם. ${s.inflated} (${share(s.inflated, s.judged)}%) העלו את המחיר בשבוע שלפני המבצע ואז הורידו אותו, בלי להגיע ל-${REAL_DROP_MIN_PCT}% מתחת למחיר הרגיל.`,
        `${s.dearer} היו יקרים ב-${REAL_DROP_MIN_PCT}% ומעלה מהמחיר הרגיל בימי המבצע, ו-${s.flat} היו קרובים אליו.`,
      ];
      if (s.medianVsUsualPct != null)
        lines.push(
          s.medianVsUsualPct < 0
            ? `המוצר הטיפוסי היה זול ב-${Math.abs(s.medianVsUsualPct)}% מהמחיר הרגיל שלו.`
            : s.medianVsUsualPct > 0
              ? `המוצר הטיפוסי היה יקר ב-${s.medianVsUsualPct}% מהמחיר הרגיל שלו.`
              : 'המוצר הטיפוסי היה במחיר הרגיל שלו.'
        );
      return lines;
    },
    picksTitle: 'ירידות מחיר אמיתיות שעוד אפשר לקבל',
    picksSub: (min, rating) =>
      `זולים ב-${min}% ומעלה מהמחיר הרגיל של המוצר עצמו, עם מחיר ברישום האחרון, ${rating}% משוב חיובי ומעלה, ואנשים באמת קונים אותם.`,
    picksNone: 'ברישום האחרון אף מוצר לא עובר את הרף. זה קורה: רוב מחירי המבצע הם המחיר הרגיל.',
    pickLine: (sale, usual, pct) => `${sale} בימי המבצע, ${pct}% מתחת למחיר הרגיל של ${usual}.`,
    pickDay: (day, perDay) => `המחיר נרשם ב-${day}. כ-${perDay} הזמנות ביום.`,
    inflatedTitle: 'התייקרו קודם ואז הוזלו',
    inflatedSub: (raise, cut, drop) =>
      `המחיר בשבוע שלפני המבצע היה גבוה ב-${raise}% ומעלה ממחירו הקודם, מחיר המבצע נמוך ממנו ב-${cut}% ומעלה, ועדיין לא ${drop}% מתחת למחיר הרגיל. אלה דוגמאות ולא המלצות קנייה.`,
    inflatedLine: (usual, runUp, sale, day) => `בדרך כלל ${usual}. ${runUp} בשבוע שלפני המבצע. ${sale} ב-${day}.`,
    inflatedRise: (pct) => `המחיר עלה ב-${pct}% לפני המבצע.`,
    methodTitle: 'איך מדדנו',
    method: (d) => [
      `כל יום אנחנו רושמים את המחיר ומספר ההזמנות של כל מוצר. הרישומים מ-${d.baselineFrom} עד ${d.baselineTo} הם התיעוד שלפני המבצע. כדי לשפוט מוצר צריך בו לפחות ${MIN_BASELINE_READINGS} ימי מחיר.`,
      'המחיר הרגיל: החציון של הרישומים שלפני המבצע.',
      `מחיר המבצע: הרישום האחרון מ-${d.saleFrom} עד ${d.saleTo}. הימים שביניהם לא נכללים, כי המבצע נפתח בשעות שונות באזורים שונים.`,
      `באמת זול: מחיר המבצע נמוך ב-${REAL_DROP_MIN_PCT}% ומעלה מהמחיר הרגיל.`,
      `התייקר קודם ואז הוזל: החציון מ-${d.runUpFrom} עד ${d.baselineTo} גבוה ב-${RAISE_MIN_PCT}% ומעלה מהחציון מ-${d.baselineFrom} עד ${d.earlierTo}, מחיר המבצע נמוך ב-${VISIBLE_CUT_PCT}% ומעלה ממחיר השבוע שלפני המבצע, והוא לא ירידה אמיתית. לשם כך צריך ${MIN_RUNUP_READINGS} רישומים בשבוע שלפני המבצע ו-${MIN_EARLIER_READINGS} רישומים קודמים.`,
      `מספרים מופיעים כשאפשר לשפוט ${MIN_JUDGED} מוצרים. מחירי מחירון של מוכרים ומדבקות הנחה לא משמשים אותנו אף פעם.`,
    ],
    limits: 'אנחנו רושמים מחיר אחד ביום לכל מוצר, ולכן קופון שמוחל בקופה, או מחיר שהשתנה וחזר באותו יום, לא מופיעים כאן. הימים המוקדמים עשויים לכלול מבצעים אחרים, ולכן ליד כל מספר מופיע המחיר הרגיל.',
    related: { weekly: 'שופלי השבועי: מה נמכר ומה באמת התייקר או הוזל', trending: 'מה חם עכשיו באליאקספרס' },
    breadcrumbBlog: 'בלוג',
    home: 'דף הבית',
    promo: { title: 'מבצע 12.12 באליאקספרס: אילו הנחות היו אמיתיות', body: 'כל מוצר מול המחירים שרשמנו לו לפני המבצע.' },
    datasetName: 'מבצע 12.12 באליאקספרס: מחירי מבצע מול מחירים שנרשמו לפני המבצע',
  },
  fr: {
    title: 'AliExpress 12.12 : fausses réductions ou vraies baisses de prix | Shopli',
    name: 'Le rapport 12.12',
    description: (r) =>
      r.status === 'waiting'
        ? 'Nous avons relevé le prix de milliers de produits AliExpress avant les soldes 12.12. Le rapport montre quelles réductions étaient réelles et quels prix avaient été relevés.'
        : `Sur ${r.stats.judged} produits AliExpress suivis avant le 12.12, ${r.stats.real} étaient vraiment moins chers pendant les soldes et ${r.stats.inflated} avaient d’abord augmenté. Méthode incluse.`,
    eyebrow: 'Rapport des soldes',
    h1: 'AliExpress 12.12 : quelles réductions étaient réelles',
    lead: 'Le pourcentage rouge d’une annonce se calcule par rapport à un prix choisi par le vendeur. Nous mesurons autre chose : chaque produit face aux prix que nous avons relevés chaque jour avant les soldes.',
    withdrawn: {
      title: 'Nous avons retiré les chiffres pour cette région',
      body: (a, b) =>
        `Les prix relevés du ${a} au ${b} n'étaient pas ceux affichés aux acheteurs de cette région. Ils ne permettent donc pas de dire quelles réductions étaient réelles ici. Nous relevons désormais le prix que voient les acheteurs de chaque région.`,
    },
    statusWaiting: 'Le rapport se remplit à mesure que les prix des jours de soldes sont relevés',
    waitingBody: (n, d) =>
      `Le 12.12 tombe le ${d.main} et le rapport est complet une fois le ${d.saleTo} relevé. Tant que trop peu de produits ont un prix en période de soldes, nous n’affichons aucun chiffre plutôt que de deviner. ${n > 0 ? `Pour l’instant, ${n} produits ont au moins ${MIN_BASELINE_READINGS} jours de prix avant les soldes, le minimum pour les juger.` : ''}`.trim(),
    statusLive: (a, d) => `Mis à jour avec les prix relevés jusqu’au ${a}. Il continue de se mettre à jour jusqu’au ${d.saleTo}, puis reste figé.`,
    statusFinal: (a) => `Version finale. Les derniers prix des soldes ont été relevés le ${a}.`,
    statsTitle: 'Ce que montrent nos relevés',
    stat: {
      judged: 'produits comparés',
      real: 'vraiment moins chers que d’habitude',
      inflated: 'augmentés puis baissés',
      dearer: 'plus chers que d’habitude',
      flat: 'proches du prix habituel',
    },
    summary: (r) => {
      const s = r.stats;
      const lines = [
        `Nous avons pu comparer ${s.judged} produits : chacun a au moins ${MIN_BASELINE_READINGS} jours de prix avant les soldes et un prix relevé un jour de soldes.`,
        `${s.real} d’entre eux (${share(s.real, s.judged)} %) étaient au moins ${REAL_DROP_MIN_PCT} % sous leur propre prix habituel. ${s.inflated} (${share(s.inflated, s.judged)} %) avaient augmenté leur prix la semaine précédant les soldes, puis l’avaient baissé sans passer ${REAL_DROP_MIN_PCT} % sous le prix habituel.`,
        `${s.dearer} étaient ${REAL_DROP_MIN_PCT} % ou plus au-dessus de leur prix habituel les jours de soldes, et ${s.flat} en restaient proches.`,
      ];
      if (s.medianVsUsualPct != null)
        lines.push(
          s.medianVsUsualPct < 0
            ? `Le produit typique était ${Math.abs(s.medianVsUsualPct)} % sous son prix habituel.`
            : s.medianVsUsualPct > 0
              ? `Le produit typique était ${s.medianVsUsualPct} % au-dessus de son prix habituel.`
              : 'Le produit typique était à son prix habituel.'
        );
      return lines;
    },
    picksTitle: 'De vraies baisses encore disponibles',
    picksSub: (min, rating) =>
      `Au moins ${min} % sous le prix habituel du produit, prix du dernier relevé, ${rating} % d’avis positifs ou plus, et des acheteurs réguliers.`,
    picksNone: 'Aucun produit ne passe le seuil dans le dernier relevé. C’est fréquent : la plupart des prix de soldes sont le prix habituel.',
    pickLine: (sale, usual, pct) => `${sale} les jours de soldes, ${pct} % sous son prix habituel de ${usual}.`,
    pickDay: (day, perDay) => `Prix relevé le ${day}. Environ ${perDay} commandes par jour.`,
    inflatedTitle: 'Augmentés puis baissés',
    inflatedSub: (raise, cut, drop) =>
      `Le prix de la semaine précédant les soldes était au moins ${raise} % au-dessus de son prix antérieur, le prix des soldes est au moins ${cut} % en dessous, sans être ${drop} % sous le prix habituel. Ce sont des exemples, pas des conseils d’achat.`,
    inflatedLine: (usual, runUp, sale, day) => `Habituellement ${usual}. ${runUp} la semaine avant les soldes. ${sale} le ${day}.`,
    inflatedRise: (pct) => `Le prix a augmenté de ${pct} % avant les soldes.`,
    methodTitle: 'Comment nous avons mesuré',
    method: (d) => [
      `Chaque jour, nous relevons le prix et le nombre de commandes de chaque produit. Les relevés du ${d.baselineFrom} au ${d.baselineTo} forment l’historique d’avant les soldes. Un produit doit y compter au moins ${MIN_BASELINE_READINGS} jours de prix pour être jugé.`,
      'Prix habituel : la médiane des relevés d’avant les soldes.',
      `Prix des soldes : le dernier relevé du ${d.saleFrom} au ${d.saleTo}. Les jours intermédiaires sont écartés, car les soldes s’ouvrent à des heures différentes selon les régions.`,
      `Vraiment moins cher : le prix des soldes est au moins ${REAL_DROP_MIN_PCT} % sous le prix habituel.`,
      `Augmenté puis baissé : la médiane du ${d.runUpFrom} au ${d.baselineTo} dépasse d’au moins ${RAISE_MIN_PCT} % celle du ${d.baselineFrom} au ${d.earlierTo}, le prix des soldes est au moins ${VISIBLE_CUT_PCT} % sous ce prix de la veille des soldes, et ce n’est pas une vraie baisse. Il faut ${MIN_RUNUP_READINGS} relevés dans la semaine précédente et ${MIN_EARLIER_READINGS} relevés antérieurs.`,
      `Les chiffres apparaissent quand ${MIN_JUDGED} produits peuvent être jugés. Les prix catalogue des vendeurs et les pastilles de réduction ne servent jamais.`,
    ],
    limits: 'Nous relevons un prix par produit et par jour : un coupon appliqué à la caisse, ou un prix modifié puis rétabli dans la même journée, n’apparaît pas ici. Les jours antérieurs peuvent inclure d’autres soldes, c’est pourquoi le prix habituel figure à côté de chaque chiffre.',
    related: { weekly: 'Le Shopli Weekly : ce qui se vend et ce qui a vraiment baissé', trending: 'Tendances AliExpress' },
    breadcrumbBlog: 'Blog',
    home: 'Accueil',
    promo: { title: 'AliExpress 12.12 : quelles réductions étaient réelles', body: 'Chaque produit face aux prix relevés avant les soldes.' },
    datasetName: 'AliExpress 12.12 : prix des soldes face aux prix relevés avant les soldes',
  },
  de: {
    title: 'AliExpress 12.12: Scheinrabatte oder echte Preissenkungen | Shopli',
    name: 'Der 12.12-Bericht',
    description: (r) =>
      r.status === 'waiting'
        ? 'Wir haben die Preise tausender AliExpress-Produkte vor dem 12.12-Sale erfasst. Der Bericht zeigt, welche Rabatte echt waren und welche Preise vorher erhöht wurden.'
        : `Von ${r.stats.judged} AliExpress-Produkten, die wir vor dem 12.12 beobachtet haben, waren ${r.stats.real} an Sale-Tagen wirklich günstiger und ${r.stats.inflated} vorher erhöht worden. Mit Methode.`,
    eyebrow: 'Sale-Bericht',
    h1: 'AliExpress 12.12: Welche Rabatte waren echt',
    lead: 'Der rote Prozentwert in einer Anzeige misst gegen einen Preis, den der Verkäufer selbst wählt. Wir messen etwas anderes: jedes Produkt gegen die Preise, die wir vor dem Sale jeden Tag erfasst haben.',
    withdrawn: {
      title: 'Wir haben die Zahlen für diese Region zurückgezogen',
      body: (a, b) =>
        `Die Preise, die wir vom ${a} bis ${b} erfasst haben, waren nicht die Preise, die Käufer in dieser Region gesehen haben. Daraus lässt sich nicht ableiten, welche Rabatte hier echt waren. Inzwischen erfassen wir den Preis, den Käufer in der jeweiligen Region sehen.`,
    },
    statusWaiting: 'Der Bericht füllt sich, sobald Preise von Sale-Tagen erfasst sind',
    waitingBody: (n, d) =>
      `Der 12.12 selbst ist am ${d.main}, und der Bericht ist vollständig, sobald der ${d.saleTo} erfasst ist. Solange zu wenige Produkte einen Preis an einem Sale-Tag haben, zeigen wir keine Zahlen, statt zu raten. ${n > 0 ? `Bisher haben ${n} Produkte mindestens ${MIN_BASELINE_READINGS} Preistage vor dem Sale, die wir zum Beurteilen brauchen.` : ''}`.trim(),
    statusLive: (a, d) => `Aktualisiert mit Preisen bis ${a}. Der Bericht wird bis ${d.saleTo} weiter aktualisiert und bleibt dann unverändert.`,
    statusFinal: (a) => `Endstand. Die letzten Sale-Preise wurden am ${a} erfasst.`,
    statsTitle: 'Was unsere Aufzeichnungen zeigen',
    stat: {
      judged: 'Produkte verglichen',
      real: 'wirklich günstiger als üblich',
      inflated: 'erst erhöht, dann gesenkt',
      dearer: 'teurer als üblich',
      flat: 'etwa zum üblichen Preis',
    },
    summary: (r) => {
      const s = r.stats;
      const lines = [
        `Wir konnten ${s.judged} Produkte vergleichen: Jedes hat mindestens ${MIN_BASELINE_READINGS} Preistage vor dem Sale und einen Preis von einem Sale-Tag.`,
        `${s.real} davon (${share(s.real, s.judged)} %) lagen mindestens ${REAL_DROP_MIN_PCT} % unter ihrem eigenen üblichen Preis. ${s.inflated} (${share(s.inflated, s.judged)} %) hatten den Preis in der Woche vor dem Sale erhöht und dann gesenkt, ohne ${REAL_DROP_MIN_PCT} % unter den üblichen Preis zu kommen.`,
        `${s.dearer} lagen an Sale-Tagen ${REAL_DROP_MIN_PCT} % oder mehr über ihrem üblichen Preis, ${s.flat} nah daran.`,
      ];
      if (s.medianVsUsualPct != null)
        lines.push(
          s.medianVsUsualPct < 0
            ? `Das typische Produkt lag ${Math.abs(s.medianVsUsualPct)} % unter seinem üblichen Preis.`
            : s.medianVsUsualPct > 0
              ? `Das typische Produkt lag ${s.medianVsUsualPct} % über seinem üblichen Preis.`
              : 'Das typische Produkt lag auf seinem üblichen Preis.'
        );
      return lines;
    },
    picksTitle: 'Echte Preissenkungen, die es noch gibt',
    picksSub: (min, rating) =>
      `Mindestens ${min} % unter dem üblichen Preis des Produkts, Preis aus der letzten Erfassung, ${rating} % positive Bewertungen oder mehr, und es wird tatsächlich gekauft.`,
    picksNone: 'In der letzten Erfassung erreicht kein Produkt die Schwelle. Das kommt vor: Die meisten Sale-Preise sind der übliche Preis.',
    pickLine: (sale, usual, pct) => `${sale} an Sale-Tagen, ${pct} % unter dem üblichen Preis von ${usual}.`,
    pickDay: (day, perDay) => `Preis erfasst am ${day}. Etwa ${perDay} Bestellungen pro Tag.`,
    inflatedTitle: 'Erst erhöht, dann gesenkt',
    inflatedSub: (raise, cut, drop) =>
      `Der Preis in der Woche vor dem Sale lag mindestens ${raise} % über dem früheren Preis, der Sale-Preis liegt mindestens ${cut} % darunter, aber nicht ${drop} % unter dem üblichen Preis. Das sind Beispiele, keine Kaufempfehlungen.`,
    inflatedLine: (usual, runUp, sale, day) => `Üblich ${usual}. ${runUp} in der Woche vor dem Sale. ${sale} am ${day}.`,
    inflatedRise: (pct) => `Der Preis stieg vor dem Sale um ${pct} %.`,
    methodTitle: 'So haben wir gemessen',
    method: (d) => [
      `Jeden Tag erfassen wir Preis und Bestellzahl jedes Produkts. Die Messwerte vom ${d.baselineFrom} bis ${d.baselineTo} sind die Aufzeichnung vor dem Sale. Ein Produkt braucht darin mindestens ${MIN_BASELINE_READINGS} Preistage, um beurteilt zu werden.`,
      'Üblicher Preis: der Median der Messwerte vor dem Sale.',
      `Sale-Preis: der letzte Messwert vom ${d.saleFrom} bis ${d.saleTo}. Die Tage dazwischen bleiben außen vor, weil der Sale in den Regionen zu unterschiedlichen Zeiten startet.`,
      `Wirklich günstiger: Der Sale-Preis liegt mindestens ${REAL_DROP_MIN_PCT} % unter dem üblichen Preis.`,
      `Erst erhöht, dann gesenkt: Der Median vom ${d.runUpFrom} bis ${d.baselineTo} liegt mindestens ${RAISE_MIN_PCT} % über dem Median vom ${d.baselineFrom} bis ${d.earlierTo}, der Sale-Preis liegt mindestens ${VISIBLE_CUT_PCT} % unter diesem Preis der Woche davor, und es ist keine echte Senkung. Dafür braucht es ${MIN_RUNUP_READINGS} Messwerte in der Woche davor und ${MIN_EARLIER_READINGS} frühere.`,
      `Zahlen erscheinen, sobald ${MIN_JUDGED} Produkte beurteilt werden können. Listenpreise von Verkäufern und Rabattsticker verwenden wir nie.`,
    ],
    limits: 'Wir erfassen einen Preis pro Produkt und Tag. Ein Gutschein an der Kasse oder ein Preis, der sich am selben Tag änderte und zurückkam, taucht hier nicht auf. Die früheren Tage können andere Sales enthalten, deshalb steht neben jeder Zahl der übliche Preis.',
    related: { weekly: 'Der Shopli Weekly: Was sich verkauft und was wirklich günstiger wurde', trending: 'Im Trend auf AliExpress' },
    breadcrumbBlog: 'Blog',
    home: 'Startseite',
    promo: { title: 'AliExpress 12.12: Welche Rabatte waren echt', body: 'Jedes Produkt gegen die Preise, die wir vor dem Sale erfasst haben.' },
    datasetName: 'AliExpress 12.12: Sale-Preise gegen die vor dem Sale erfassten Preise',
  },
  es: {
    title: 'AliExpress 12.12: descuentos falsos o bajadas de precio reales | Shopli',
    name: 'El informe 12.12',
    description: (r) =>
      r.status === 'waiting'
        ? 'Registramos el precio de miles de productos de AliExpress antes de las ofertas del 12.12. El informe muestra qué descuentos eran reales y qué precios se habían subido antes.'
        : `De ${r.stats.judged} productos de AliExpress que seguimos antes del 12.12, ${r.stats.real} fueron realmente más baratos en los días de oferta y ${r.stats.inflated} habían subido antes. Con el método.`,
    eyebrow: 'Informe de ofertas',
    h1: 'AliExpress 12.12: qué descuentos eran reales',
    lead: 'El porcentaje rojo de un anuncio se mide contra un precio que elige el vendedor. Nosotros medimos otra cosa: cada producto frente a los precios que registramos cada día antes de las ofertas.',
    withdrawn: {
      title: 'Hemos retirado las cifras de esta región',
      body: (a, b) =>
        `Los precios que registramos del ${a} al ${b} no eran los que veían los compradores de esta región, así que no sirven para saber qué descuentos eran reales aquí. Ahora registramos el precio que ven los compradores de cada región.`,
    },
    statusWaiting: 'El informe se completa a medida que se registran precios de los días de oferta',
    waitingBody: (n, d) =>
      `El 12.12 cae el ${d.main} y el informe queda completo cuando se registre el ${d.saleTo}. Mientras haya pocos productos con precio en días de oferta, no mostramos cifras en vez de adivinar. ${n > 0 ? `Por ahora ${n} productos tienen al menos ${MIN_BASELINE_READINGS} días de precio antes de las ofertas, lo mínimo para juzgarlos.` : ''}`.trim(),
    statusLive: (a, d) => `Actualizado con precios registrados hasta el ${a}. Sigue actualizándose hasta el ${d.saleTo} y después queda fijo.`,
    statusFinal: (a) => `Versión final. Los últimos precios de oferta se registraron el ${a}.`,
    statsTitle: 'Lo que muestran los registros',
    stat: {
      judged: 'productos comparados',
      real: 'realmente más baratos que lo normal',
      inflated: 'subidos antes y rebajados después',
      dearer: 'más caros que lo normal',
      flat: 'cerca del precio habitual',
    },
    summary: (r) => {
      const s = r.stats;
      const lines = [
        `Pudimos comparar ${s.judged} productos: cada uno tiene al menos ${MIN_BASELINE_READINGS} días de precio antes de las ofertas y un precio registrado en un día de oferta.`,
        `${s.real} de ellos (${share(s.real, s.judged)} %) estaban al menos un ${REAL_DROP_MIN_PCT} % por debajo de su propio precio habitual. ${s.inflated} (${share(s.inflated, s.judged)} %) habían subido el precio la semana anterior a las ofertas y luego lo bajaron, sin quedar un ${REAL_DROP_MIN_PCT} % por debajo del precio habitual.`,
        `${s.dearer} estaban un ${REAL_DROP_MIN_PCT} % o más por encima de su precio habitual en los días de oferta, y ${s.flat} cerca de él.`,
      ];
      if (s.medianVsUsualPct != null)
        lines.push(
          s.medianVsUsualPct < 0
            ? `El producto típico estaba un ${Math.abs(s.medianVsUsualPct)} % por debajo de su precio habitual.`
            : s.medianVsUsualPct > 0
              ? `El producto típico estaba un ${s.medianVsUsualPct} % por encima de su precio habitual.`
              : 'El producto típico estaba en su precio habitual.'
        );
      return lines;
    },
    picksTitle: 'Bajadas reales que aún puedes aprovechar',
    picksSub: (min, rating) =>
      `Al menos un ${min} % por debajo del precio habitual del producto, con precio del último registro, ${rating} % de valoraciones positivas o más, y gente que realmente lo compra.`,
    picksNone: 'Ningún producto supera el listón en el último registro. Pasa: la mayoría de los precios de oferta son el precio habitual.',
    pickLine: (sale, usual, pct) => `${sale} en los días de oferta, un ${pct} % por debajo de su precio habitual de ${usual}.`,
    pickDay: (day, perDay) => `Precio registrado el ${day}. Unos ${perDay} pedidos al día.`,
    inflatedTitle: 'Subidos antes y rebajados después',
    inflatedSub: (raise, cut, drop) =>
      `El precio de la semana anterior a las ofertas estaba al menos un ${raise} % por encima de su precio anterior, el precio de oferta queda al menos un ${cut} % por debajo, sin llegar a un ${drop} % bajo el precio habitual. Son ejemplos, no recomendaciones de compra.`,
    inflatedLine: (usual, runUp, sale, day) => `Habitual ${usual}. ${runUp} la semana antes de las ofertas. ${sale} el ${day}.`,
    inflatedRise: (pct) => `El precio subió un ${pct} % antes de las ofertas.`,
    methodTitle: 'Cómo lo medimos',
    method: (d) => [
      `Cada día registramos el precio y el número de pedidos de cada producto. Las lecturas del ${d.baselineFrom} al ${d.baselineTo} son el registro previo a las ofertas. Un producto necesita al menos ${MIN_BASELINE_READINGS} días de precio en él para ser juzgado.`,
      'Precio habitual: la mediana de las lecturas previas a las ofertas.',
      `Precio de oferta: la última lectura del ${d.saleFrom} al ${d.saleTo}. Los días intermedios se dejan fuera porque las ofertas abren a horas distintas según la región.`,
      `Realmente más barato: el precio de oferta está al menos un ${REAL_DROP_MIN_PCT} % por debajo del precio habitual.`,
      `Subido antes y rebajado después: la mediana del ${d.runUpFrom} al ${d.baselineTo} supera en al menos un ${RAISE_MIN_PCT} % la mediana del ${d.baselineFrom} al ${d.earlierTo}, el precio de oferta está al menos un ${VISIBLE_CUT_PCT} % por debajo de ese precio de la semana previa, y no es una bajada real. Hacen falta ${MIN_RUNUP_READINGS} lecturas en la semana previa y ${MIN_EARLIER_READINGS} anteriores.`,
      `Las cifras aparecen cuando se pueden juzgar ${MIN_JUDGED} productos. Los precios de lista de los vendedores y las etiquetas de descuento no se usan nunca.`,
    ],
    limits: 'Registramos un precio por producto y día, así que un cupón aplicado al pagar, o un precio que cambió y volvió en el mismo día, no aparece aquí. Los días anteriores pueden incluir otras ofertas, por eso mostramos el precio habitual junto a cada cifra.',
    related: { weekly: 'El Shopli Weekly: qué se vende y qué bajó de verdad', trending: 'Tendencias en AliExpress' },
    breadcrumbBlog: 'Blog',
    home: 'Inicio',
    promo: { title: 'AliExpress 12.12: qué descuentos eran reales', body: 'Cada producto frente a los precios que registramos antes de las ofertas.' },
    datasetName: 'AliExpress 12.12: precios de oferta frente a los precios registrados antes de las ofertas',
  },
  it: {
    title: 'AliExpress 12.12: sconti finti o veri cali di prezzo | Shopli',
    name: 'Il rapporto 12.12',
    description: (r) =>
      r.status === 'waiting'
        ? 'Abbiamo registrato il prezzo di migliaia di prodotti AliExpress prima dei saldi 12.12. Il rapporto mostra quali sconti erano veri e quali prezzi erano stati alzati prima.'
        : `Su ${r.stats.judged} prodotti AliExpress seguiti prima del 12.12, ${r.stats.real} costavano davvero meno nei giorni dei saldi e ${r.stats.inflated} erano stati alzati prima. Metodo incluso.`,
    eyebrow: 'Rapporto sui saldi',
    h1: 'AliExpress 12.12: quali sconti erano veri',
    lead: 'La percentuale rossa di un annuncio si misura rispetto a un prezzo scelto dal venditore. Noi misuriamo altro: ogni prodotto rispetto ai prezzi che abbiamo registrato ogni giorno prima dei saldi.',
    withdrawn: {
      title: 'Abbiamo ritirato i dati per questa regione',
      body: (a, b) =>
        `I prezzi registrati dal ${a} al ${b} non erano quelli mostrati agli acquirenti di questa regione, quindi non dicono quali sconti fossero reali qui. Ora registriamo il prezzo che vedono gli acquirenti di ogni regione.`,
    },
    statusWaiting: 'Il rapporto si compila man mano che vengono registrati i prezzi dei giorni di saldo',
    waitingBody: (n, d) =>
      `Il 12.12 cade il ${d.main} e il rapporto è completo quando viene registrato il ${d.saleTo}. Finché pochi prodotti hanno un prezzo in un giorno di saldo, non mostriamo cifre invece di tirare a indovinare. ${n > 0 ? `Per ora ${n} prodotti hanno almeno ${MIN_BASELINE_READINGS} giorni di prezzo prima dei saldi, il minimo per giudicarli.` : ''}`.trim(),
    statusLive: (a, d) => `Aggiornato con i prezzi registrati fino al ${a}. Continua ad aggiornarsi fino al ${d.saleTo}, poi resta fisso.`,
    statusFinal: (a) => `Versione finale. Gli ultimi prezzi dei saldi sono stati registrati il ${a}.`,
    statsTitle: 'Cosa mostrano le nostre rilevazioni',
    stat: {
      judged: 'prodotti confrontati',
      real: 'davvero più economici del solito',
      inflated: 'alzati prima, poi ribassati',
      dearer: 'più cari del solito',
      flat: 'vicini al prezzo abituale',
    },
    summary: (r) => {
      const s = r.stats;
      const lines = [
        `Abbiamo potuto confrontare ${s.judged} prodotti: ciascuno ha almeno ${MIN_BASELINE_READINGS} giorni di prezzo prima dei saldi e un prezzo registrato in un giorno di saldo.`,
        `${s.real} di questi (${share(s.real, s.judged)}%) erano almeno ${REAL_DROP_MIN_PCT}% sotto il proprio prezzo abituale. ${s.inflated} (${share(s.inflated, s.judged)}%) avevano alzato il prezzo nella settimana prima dei saldi e poi lo avevano abbassato, senza scendere ${REAL_DROP_MIN_PCT}% sotto il prezzo abituale.`,
        `${s.dearer} costavano ${REAL_DROP_MIN_PCT}% o più sopra il prezzo abituale nei giorni dei saldi, e ${s.flat} ci restavano vicini.`,
      ];
      if (s.medianVsUsualPct != null)
        lines.push(
          s.medianVsUsualPct < 0
            ? `Il prodotto tipico era ${Math.abs(s.medianVsUsualPct)}% sotto il suo prezzo abituale.`
            : s.medianVsUsualPct > 0
              ? `Il prodotto tipico era ${s.medianVsUsualPct}% sopra il suo prezzo abituale.`
              : 'Il prodotto tipico era al suo prezzo abituale.'
        );
      return lines;
    },
    picksTitle: 'Veri cali che si possono ancora ottenere',
    picksSub: (min, rating) =>
      `Almeno ${min}% sotto il prezzo abituale del prodotto, con prezzo dell’ultima rilevazione, ${rating}% di feedback positivi o più, e qualcuno lo compra davvero.`,
    picksNone: 'Nell’ultima rilevazione nessun prodotto supera la soglia. Succede: la maggior parte dei prezzi dei saldi è il prezzo abituale.',
    pickLine: (sale, usual, pct) => `${sale} nei giorni dei saldi, ${pct}% sotto il prezzo abituale di ${usual}.`,
    pickDay: (day, perDay) => `Prezzo registrato il ${day}. Circa ${perDay} ordini al giorno.`,
    inflatedTitle: 'Alzati prima, poi ribassati',
    inflatedSub: (raise, cut, drop) =>
      `Il prezzo della settimana prima dei saldi era almeno ${raise}% sopra quello precedente, il prezzo dei saldi è almeno ${cut}% sotto, senza arrivare a ${drop}% sotto il prezzo abituale. Sono esempi, non consigli d’acquisto.`,
    inflatedLine: (usual, runUp, sale, day) => `Di solito ${usual}. ${runUp} la settimana prima dei saldi. ${sale} il ${day}.`,
    inflatedRise: (pct) => `Il prezzo è salito del ${pct}% prima dei saldi.`,
    methodTitle: 'Come abbiamo misurato',
    method: (d) => [
      `Ogni giorno registriamo prezzo e numero di ordini di ogni prodotto. Le rilevazioni dal ${d.baselineFrom} al ${d.baselineTo} sono lo storico prima dei saldi. Un prodotto deve avere almeno ${MIN_BASELINE_READINGS} giorni di prezzo per essere giudicato.`,
      'Prezzo abituale: la mediana delle rilevazioni prima dei saldi.',
      `Prezzo dei saldi: l’ultima rilevazione dal ${d.saleFrom} al ${d.saleTo}. I giorni intermedi sono esclusi perché i saldi aprono a orari diversi nelle varie regioni.`,
      `Davvero più economico: il prezzo dei saldi è almeno ${REAL_DROP_MIN_PCT}% sotto il prezzo abituale.`,
      `Alzato prima, poi ribassato: la mediana dal ${d.runUpFrom} al ${d.baselineTo} supera di almeno ${RAISE_MIN_PCT}% quella dal ${d.baselineFrom} al ${d.earlierTo}, il prezzo dei saldi è almeno ${VISIBLE_CUT_PCT}% sotto quel prezzo della settimana precedente, e non è un vero calo. Servono ${MIN_RUNUP_READINGS} rilevazioni nella settimana precedente e ${MIN_EARLIER_READINGS} precedenti.`,
      `Le cifre compaiono quando si possono giudicare ${MIN_JUDGED} prodotti. I prezzi di listino dei venditori e le etichette di sconto non vengono mai usati.`,
    ],
    limits: 'Registriamo un prezzo per prodotto al giorno: un coupon applicato alla cassa, o un prezzo cambiato e tornato indietro nello stesso giorno, qui non compare. I giorni precedenti possono includere altri saldi, ed è per questo che accanto a ogni cifra c’è il prezzo abituale.',
    related: { weekly: 'Lo Shopli Weekly: cosa si vende e cosa è davvero calato', trending: 'Di tendenza su AliExpress' },
    breadcrumbBlog: 'Blog',
    home: 'Home',
    promo: { title: 'AliExpress 12.12: quali sconti erano veri', body: 'Ogni prodotto rispetto ai prezzi registrati prima dei saldi.' },
    datasetName: 'AliExpress 12.12: prezzi dei saldi rispetto ai prezzi registrati prima dei saldi',
  },
  ru: {
    title: 'AliExpress 12.12: мнимые скидки и настоящее снижение цен | Shopli',
    name: 'Отчёт о 12.12',
    description: (r) =>
      r.status === 'waiting'
        ? 'Мы записывали цены тысяч товаров AliExpress до распродажи 12.12. Отчёт покажет, какие скидки были настоящими, а у каких товаров цену сначала подняли.'
        : `Из ${r.stats.judged} товаров AliExpress, за которыми мы следили до 12.12, ${r.stats.real} в дни распродажи действительно подешевели, а у ${r.stats.inflated} цену сначала подняли. С методикой.`,
    eyebrow: 'Отчёт о распродаже',
    h1: 'AliExpress 12.12: какие скидки были настоящими',
    lead: 'Красный процент в объявлении считается от цены, которую выбирает продавец. Мы измеряем другое: каждый товар сравнивается с ценами, которые мы записывали для него каждый день до распродажи.',
    withdrawn: {
      title: 'Мы убрали данные по этому региону',
      body: (a, b) =>
        `Цены, которые мы записывали с ${a} по ${b}, отличались от тех, что видели покупатели в этом регионе, поэтому по ним нельзя судить, какие скидки здесь были настоящими. Теперь мы записываем цену, которую видят покупатели каждого региона.`,
    },
    statusWaiting: 'Отчёт заполняется по мере записи цен в дни распродажи',
    waitingBody: (n, d) =>
      `Сама распродажа 12.12 приходится на ${d.main}, а отчёт будет полным, когда запишется ${d.saleTo}. Пока слишком мало товаров имеют цену в день распродажи, мы не показываем цифры и не гадаем. ${n > 0 ? `Пока у ${n} товаров есть не меньше ${MIN_BASELINE_READINGS} дней цен до распродажи, этого достаточно, чтобы их оценить.` : ''}`.trim(),
    statusLive: (a, d) => `Обновлено по ценам, записанным до ${a}. Отчёт обновляется до ${d.saleTo}, потом остаётся неизменным.`,
    statusFinal: (a) => `Итоговая версия. Последние цены распродажи записаны ${a}.`,
    statsTitle: 'Что показывают наши записи',
    stat: {
      judged: 'товаров сравнено',
      real: 'действительно дешевле обычного',
      inflated: 'сначала подорожали, потом подешевели',
      dearer: 'дороже обычного',
      flat: 'около обычной цены',
    },
    summary: (r) => {
      const s = r.stats;
      const lines = [
        `Мы смогли сравнить ${s.judged} товаров: у каждого не меньше ${MIN_BASELINE_READINGS} дней цен до распродажи и цена, записанная в день распродажи.`,
        `${s.real} из них (${share(s.real, s.judged)}%) были не менее чем на ${REAL_DROP_MIN_PCT}% ниже собственной обычной цены. У ${s.inflated} (${share(s.inflated, s.judged)}%) цену подняли за неделю до распродажи, а потом снизили, но не дошли до ${REAL_DROP_MIN_PCT}% ниже обычной цены.`,
        `${s.dearer} в дни распродажи стоили на ${REAL_DROP_MIN_PCT}% и более выше обычной цены, а ${s.flat} остались близко к ней.`,
      ];
      if (s.medianVsUsualPct != null)
        lines.push(
          s.medianVsUsualPct < 0
            ? `Типичный товар стоил на ${Math.abs(s.medianVsUsualPct)}% ниже своей обычной цены.`
            : s.medianVsUsualPct > 0
              ? `Типичный товар стоил на ${s.medianVsUsualPct}% выше своей обычной цены.`
              : 'Типичный товар стоил столько же, сколько обычно.'
        );
      return lines;
    },
    picksTitle: 'Настоящие снижения, которые ещё действуют',
    picksSub: (min, rating) =>
      `Не менее чем на ${min}% ниже обычной цены самого товара, цена из последней записи, ${rating}% положительных отзывов и выше, и его действительно покупают.`,
    picksNone: 'В последней записи ни один товар не проходит порог. Так бывает: большинство цен распродажи равны обычным.',
    pickLine: (sale, usual, pct) => `${sale} в дни распродажи, на ${pct}% ниже обычной цены ${usual}.`,
    pickDay: (day, perDay) => `Цена записана ${day}. Около ${perDay} заказов в день.`,
    inflatedTitle: 'Сначала подорожали, потом подешевели',
    inflatedSub: (raise, cut, drop) =>
      `Цена за неделю до распродажи была не менее чем на ${raise}% выше прежней, цена распродажи не менее чем на ${cut}% ниже неё, но не на ${drop}% ниже обычной цены. Это примеры, а не рекомендации к покупке.`,
    inflatedLine: (usual, runUp, sale, day) => `Обычно ${usual}. ${runUp} за неделю до распродажи. ${sale} ${day}.`,
    inflatedRise: (pct) => `Перед распродажей цена выросла на ${pct}%.`,
    methodTitle: 'Как мы измеряли',
    method: (d) => [
      `Каждый день мы записываем цену и число заказов каждого товара. Записи с ${d.baselineFrom} по ${d.baselineTo} — это история до распродажи. Чтобы оценить товар, в ней нужно не меньше ${MIN_BASELINE_READINGS} дней с ценой.`,
      'Обычная цена: медиана записей до распродажи.',
      `Цена распродажи: последняя запись с ${d.saleFrom} по ${d.saleTo}. Дни между ними не учитываются, потому что распродажа открывается в разное время в разных регионах.`,
      `Действительно дешевле: цена распродажи не менее чем на ${REAL_DROP_MIN_PCT}% ниже обычной.`,
      `Сначала подорожал, потом подешевел: медиана с ${d.runUpFrom} по ${d.baselineTo} не менее чем на ${RAISE_MIN_PCT}% выше медианы с ${d.baselineFrom} по ${d.earlierTo}, цена распродажи не менее чем на ${VISIBLE_CUT_PCT}% ниже цены недели до распродажи, и это не настоящее снижение. Нужно ${MIN_RUNUP_READINGS} записи за неделю до распродажи и ${MIN_EARLIER_READINGS} более ранних.`,
      `Цифры появляются, когда можно оценить ${MIN_JUDGED} товаров. Цены по прейскуранту продавцов и стикеры скидок мы не используем никогда.`,
    ],
    limits: 'Мы записываем одну цену на товар в день, поэтому купон, применённый при оплате, или цена, которая изменилась и вернулась в тот же день, здесь не видны. В более ранние дни могли идти другие распродажи, поэтому рядом с каждой цифрой мы показываем обычную цену.',
    related: { weekly: 'Shopli Weekly: что покупают и что действительно подешевело', trending: 'В тренде на AliExpress' },
    breadcrumbBlog: 'Блог',
    home: 'Главная',
    promo: { title: 'AliExpress 12.12: какие скидки были настоящими', body: 'Каждый товар сравнивается с ценами, записанными до распродажи.' },
    datasetName: 'AliExpress 12.12: цены распродажи и цены, записанные до неё',
  },
};

function share(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function saleReportCopy(lang: string | undefined): SaleReportCopy {
  return COPY[(lang as SaleReportLang) || 'en'] || COPY.en;
}

/** Display days (December 12) in the page's locale. Input is a YYYY-MM-DD UTC day. */
export function fmtSaleDay(day: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
  } catch {
    return day;
  }
}

export function saleReportDays(locale: string): Days {
  const R = SALE_REPORT;
  const f = (d: string) => fmtSaleDay(d, locale);
  const earlierTo = new Date(Date.parse(`${R.runUpFrom}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
  return {
    baselineFrom: f(R.baselineFrom),
    baselineTo: f(R.baselineTo),
    runUpFrom: f(R.runUpFrom),
    earlierTo: f(earlierTo),
    saleFrom: f(R.saleFrom),
    saleTo: f(R.saleTo),
    main: f(R.mainDay),
  };
}

export function fmtSaleMoney(n: number, currency: string, fallbackCurrency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || fallbackCurrency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return String(n);
  }
}

/** Article and Dataset structured data. Dataset appears only once the report has figures. No ratings or offers. */
export function saleReportJsonLd(args: { report: SaleReport | null; copy: SaleReportCopy; url: string; description: string; title: string }) {
  const { report, copy, url, description, title } = args;
  const R = SALE_REPORT;
  const modified = report?.asOf || R.baselineTo;
  const out: Record<string, unknown>[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: title,
      description,
      datePublished: R.baselineTo,
      dateModified: modified,
      author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.svg` } },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    },
  ];
  if (report && report.status !== 'waiting') {
    const s = report.stats;
    out.push({
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: copy.datasetName,
      description,
      url,
      creator: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      isAccessibleForFree: true,
      dateModified: modified,
      temporalCoverage: `${R.baselineFrom}/${R.saleTo}`,
      measurementTechnique: 'Daily recorded price per product, compared with the median of its own before-sale readings',
      variableMeasured: [
        { '@type': 'PropertyValue', name: 'Products judged', value: s.judged },
        { '@type': 'PropertyValue', name: 'Really cheaper than usual', value: s.real },
        { '@type': 'PropertyValue', name: 'Raised first, then cut', value: s.inflated },
        { '@type': 'PropertyValue', name: 'Dearer than usual', value: s.dearer },
        { '@type': 'PropertyValue', name: 'About the usual price', value: s.flat },
      ],
    });
  }
  return out;
}
