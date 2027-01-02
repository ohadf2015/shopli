/** Words on the trend pages, per language. Every number is passed in from what we recorded. */

export interface TrendCopy {
  title: (name: string, currency: string) => string;
  description: (name: string, count: number, currency: string) => string;
  /** Before our readings span enough days to print a sales rate. */
  titleNew: (name: string, currency: string) => string;
  descriptionNew: (name: string, count: number, currency: string) => string;
  /** The pick is at a good or fair price today, and when that can't be said. */
  h1: (name: string) => string;
  h1Pick: (name: string) => string;
  /** The stamps the trend pages word their own way; the others come from verdictLabel. */
  stampWait: string;
  stampNew: string;
  /** Why this one: at a fair price, when every one we would pick costs more than usual, and when prices can't be judged. */
  whyFair: string;
  whyWait: string;
  pickWhy: string;
  beforeShipping: string;
  checkedAt: (when: string) => string;
  perDay: (n: string) => string;
  orders: (n: string) => string;
  rating: (avg: string, n: number) => string;
  buy: string;
  seePage: string;
  affiliate: string;
  sellerPhoto: string;
  sellerVideo: string;
  rowsTitle: string;
  barNote: string;
  barLow: (price: string) => string;
  barHigh: (price: string) => string;
  bar: (low: string, usual: string, now: string, high: string) => string;
  facts: (pct: number, orders: string, perDay: string | null) => string;
  beforeTitle: string;
  sameModel: (model: string) => string;
  dutyShare: (price: string, pct: number) => string;
  checkout: string;
  notTested: string;
  priceChart: string;
  ordersChart: string;
  chartNote: (days: number) => string;
  cols: { price: string; perDay: string };
  buyersSay: string;
  praise: string;
  complaint: string;
  faqTitle: string;
  faq: {
    costQ: (name: string) => string;
    costA: (title: string, min: string, max: string, when: string) => string;
    bestQ: (name: string) => string;
    bestA: (title: string, n: string) => string;
    /** While no listing has a daily rate yet: the page's listing with the most AliExpress orders. */
    mostQ: (name: string) => string;
    mostA: (title: string, n: string, price: string) => string;
    /** On the hub, once per region. */
    pickQ: string;
    pickA: string;
    sellQ: string;
    sellA: string;
  };
  more: string;
  hubTitle: string;
  hubDescription: (names: string, count: number, currency: string) => string;
  hubH1: string;
  hubIntro: string;
  hubEmpty: string;
  hubLink: string;
}

const en: TrendCopy = {
  title: (name) => `${name} on AliExpress: Which One Is Fairly Priced Today`,
  description: (name, count, currency) => `We record the price of ${count} ${name} listings on AliExpress every day. See which one is at a fair price in ${currency} today, which to wait on, and our pick.`,
  titleNew: (name) => `${name} on AliExpress: Prices, Orders and Our Pick`,
  descriptionNew: (name, count, currency) => `${count} ${name} listings on AliExpress compared: today's price in ${currency}, how many orders each has had, and which one we would pick.`,
  h1: (name) => `${name}: the one to buy today`,
  h1Pick: (name) => `${name}: the one we would pick`,
  stampWait: 'Wait if you can',
  stampNew: 'Too new to judge',
  whyFair: 'Well rated, with enough orders, and at a fair price today.',
  whyWait: 'Well rated, with enough orders. It costs more than usual today, and so do the others we would pick from.',
  pickWhy: 'Well rated, with enough orders.',
  beforeShipping: 'before shipping',
  checkedAt: (when) => `Price checked ${when}`,
  perDay: (n) => `About ${n} sold a day, by our daily count`,
  orders: (n) => `${n} orders on AliExpress`,
  rating: (avg, n) => `${avg} out of 5 from ${n} buyer ratings`,
  buy: 'Buy on AliExpress',
  seePage: 'Price history and details',
  affiliate: 'Affiliate link: if you buy through it, Shopli may earn a commission at no extra cost to you.',
  sellerPhoto: "Seller's photo.",
  sellerVideo: "Seller's video",
  rowsTitle: 'Is each price good right now?',
  barNote: 'On each bar, the dark line is the usual price and the orange dot is the price today.',
  barLow: (price) => `${price} lowest`,
  barHigh: (price) => `${price} highest`,
  bar: (low, usual, now, high) => `Lowest ${low}, usual ${usual}, now ${now}, highest ${high}`,
  facts: (pct, orders, perDay) => `${pct}% of buyers positive, ${orders} orders${perDay ? `, about ${perDay} sold a day` : ''}.`,
  beforeTitle: 'Before you order',
  sameModel: (model) => `More than one seller here uses the model name ${model}. We haven't confirmed that the items are identical, so compare what comes in the box.`,
  dutyShare: (price, pct) => `On the cheapest one here, at ${price}, the duty would add ${pct}%.`,
  checkout: 'Prices here are before shipping. The AliExpress checkout shows the full total.',
  notTested: "We haven't tested these products. We go by buyer feedback, orders and the prices we record.",
  priceChart: 'Price of the top pick, as we recorded it',
  ordersChart: 'Orders per day of the top pick',
  chartNote: (days) => `From our own readings over the last ${days} days.`,
  cols: { price: 'Price', perDay: 'Sold a day' },
  buyersSay: 'What buyers say',
  praise: 'A buyer who liked it',
  complaint: 'A buyer who did not',
  faqTitle: 'Questions',
  faq: {
    costQ: (name) => `How much does a ${name.toLowerCase()} cost on AliExpress?`,
    costA: (title, min, max, when) => `The cheapest one here is ${title}, at ${min}. The most expensive costs ${max}. Prices are before shipping, checked on ${when}.`,
    bestQ: (name) => `Which ${name.toLowerCase()} sells the most right now?`,
    bestA: (title, n) => `${title} sells about ${n} a day by our daily count of its AliExpress orders.`,
    mostQ: (name) => `Which ${name.toLowerCase()} on this page has the most orders?`,
    mostA: (title, n, price) => `${title}. AliExpress shows ${n} orders for it, and it costs ${price} before shipping.`,
    pickQ: 'How is the top pick chosen?',
    pickA: 'We compare the buyer feedback and the order count AliExpress reports for every listing on a trend page with the prices we record every day. The pick is well rated, has enough orders and is at a fair price today when one is. It is never the one that pays us the most.',
    sellQ: 'Does Shopli sell these products?',
    sellA: 'No. Shopli links to the listing on AliExpress, where you buy from the seller. If you buy through our link, Shopli may earn a commission.',
  },
  more: 'Other trending products',
  hubTitle: 'Trending on AliExpress This Week',
  hubDescription: (names, count, currency) => `Trending on AliExpress this week: ${names}. ${count} product types with prices in ${currency}, orders and a top pick.`,
  hubH1: 'Trending this week',
  hubIntro: 'Each page is a product type selling faster by our daily count or taking off in shopping videos. We record the price and orders of its listings every day.',
  hubEmpty: 'No product type has enough readings yet. Pages appear here after a week of daily readings.',
  hubLink: 'Product types selling faster this week',
};

const he: TrendCopy = {
  title: (name) => `${name} באליאקספרס: מה במחיר טוב היום`,
  description: (name, count) => `אנחנו רושמים כל יום את המחיר של ${count} מוצרים מסוג ${name} באליאקספרס. כאן רואים מה במחיר הוגן היום, עם מה כדאי לחכות ובמה היינו בוחרים.`,
  titleNew: (name) => `${name} באליאקספרס: מחירים, הזמנות והבחירה שלנו`,
  descriptionNew: (name, count) => `השוואה של ${count} מוצרים מסוג ${name} באליאקספרס: המחיר היום, כמה הזמנות היו לכל אחד, ובמה היינו בוחרים.`,
  h1: (name) => `${name}: מה כדאי לקנות היום`,
  h1Pick: (name) => `${name}: במה היינו בוחרים`,
  stampWait: 'כדאי לחכות',
  stampNew: 'מוקדם לשפוט',
  whyFair: 'דירוג גבוה, מספיק הזמנות ומחיר הוגן היום.',
  whyWait: 'דירוג גבוה ומספיק הזמנות. היום המחיר גבוה מהרגיל, וכך גם אצל האחרים שהיינו בוחרים מהם.',
  pickWhy: 'דירוג גבוה ומספיק הזמנות.',
  beforeShipping: 'לפני משלוח',
  checkedAt: (when) => `המחיר נבדק ב-${when}`,
  perDay: (n) => `בערך ${n} נמכרים ביום, לפי הספירה היומית שלנו`,
  orders: (n) => `${n} הזמנות באליאקספרס`,
  rating: (avg, n) => `${avg} מתוך 5 לפי ${n} דירוגים של קונים`,
  buy: 'לקנייה באליאקספרס',
  seePage: 'היסטוריית מחירים ופרטים',
  affiliate: 'קישור שותפים: אם תקנו דרכו, שופלי עשויה לקבל עמלה, בלי עלות נוספת לכם.',
  sellerPhoto: 'תמונה של המוכר.',
  sellerVideo: 'סרטון של המוכר',
  rowsTitle: 'האם כל מחיר טוב עכשיו?',
  barNote: 'בכל פס, הקו הכהה הוא המחיר הרגיל והנקודה הכתומה היא המחיר היום.',
  barLow: (price) => `הכי נמוך ${price}`,
  barHigh: (price) => `הכי גבוה ${price}`,
  bar: (low, usual, now, high) => `הכי נמוך ${low}, רגיל ${usual}, עכשיו ${now}, הכי גבוה ${high}`,
  facts: (pct, orders, perDay) => `${pct}% מהקונים מרוצים, ${orders} הזמנות${perDay ? `, בערך ${perDay} נמכרים ביום` : ''}.`,
  beforeTitle: 'לפני שמזמינים',
  sameModel: (model) => `יותר ממוכר אחד כאן משתמש בשם הדגם ${model}. לא בדקנו אם המוצרים זהים, אז כדאי להשוות מה מגיע בקופסה.`,
  dutyShare: (price, pct) => `במוצר הזול ביותר כאן, ${price}, המכס מוסיף ${pct}%.`,
  checkout: 'המחירים כאן לפני משלוח. הסכום המלא מופיע בקופה של אליאקספרס.',
  notTested: 'לא בדקנו את המוצרים האלה בעצמנו. הבחירה לפי משוב הקונים, ההזמנות והמחירים שאנחנו רושמים.',
  priceChart: 'המחיר של הבחירה שלנו, כפי שרשמנו אותו',
  ordersChart: 'הזמנות ביום של הבחירה שלנו',
  chartNote: (days) => `לפי הרישום שלנו ב-${days} הימים האחרונים.`,
  cols: { price: 'מחיר', perDay: 'נמכרים ביום' },
  buyersSay: 'מה הקונים אומרים',
  praise: 'קונה שאהב',
  complaint: 'קונה שפחות אהב',
  faqTitle: 'שאלות',
  faq: {
    costQ: (name) => `כמה עולה ${name} באליאקספרס?`,
    costA: (title, min, max, when) => `המוצר הזול ביותר בעמוד: ${title}, ${min}. היקר ביותר עולה ${max}. המחירים לפני משלוח, נכון ל-${when}.`,
    bestQ: (name) => `איזה ${name} נמכר הכי הרבה עכשיו?`,
    bestA: (title, n) => `${title} נמכר בערך ${n} פעמים ביום, לפי הספירה היומית שלנו של ההזמנות באליאקספרס.`,
    mostQ: (name) => `${name}: מה הוזמן הכי הרבה מהמוצרים בעמוד?`,
    mostA: (title, n, price) => `${title}. באליאקספרס מופיעות ${n} הזמנות, והמחיר ${price} לפני משלוח.`,
    pickQ: 'איך נבחרת הבחירה שלנו?',
    pickA: 'אנחנו משווים את המשוב של הקונים ואת מספר ההזמנות שאליאקספרס מדווחת על כל מוצר בעמוד טרנד, יחד עם המחירים שאנחנו רושמים כל יום. הבחירה היא מוצר עם דירוג גבוה ומספיק הזמנות, ובמחיר הוגן היום כשיש כזה. זה אף פעם לא המוצר שמשלם לנו הכי הרבה.',
    sellQ: 'האם שופלי מוכרת את המוצרים האלה?',
    sellA: 'לא. שופלי מקשרת לעמוד המוצר באליאקספרס, ושם קונים מהמוכר. אם קונים דרך הקישור שלנו, שופלי עשויה לקבל עמלה.',
  },
  more: 'עוד מוצרים בטרנד',
  hubTitle: 'טרנדים באליאקספרס השבוע',
  hubDescription: (names, count) => `בטרנד באליאקספרס השבוע: ${names}. ${count} סוגי מוצרים עם מחירים, הזמנות והבחירה שלנו.`,
  hubH1: 'מה בטרנד השבוע',
  hubIntro: 'כל עמוד הוא סוג מוצר שנמכר מהר יותר לפי הספירה היומית שלנו או שתופס תאוצה בסרטוני קניות. אנחנו רושמים כל יום את המחיר ואת מספר ההזמנות.',
  hubEmpty: 'עדיין אין סוג מוצר עם מספיק רישומים. עמודים יופיעו כאן אחרי שבוע של רישום יומי.',
  hubLink: 'סוגי מוצרים שנמכרים מהר יותר השבוע',
};

const de: TrendCopy = {
  title: (name) => `${name} auf AliExpress: welches Angebot heute fair ist`,
  description: (name, count) => `Wir erfassen täglich den Preis von ${count} Angeboten für ${name} auf AliExpress. Hier siehst du, welches heute einen fairen Preis hat, wo du besser wartest und welches wir nehmen würden.`,
  titleNew: (name) => `${name} auf AliExpress: Preise, Bestellungen und unsere Wahl`,
  descriptionNew: (name, count) => `${count} Angebote für ${name} auf AliExpress im Vergleich: der heutige Preis, wie oft jedes bestellt wurde, und welches wir nehmen würden.`,
  h1: (name) => `${name}: das würden wir heute kaufen`,
  h1Pick: (name) => `${name}: das würden wir wählen`,
  stampWait: 'Warte, wenn du kannst',
  stampNew: 'Noch zu neu für ein Urteil',
  whyFair: 'Gut bewertet, mit genug Bestellungen und heute zu einem fairen Preis.',
  whyWait: 'Gut bewertet, mit genug Bestellungen. Es kostet heute mehr als sonst, genau wie die anderen, aus denen wir wählen würden.',
  pickWhy: 'Gut bewertet, mit genug Bestellungen.',
  beforeShipping: 'zzgl. Versand',
  checkedAt: (when) => `Preis geprüft am ${when}`,
  perDay: (n) => `Etwa ${n} Verkäufe pro Tag, nach unserer täglichen Zählung`,
  orders: (n) => `${n} Bestellungen auf AliExpress`,
  rating: (avg, n) => `${avg} von 5 aus ${n} Käuferbewertungen`,
  buy: 'Bei AliExpress kaufen',
  seePage: 'Preisverlauf und Details',
  affiliate: 'Affiliate-Link: Wenn du darüber kaufst, erhält Shopli eventuell eine Provision, ohne Mehrkosten für dich.',
  sellerPhoto: 'Foto des Verkäufers.',
  sellerVideo: 'Video des Verkäufers',
  rowsTitle: 'Ist der Preis gerade gut?',
  barNote: 'Auf jedem Balken steht die dunkle Linie für den üblichen Preis und der orange Punkt für den heutigen.',
  barLow: (price) => `${price} Tiefstwert`,
  barHigh: (price) => `${price} Höchstwert`,
  bar: (low, usual, now, high) => `Tiefstwert ${low}, üblich ${usual}, jetzt ${now}, Höchstwert ${high}`,
  facts: (pct, orders, perDay) => `${pct} % der Käufer zufrieden, ${orders} Bestellungen${perDay ? `, etwa ${perDay} Verkäufe pro Tag` : ''}.`,
  beforeTitle: 'Bevor du bestellst',
  sameModel: (model) => `Mehrere Verkäufer verwenden hier die Modellbezeichnung ${model}. Ob die Artikel identisch sind, haben wir nicht geprüft. Vergleiche deshalb den Lieferumfang.`,
  dutyShare: (price, pct) => `Beim günstigsten Angebot hier für ${price} kämen durch den Zoll ${pct} % dazu.`,
  checkout: 'Die Preise hier verstehen sich zzgl. Versand. Den Gesamtbetrag zeigt die AliExpress-Kasse.',
  notTested: 'Wir haben diese Produkte nicht getestet. Wir richten uns nach Käufer-Feedback, Bestellungen und den Preisen, die wir erfassen.',
  priceChart: 'Preis der Empfehlung, wie wir ihn erfasst haben',
  ordersChart: 'Bestellungen pro Tag der Empfehlung',
  chartNote: (days) => `Aus unseren eigenen Messungen der letzten ${days} Tage.`,
  cols: { price: 'Preis', perDay: 'Verkäufe pro Tag' },
  buyersSay: 'Was Käufer sagen',
  praise: 'Ein zufriedener Käufer',
  complaint: 'Ein unzufriedener Käufer',
  faqTitle: 'Fragen',
  faq: {
    costQ: (name) => `Was kostet ${name} auf AliExpress?`,
    costA: (title, min, max, when) => `Das günstigste Angebot auf dieser Seite: ${title} für ${min}. Das teuerste kostet ${max}. Preise zzgl. Versand, geprüft am ${when}.`,
    bestQ: (name) => `Welches Angebot für ${name} verkauft sich gerade am besten?`,
    bestA: (title, n) => `${title} verkauft sich etwa ${n} Mal am Tag, nach unserer täglichen Zählung der Bestellungen auf AliExpress.`,
    mostQ: (name) => `Welches Angebot für ${name} auf dieser Seite wurde am häufigsten bestellt?`,
    mostA: (title, n, price) => `${title}. AliExpress zeigt dafür ${n} Bestellungen, der Preis ist ${price} zzgl. Versand.`,
    pickQ: 'Wie wird die Empfehlung ausgewählt?',
    pickA: 'Wir vergleichen das Käufer-Feedback und die Bestellzahl, die AliExpress für jedes Angebot auf einer Trendseite angibt, mit den Preisen, die wir täglich erfassen. Unsere Empfehlung ist gut bewertet, hat genug Bestellungen und heute einen fairen Preis, wenn es so ein Angebot gibt. Es ist nie das Angebot, das uns am meisten zahlt.',
    sellQ: 'Verkauft Shopli diese Produkte?',
    sellA: 'Nein. Shopli verlinkt das Angebot auf AliExpress, wo du beim Verkäufer kaufst. Wenn du über unseren Link kaufst, erhält Shopli eventuell eine Provision.',
  },
  more: 'Weitere Trendprodukte',
  hubTitle: 'Trends auf AliExpress diese Woche',
  hubDescription: (names, count, currency) => `Diese Woche im Trend auf AliExpress: ${names}. ${count} Produktarten mit Preisen in ${currency}, Bestellungen und einer Empfehlung.`,
  hubH1: 'Diese Woche im Trend',
  hubIntro: 'Jede Seite ist eine Produktart, die sich nach unserer täglichen Zählung schneller verkauft oder in Shopping-Videos durchstartet. Wir erfassen täglich Preis und Bestellungen der Angebote.',
  hubEmpty: 'Noch hat keine Produktart genug Messungen. Seiten erscheinen hier nach einer Woche täglicher Messungen.',
  hubLink: 'Produktarten, die sich diese Woche schneller verkaufen',
};

const fr: TrendCopy = {
  title: (name) => `${name} sur AliExpress : quelle annonce est au bon prix aujourd’hui`,
  description: (name, count) => `Nous relevons chaque jour le prix de ${count} annonces de ${name} sur AliExpress. Voyez laquelle est à un prix correct aujourd’hui, pour lesquelles attendre, et celle que nous choisirions.`,
  titleNew: (name) => `${name} sur AliExpress : prix, commandes et notre choix`,
  descriptionNew: (name, count) => `${count} annonces de ${name} sur AliExpress comparées : le prix du jour, le nombre de commandes de chacune, et celle que nous choisirions.`,
  h1: (name) => `${name} : l’annonce à acheter aujourd’hui`,
  h1Pick: (name) => `${name} : l’annonce que nous choisirions`,
  stampWait: 'Attendez si possible',
  stampNew: 'Trop récent pour juger',
  whyFair: 'Bien notée, avec assez de commandes et à un prix correct aujourd’hui.',
  whyWait: 'Bien notée, avec assez de commandes. Elle coûte plus cher que d’habitude aujourd’hui, comme les autres que nous pourrions choisir.',
  pickWhy: 'Bien notée, avec assez de commandes.',
  beforeShipping: 'hors livraison',
  checkedAt: (when) => `Prix vérifié le ${when}`,
  perDay: (n) => `Environ ${n} ventes par jour, selon notre relevé quotidien`,
  orders: (n) => `${n} commandes sur AliExpress`,
  rating: (avg, n) => `${avg} sur 5 d'après ${n} notes d'acheteurs`,
  buy: 'Acheter sur AliExpress',
  seePage: 'Historique des prix et détails',
  affiliate: "Lien affilié : si vous achetez par ce lien, Shopli peut toucher une commission, sans coût supplémentaire pour vous.",
  sellerPhoto: 'Photo du vendeur.',
  sellerVideo: 'Vidéo du vendeur',
  rowsTitle: 'Chaque prix est-il bon en ce moment ?',
  barNote: 'Sur chaque barre, le trait foncé indique le prix habituel et le point orange le prix du jour.',
  barLow: (price) => `${price} au plus bas`,
  barHigh: (price) => `${price} au plus haut`,
  bar: (low, usual, now, high) => `Au plus bas ${low}, habituel ${usual}, actuel ${now}, au plus haut ${high}`,
  facts: (pct, orders, perDay) => `${pct} % d’acheteurs satisfaits, ${orders} commandes${perDay ? `, environ ${perDay} ventes par jour` : ''}.`,
  beforeTitle: 'Avant de commander',
  sameModel: (model) => `Plusieurs vendeurs utilisent ici le nom de modèle ${model}. Nous n’avons pas vérifié que les articles sont identiques, alors comparez le contenu de la boîte.`,
  dutyShare: (price, pct) => `Sur l’annonce la moins chère ici, à ${price}, ces droits ajouteraient ${pct} %.`,
  checkout: 'Les prix indiqués sont hors livraison. Le total complet s’affiche au paiement sur AliExpress.',
  notTested: 'Nous n’avons pas testé ces produits. Nous nous fondons sur les retours des acheteurs, les commandes et les prix que nous relevons.',
  priceChart: 'Prix de notre choix, tel que nous l’avons relevé',
  ordersChart: 'Commandes par jour de notre choix',
  chartNote: (days) => `D’après nos propres relevés des ${days} derniers jours.`,
  cols: { price: 'Prix', perDay: 'Ventes par jour' },
  buyersSay: 'Ce que disent les acheteurs',
  praise: 'Un acheteur satisfait',
  complaint: 'Un acheteur déçu',
  faqTitle: 'Questions',
  faq: {
    costQ: (name) => `Combien coûte ${name} sur AliExpress ?`,
    costA: (title, min, max, when) => `L’annonce la moins chère de cette page : ${title}, à ${min}. La plus chère coûte ${max}. Prix hors livraison, vérifiés le ${when}.`,
    bestQ: (name) => `Quelle annonce de ${name} se vend le plus en ce moment ?`,
    bestA: (title, n) => `${title} se vend environ ${n} fois par jour, selon notre relevé quotidien de ses commandes sur AliExpress.`,
    mostQ: (name) => `Quelle annonce de ${name} de cette page a le plus de commandes ?`,
    mostA: (title, n, price) => `${title}. AliExpress affiche ${n} commandes, et son prix est de ${price} hors livraison.`,
    pickQ: 'Comment notre choix est-il fait ?',
    pickA: 'Nous comparons les retours des acheteurs et le nombre de commandes qu’AliExpress indique pour chaque annonce d’une page tendance aux prix que nous relevons chaque jour. Notre choix est bien noté, a assez de commandes et un prix correct aujourd’hui quand il y en a un. Ce n’est jamais celui qui nous rapporte le plus.',
    sellQ: 'Shopli vend-il ces produits ?',
    sellA: "Non. Shopli renvoie vers l’annonce sur AliExpress, où vous achetez auprès du vendeur. Si vous achetez par notre lien, Shopli peut toucher une commission.",
  },
  more: 'D’autres produits tendance',
  hubTitle: 'Tendances AliExpress de la semaine',
  hubDescription: (names, count, currency) => `En tendance sur AliExpress cette semaine : ${names}. ${count} types de produits avec prix en ${currency}, commandes et notre choix.`,
  hubH1: 'Les tendances de la semaine',
  hubIntro: 'Chaque page est un type de produit qui se vend plus vite selon notre relevé quotidien ou qui décolle dans les vidéos d’achat. Nous relevons chaque jour le prix et les commandes de ses annonces.',
  hubEmpty: "Aucun type de produit n’a encore assez de relevés. Les pages apparaissent ici après une semaine de relevés quotidiens.",
  hubLink: 'Les produits qui se vendent plus vite cette semaine',
};

const es: TrendCopy = {
  title: (name) => `${name} en AliExpress: qué anuncio tiene buen precio hoy`,
  description: (name, count) => `Registramos cada día el precio de ${count} anuncios de ${name} en AliExpress. Mira cuál tiene hoy un precio razonable, con cuáles conviene esperar y cuál elegiríamos.`,
  titleNew: (name) => `${name} en AliExpress: precios, pedidos y nuestra elección`,
  descriptionNew: (name, count) => `${count} anuncios de ${name} en AliExpress comparados: el precio de hoy, cuántos pedidos tiene cada uno y cuál elegiríamos.`,
  h1: (name) => `${name}: cuál comprar hoy`,
  h1Pick: (name) => `${name}: cuál elegiríamos`,
  stampWait: 'Espera si puedes',
  stampNew: 'Aún es pronto para juzgar',
  whyFair: 'Bien valorado, con suficientes pedidos y a un precio razonable hoy.',
  whyWait: 'Bien valorado, con suficientes pedidos. Hoy cuesta más de lo normal, igual que los otros entre los que elegiríamos.',
  pickWhy: 'Bien valorado, con suficientes pedidos.',
  beforeShipping: 'sin envío',
  checkedAt: (when) => `Precio comprobado el ${when}`,
  perDay: (n) => `Unas ${n} ventas al día, según nuestro recuento diario`,
  orders: (n) => `${n} pedidos en AliExpress`,
  rating: (avg, n) => `${avg} de 5 según ${n} valoraciones de compradores`,
  buy: 'Comprar en AliExpress',
  seePage: 'Historial de precios y detalles',
  affiliate: 'Enlace de afiliado: si compras a través de él, Shopli puede recibir una comisión sin coste adicional para ti.',
  sellerPhoto: 'Foto del vendedor.',
  sellerVideo: 'Vídeo del vendedor',
  rowsTitle: '¿Es bueno cada precio ahora mismo?',
  barNote: 'En cada barra, la línea oscura es el precio habitual y el punto naranja es el de hoy.',
  barLow: (price) => `${price} el más bajo`,
  barHigh: (price) => `${price} el más alto`,
  bar: (low, usual, now, high) => `El más bajo ${low}, habitual ${usual}, ahora ${now}, el más alto ${high}`,
  facts: (pct, orders, perDay) => `${pct} % de compradores satisfechos, ${orders} pedidos${perDay ? `, unas ${perDay} ventas al día` : ''}.`,
  beforeTitle: 'Antes de pedir',
  sameModel: (model) => `Más de un vendedor usa aquí el nombre de modelo ${model}. No hemos confirmado que los artículos sean idénticos, así que compara lo que trae la caja.`,
  dutyShare: (price, pct) => `En el más barato de esta página, a ${price}, el arancel supondría un ${pct} % más.`,
  checkout: 'Los precios de esta página no incluyen el envío. El total completo aparece al pagar en AliExpress.',
  notTested: 'No hemos probado estos productos. Nos basamos en la opinión de los compradores, los pedidos y los precios que registramos.',
  priceChart: 'Precio de nuestra elección, tal como lo registramos',
  ordersChart: 'Pedidos al día de nuestra elección',
  chartNote: (days) => `Según nuestros propios registros de los últimos ${days} días.`,
  cols: { price: 'Precio', perDay: 'Ventas al día' },
  buyersSay: 'Qué dicen los compradores',
  praise: 'Un comprador satisfecho',
  complaint: 'Un comprador descontento',
  faqTitle: 'Preguntas',
  faq: {
    costQ: (name) => `¿Cuánto cuesta ${name} en AliExpress?`,
    costA: (title, min, max, when) => `El anuncio más barato de esta página: ${title}, a ${min}. El más caro cuesta ${max}. Precios sin envío, comprobados el ${when}.`,
    bestQ: (name) => `¿Qué anuncio de ${name} se vende más ahora mismo?`,
    bestA: (title, n) => `${title} se vende unas ${n} veces al día, según nuestro recuento diario de sus pedidos en AliExpress.`,
    mostQ: (name) => `¿Qué anuncio de ${name} de esta página tiene más pedidos?`,
    mostA: (title, n, price) => `${title}. AliExpress muestra ${n} pedidos y cuesta ${price} sin envío.`,
    pickQ: '¿Cómo se elige nuestra recomendación?',
    pickA: 'Comparamos la opinión de los compradores y el número de pedidos que AliExpress indica para cada anuncio de una página de tendencia con los precios que registramos cada día. Elegimos uno bien valorado, con suficientes pedidos y a un precio razonable hoy cuando lo hay. Nunca es el que más nos paga.',
    sellQ: '¿Shopli vende estos productos?',
    sellA: 'No. Shopli enlaza al anuncio en AliExpress, donde compras al vendedor. Si compras a través de nuestro enlace, Shopli puede recibir una comisión.',
  },
  more: 'Otros productos en tendencia',
  hubTitle: 'Tendencias en AliExpress esta semana',
  hubDescription: (names, count, currency) => `Tendencias en AliExpress esta semana: ${names}. ${count} tipos de producto con precios en ${currency}, pedidos y nuestra elección.`,
  hubH1: 'Tendencias de esta semana',
  hubIntro: 'Cada página es un tipo de producto que se vende más rápido según nuestro recuento diario o que despega en vídeos de compras. Registramos cada día el precio y los pedidos de sus anuncios.',
  hubEmpty: 'Todavía ningún tipo de producto tiene suficientes registros. Las páginas aparecen aquí tras una semana de registros diarios.',
  hubLink: 'Productos que se venden más rápido esta semana',
};

const it: TrendCopy = {
  title: (name) => `${name} su AliExpress: quale ha un prezzo giusto oggi`,
  description: (name, count) => `Registriamo ogni giorno il prezzo di ${count} inserzioni di ${name} su AliExpress. Guarda quale ha un prezzo giusto oggi, per quali conviene aspettare e quale sceglieremmo.`,
  titleNew: (name) => `${name} su AliExpress: prezzi, ordini e la nostra scelta`,
  descriptionNew: (name, count) => `${count} inserzioni di ${name} su AliExpress a confronto: il prezzo di oggi, quanti ordini ha ciascuna e quale sceglieremmo.`,
  h1: (name) => `${name}: quale comprare oggi`,
  h1Pick: (name) => `${name}: quale sceglieremmo`,
  stampWait: 'Aspetta se puoi',
  stampNew: 'Troppo presto per giudicare',
  whyFair: 'Ben valutata, con abbastanza ordini e a un prezzo giusto oggi.',
  whyWait: 'Ben valutata, con abbastanza ordini. Oggi costa più del solito, come le altre tra cui sceglieremmo.',
  pickWhy: 'Ben valutata, con abbastanza ordini.',
  beforeShipping: 'spedizione esclusa',
  checkedAt: (when) => `Prezzo verificato il ${when}`,
  perDay: (n) => `Circa ${n} vendite al giorno, secondo il nostro conteggio giornaliero`,
  orders: (n) => `${n} ordini su AliExpress`,
  rating: (avg, n) => `${avg} su 5 da ${n} valutazioni degli acquirenti`,
  buy: 'Compra su AliExpress',
  seePage: 'Storico prezzi e dettagli',
  affiliate: 'Link di affiliazione: se acquisti tramite questo link, Shopli può ricevere una commissione senza costi aggiuntivi per te.',
  sellerPhoto: 'Foto del venditore.',
  sellerVideo: 'Video del venditore',
  rowsTitle: 'Ogni prezzo è buono in questo momento?',
  barNote: 'Su ogni barra, la linea scura è il prezzo abituale e il punto arancione è quello di oggi.',
  barLow: (price) => `${price} il più basso`,
  barHigh: (price) => `${price} il più alto`,
  bar: (low, usual, now, high) => `Il più basso ${low}, abituale ${usual}, adesso ${now}, il più alto ${high}`,
  facts: (pct, orders, perDay) => `${pct}% di acquirenti soddisfatti, ${orders} ordini${perDay ? `, circa ${perDay} vendite al giorno` : ''}.`,
  beforeTitle: 'Prima di ordinare',
  sameModel: (model) => `Più di un venditore qui usa il nome di modello ${model}. Non abbiamo verificato che gli articoli siano identici, quindi confronta il contenuto della confezione.`,
  dutyShare: (price, pct) => `Sulla più economica di questa pagina, a ${price}, il dazio aggiungerebbe il ${pct}%.`,
  checkout: 'I prezzi qui sono senza spedizione. Il totale completo compare al pagamento su AliExpress.',
  notTested: 'Non abbiamo provato questi prodotti. Ci basiamo sul giudizio degli acquirenti, sugli ordini e sui prezzi che registriamo.',
  priceChart: 'Prezzo della nostra scelta, come lo abbiamo registrato',
  ordersChart: 'Ordini al giorno della nostra scelta',
  chartNote: (days) => `Dalle nostre registrazioni degli ultimi ${days} giorni.`,
  cols: { price: 'Prezzo', perDay: 'Vendite al giorno' },
  buyersSay: 'Cosa dicono gli acquirenti',
  praise: 'Un acquirente soddisfatto',
  complaint: 'Un acquirente deluso',
  faqTitle: 'Domande',
  faq: {
    costQ: (name) => `Quanto costa ${name} su AliExpress?`,
    costA: (title, min, max, when) => `L’inserzione più economica di questa pagina: ${title}, a ${min}. La più cara costa ${max}. Prezzi spedizione esclusa, verificati il ${when}.`,
    bestQ: (name) => `Quale inserzione di ${name} si vende di più adesso?`,
    bestA: (title, n) => `${title} si vende circa ${n} volte al giorno, secondo il nostro conteggio giornaliero dei suoi ordini su AliExpress.`,
    mostQ: (name) => `Quale inserzione di ${name} in questa pagina ha più ordini?`,
    mostA: (title, n, price) => `${title}. AliExpress riporta ${n} ordini e il prezzo è ${price}, spedizione esclusa.`,
    pickQ: 'Come viene scelta la nostra proposta?',
    pickA: 'Confrontiamo il giudizio degli acquirenti e il numero di ordini che AliExpress riporta per ogni inserzione di una pagina di tendenza con i prezzi che registriamo ogni giorno. La nostra scelta è ben valutata, ha abbastanza ordini e oggi un prezzo giusto, quando ce n’è una. Non è mai quella che ci paga di più.',
    sellQ: 'Shopli vende questi prodotti?',
    sellA: "No. Shopli rimanda all'inserzione su AliExpress, dove acquisti dal venditore. Se acquisti tramite il nostro link, Shopli può ricevere una commissione.",
  },
  more: 'Altri prodotti di tendenza',
  hubTitle: 'Tendenze su AliExpress questa settimana',
  hubDescription: (names, count, currency) => `Di tendenza su AliExpress questa settimana: ${names}. ${count} tipi di prodotto con prezzi in ${currency}, ordini e la nostra scelta.`,
  hubH1: 'Le tendenze della settimana',
  hubIntro: 'Ogni pagina è un tipo di prodotto che si vende più in fretta secondo il nostro conteggio giornaliero o che decolla nei video di shopping. Registriamo ogni giorno il prezzo e gli ordini delle sue inserzioni.',
  hubEmpty: 'Nessun tipo di prodotto ha ancora abbastanza registrazioni. Le pagine compaiono qui dopo una settimana di registrazioni giornaliere.',
  hubLink: 'Prodotti che si vendono più in fretta questa settimana',
};

const COPY: Record<string, TrendCopy> = { en, he, de, fr, es, it };

/** Languages the trend pages are written in. A region in another language gets no trend pages. */
export const TREND_LANGS = Object.keys(COPY);

export function trendCopy(lang: string): TrendCopy {
  return COPY[lang] || en;
}

const DESCRIPTION_MAX = 160;

/** The trend hub's search description: the first product types it lists, as many as fit. */
export function trendHubDescription(lang: string, names: string[], currency: string): string {
  const { hubDescription } = trendCopy(lang);
  const text = (shown: number) => hubDescription(names.slice(0, shown).join(', '), names.length, currency);
  let shown = 1;
  while (shown < names.length && text(shown + 1).length <= DESCRIPTION_MAX) shown++;
  return text(shown);
}

/** Product-type name as written in the language, for the model prompt. */
export const LANGUAGE_NAME: Record<string, string> = { en: 'English', he: 'Hebrew', de: 'German', fr: 'French', es: 'Spanish', it: 'Italian' };
