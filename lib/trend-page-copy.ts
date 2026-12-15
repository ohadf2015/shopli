/** Words on the trend pages, per language. Every number is passed in from what we recorded. */

export interface TrendCopy {
  title: (name: string, currency: string) => string;
  description: (name: string, count: number, currency: string) => string;
  /** Before our readings span enough days to print a sales rate. */
  titleNew: (name: string, currency: string) => string;
  descriptionNew: (name: string, count: number, currency: string) => string;
  h1: (name: string) => string;
  intro: (count: number) => string;
  toPick: string;
  pickTitle: string;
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
  priceChart: string;
  ordersChart: string;
  chartNote: (days: number) => string;
  compareTitle: string;
  cols: { listing: string; price: string; perDay: string; rating: string };
  notYet: string;
  buyersSay: string;
  praise: string;
  complaint: string;
  faqTitle: string;
  faq: {
    costQ: (name: string) => string;
    costA: (min: string, max: string, when: string) => string;
    bestQ: (name: string) => string;
    bestA: (title: string, n: string) => string;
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
  title: (name, currency) => `${name}: Prices in ${currency}, Orders per Day and Buyer Reviews`,
  description: (name, count, currency) => `${count} ${name} listings on AliExpress compared: today's price in ${currency}, how many sell each day by our own count, and what buyers say.`,
  titleNew: (name, currency) => `${name}: Prices in ${currency}, Orders and Buyer Reviews`,
  descriptionNew: (name, count, currency) => `${count} ${name} listings on AliExpress compared: today's price in ${currency}, how many orders each has had, and what buyers say.`,
  h1: (name) => `${name}: what is selling and what buyers say`,
  intro: (count) => `We record the price and order count of these listings every day. Here are the ${count} that sell most, starting with the one we would pick.`,
  toPick: 'See the top pick',
  pickTitle: 'Start here',
  pickWhy: 'The best rated of these listings among those whose buyers rarely give one or two stars.',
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
  priceChart: 'Price of the top pick, as we recorded it',
  ordersChart: 'Orders per day of the top pick',
  chartNote: (days) => `From our own readings over the last ${days} days.`,
  compareTitle: 'The listings compared',
  cols: { listing: 'Listing', price: 'Price', perDay: 'Sold a day', rating: 'Rating' },
  notYet: 'Not enough readings yet',
  buyersSay: 'What buyers say',
  praise: 'A buyer who liked it',
  complaint: 'A buyer who did not',
  faqTitle: 'Questions',
  faq: {
    costQ: (name) => `How much does a ${name.toLowerCase()} cost on AliExpress?`,
    costA: (min, max, when) => `The listings on this page cost from ${min} to ${max} before shipping, as checked on ${when}.`,
    bestQ: (name) => `Which ${name.toLowerCase()} sells the most right now?`,
    bestA: (title, n) => `${title} sells about ${n} a day by our daily count of its AliExpress orders.`,
    pickQ: 'How is the top pick chosen?',
    pickA: 'We read the buyer ratings of every listing here and pick the best rated one among those with at least ten written reviews and few one or two star ratings. It is never the one that pays us the most.',
    sellQ: 'Does Shopli sell these products?',
    sellA: 'No. Shopli links to the listing on AliExpress, where you buy from the seller. If you buy through our link, Shopli may earn a commission.',
  },
  more: 'Other trending products',
  hubTitle: 'Trending on AliExpress This Week',
  hubDescription: (names, count, currency) => `Trending on AliExpress this week: ${names}. ${count} product types with prices in ${currency}, a top pick and what buyers say.`,
  hubH1: 'Trending this week',
  hubIntro: 'Each page is a product type selling faster by our daily count or taking off in shopping videos. We record the price and orders of its listings every day and show what buyers say.',
  hubEmpty: 'No product type has enough readings yet. Pages appear here after a week of daily readings.',
  hubLink: 'Product types selling faster this week',
};

const he: TrendCopy = {
  title: (name) => `${name}: מחירים, הזמנות ביום וביקורות קונים`,
  description: (name, count) => `השוואה של ${count} מוצרים מסוג ${name} באליאקספרס: המחיר היום, כמה נמכרים כל יום לפי הספירה שלנו, ומה הקונים אומרים.`,
  titleNew: (name) => `${name}: מחירים, הזמנות וביקורות קונים`,
  descriptionNew: (name, count) => `השוואה של ${count} מוצרים מסוג ${name} באליאקספרס: המחיר היום, כמה הזמנות היו לכל אחד, ומה הקונים אומרים.`,
  h1: (name) => `${name}: מה נמכר ומה הקונים אומרים`,
  intro: (count) => `אנחנו רושמים כל יום את המחיר ואת מספר ההזמנות של המוצרים האלה. הנה ${count} הנמכרים ביותר, ובראשם זה שהיינו בוחרים.`,
  toPick: 'לבחירה שלנו',
  pickTitle: 'כדאי להתחיל כאן',
  pickWhy: 'המדורג הכי גבוה מבין המוצרים שהקונים שלהם כמעט לא נותנים כוכב אחד או שניים.',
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
  priceChart: 'המחיר של הבחירה שלנו, כפי שרשמנו אותו',
  ordersChart: 'הזמנות ביום של הבחירה שלנו',
  chartNote: (days) => `לפי הרישום שלנו ב-${days} הימים האחרונים.`,
  compareTitle: 'השוואת המוצרים',
  cols: { listing: 'מוצר', price: 'מחיר', perDay: 'נמכרים ביום', rating: 'דירוג' },
  notYet: 'עדיין אין מספיק רישומים',
  buyersSay: 'מה הקונים אומרים',
  praise: 'קונה שאהב',
  complaint: 'קונה שפחות אהב',
  faqTitle: 'שאלות',
  faq: {
    costQ: (name) => `כמה עולה ${name} באליאקספרס?`,
    costA: (min, max, when) => `המוצרים בעמוד הזה עולים בין ${min} ל-${max} לפני משלוח, לפי בדיקה ב-${when}.`,
    bestQ: (name) => `איזה ${name} נמכר הכי הרבה עכשיו?`,
    bestA: (title, n) => `${title} נמכר בערך ${n} פעמים ביום, לפי הספירה היומית שלנו של ההזמנות באליאקספרס.`,
    pickQ: 'איך נבחרת הבחירה שלנו?',
    pickA: 'אנחנו קוראים את דירוגי הקונים של כל מוצר בעמוד ובוחרים את המדורג הכי גבוה מבין אלה שיש להם לפחות עשר ביקורות כתובות ומעט דירוגים של כוכב אחד או שניים. זה אף פעם לא המוצר שמשלם לנו הכי הרבה.',
    sellQ: 'האם שופלי מוכרת את המוצרים האלה?',
    sellA: 'לא. שופלי מקשרת לעמוד המוצר באליאקספרס, ושם קונים מהמוכר. אם קונים דרך הקישור שלנו, שופלי עשויה לקבל עמלה.',
  },
  more: 'עוד מוצרים בטרנד',
  hubTitle: 'טרנדים באליאקספרס השבוע',
  hubDescription: (names, count) => `בטרנד באליאקספרס השבוע: ${names}. ${count} סוגי מוצרים עם מחירים, הבחירה שלנו ומה הקונים אומרים.`,
  hubH1: 'מה בטרנד השבוע',
  hubIntro: 'כל עמוד הוא סוג מוצר שנמכר מהר יותר לפי הספירה היומית שלנו או שתופס תאוצה בסרטוני קניות. אנחנו רושמים כל יום את המחיר ואת מספר ההזמנות, ומראים מה הקונים אומרים.',
  hubEmpty: 'עדיין אין סוג מוצר עם מספיק רישומים. עמודים יופיעו כאן אחרי שבוע של רישום יומי.',
  hubLink: 'סוגי מוצרים שנמכרים מהר יותר השבוע',
};

const de: TrendCopy = {
  title: (name) => `${name}: Preise, Bestellungen pro Tag und Käuferbewertungen`,
  description: (name, count) => `${count} Angebote für ${name} auf AliExpress im Vergleich: der heutige Preis, wie viele täglich verkauft werden, nach unserer eigenen Zählung, und was Käufer sagen.`,
  titleNew: (name) => `${name}: Preise, Bestellungen und Käuferbewertungen`,
  descriptionNew: (name, count) => `${count} Angebote für ${name} auf AliExpress im Vergleich: der heutige Preis, wie oft jedes bestellt wurde, und was Käufer sagen.`,
  h1: (name) => `${name}: was sich verkauft und was Käufer sagen`,
  intro: (count) => `Wir erfassen jeden Tag Preis und Bestellzahl dieser Angebote. Hier sind die ${count}, die sich am besten verkaufen, angefangen mit unserer Empfehlung.`,
  toPick: 'Zur Empfehlung',
  pickTitle: 'Hier anfangen',
  pickWhy: 'Das am besten bewertete Angebot unter denen, deren Käufer selten einen oder zwei Sterne vergeben.',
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
  priceChart: 'Preis der Empfehlung, wie wir ihn erfasst haben',
  ordersChart: 'Bestellungen pro Tag der Empfehlung',
  chartNote: (days) => `Aus unseren eigenen Messungen der letzten ${days} Tage.`,
  compareTitle: 'Die Angebote im Vergleich',
  cols: { listing: 'Angebot', price: 'Preis', perDay: 'Verkäufe pro Tag', rating: 'Bewertung' },
  notYet: 'Noch nicht genug Messungen',
  buyersSay: 'Was Käufer sagen',
  praise: 'Ein zufriedener Käufer',
  complaint: 'Ein unzufriedener Käufer',
  faqTitle: 'Fragen',
  faq: {
    costQ: (name) => `Was kostet ${name} auf AliExpress?`,
    costA: (min, max, when) => `Die Angebote auf dieser Seite kosten zwischen ${min} und ${max} zzgl. Versand, geprüft am ${when}.`,
    bestQ: (name) => `Welches Angebot für ${name} verkauft sich gerade am besten?`,
    bestA: (title, n) => `${title} verkauft sich etwa ${n} Mal am Tag, nach unserer täglichen Zählung der Bestellungen auf AliExpress.`,
    pickQ: 'Wie wird die Empfehlung ausgewählt?',
    pickA: 'Wir lesen die Käuferbewertungen jedes Angebots hier und wählen das am besten bewertete unter denen mit mindestens zehn schriftlichen Bewertungen und wenigen Bewertungen mit einem oder zwei Sternen. Es ist nie das Angebot, das uns am meisten zahlt.',
    sellQ: 'Verkauft Shopli diese Produkte?',
    sellA: 'Nein. Shopli verlinkt das Angebot auf AliExpress, wo du beim Verkäufer kaufst. Wenn du über unseren Link kaufst, erhält Shopli eventuell eine Provision.',
  },
  more: 'Weitere Trendprodukte',
  hubTitle: 'Trends auf AliExpress diese Woche',
  hubDescription: (names, count, currency) => `Diese Woche im Trend auf AliExpress: ${names}. ${count} Produktarten mit Preisen in ${currency}, einer Empfehlung und Käuferstimmen.`,
  hubH1: 'Diese Woche im Trend',
  hubIntro: 'Jede Seite ist eine Produktart, die sich nach unserer täglichen Zählung schneller verkauft oder in Shopping-Videos durchstartet. Wir erfassen täglich Preis und Bestellungen der Angebote und zeigen, was Käufer sagen.',
  hubEmpty: 'Noch hat keine Produktart genug Messungen. Seiten erscheinen hier nach einer Woche täglicher Messungen.',
  hubLink: 'Produktarten, die sich diese Woche schneller verkaufen',
};

const fr: TrendCopy = {
  title: (name) => `${name} : prix, commandes par jour et avis des acheteurs`,
  description: (name, count) => `${count} annonces de ${name} sur AliExpress comparées : le prix du jour, combien se vendent chaque jour selon notre propre relevé, et ce que disent les acheteurs.`,
  titleNew: (name) => `${name} : prix, commandes et avis des acheteurs`,
  descriptionNew: (name, count) => `${count} annonces de ${name} sur AliExpress comparées : le prix du jour, le nombre de commandes de chacune, et ce que disent les acheteurs.`,
  h1: (name) => `${name} : ce qui se vend et ce qu'en disent les acheteurs`,
  intro: (count) => `Nous relevons chaque jour le prix et le nombre de commandes de ces annonces. Voici les ${count} qui se vendent le plus, en commençant par celle que nous choisirions.`,
  toPick: 'Voir notre choix',
  pickTitle: 'Commencez ici',
  pickWhy: 'La mieux notée des annonces dont les acheteurs donnent rarement une ou deux étoiles.',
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
  priceChart: 'Prix de notre choix, tel que nous l’avons relevé',
  ordersChart: 'Commandes par jour de notre choix',
  chartNote: (days) => `D’après nos propres relevés des ${days} derniers jours.`,
  compareTitle: 'Les annonces comparées',
  cols: { listing: 'Annonce', price: 'Prix', perDay: 'Ventes par jour', rating: 'Note' },
  notYet: 'Pas encore assez de relevés',
  buyersSay: 'Ce que disent les acheteurs',
  praise: 'Un acheteur satisfait',
  complaint: 'Un acheteur déçu',
  faqTitle: 'Questions',
  faq: {
    costQ: (name) => `Combien coûte ${name} sur AliExpress ?`,
    costA: (min, max, when) => `Les annonces de cette page coûtent de ${min} à ${max} hors livraison, d’après la vérification du ${when}.`,
    bestQ: (name) => `Quelle annonce de ${name} se vend le plus en ce moment ?`,
    bestA: (title, n) => `${title} se vend environ ${n} fois par jour, selon notre relevé quotidien de ses commandes sur AliExpress.`,
    pickQ: 'Comment notre choix est-il fait ?',
    pickA: "Nous lisons les notes des acheteurs de chaque annonce de cette page et choisissons la mieux notée parmi celles qui ont au moins dix avis écrits et peu de notes à une ou deux étoiles. Ce n’est jamais celle qui nous rapporte le plus.",
    sellQ: 'Shopli vend-il ces produits ?',
    sellA: "Non. Shopli renvoie vers l’annonce sur AliExpress, où vous achetez auprès du vendeur. Si vous achetez par notre lien, Shopli peut toucher une commission.",
  },
  more: 'D’autres produits tendance',
  hubTitle: 'Tendances AliExpress de la semaine',
  hubDescription: (names, count, currency) => `En tendance sur AliExpress cette semaine : ${names}. ${count} types de produits avec prix en ${currency}, notre choix et l’avis des acheteurs.`,
  hubH1: 'Les tendances de la semaine',
  hubIntro: 'Chaque page est un type de produit qui se vend plus vite selon notre relevé quotidien ou qui décolle dans les vidéos d’achat. Nous relevons chaque jour le prix et les commandes de ses annonces, et montrons ce que disent les acheteurs.',
  hubEmpty: "Aucun type de produit n’a encore assez de relevés. Les pages apparaissent ici après une semaine de relevés quotidiens.",
  hubLink: 'Les produits qui se vendent plus vite cette semaine',
};

const es: TrendCopy = {
  title: (name) => `${name}: precios, pedidos al día y opiniones de compradores`,
  description: (name, count) => `${count} anuncios de ${name} en AliExpress comparados: el precio de hoy, cuántos se venden cada día según nuestro propio recuento y qué dicen los compradores.`,
  titleNew: (name) => `${name}: precios, pedidos y opiniones de compradores`,
  descriptionNew: (name, count) => `${count} anuncios de ${name} en AliExpress comparados: el precio de hoy, cuántos pedidos tiene cada uno y qué dicen los compradores.`,
  h1: (name) => `${name}: qué se vende y qué dicen los compradores`,
  intro: (count) => `Registramos cada día el precio y el número de pedidos de estos anuncios. Estos son los ${count} que más se venden, empezando por el que elegiríamos.`,
  toPick: 'Ver nuestra elección',
  pickTitle: 'Empieza aquí',
  pickWhy: 'El mejor valorado de los anuncios cuyos compradores rara vez dan una o dos estrellas.',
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
  priceChart: 'Precio de nuestra elección, tal como lo registramos',
  ordersChart: 'Pedidos al día de nuestra elección',
  chartNote: (days) => `Según nuestros propios registros de los últimos ${days} días.`,
  compareTitle: 'Los anuncios comparados',
  cols: { listing: 'Anuncio', price: 'Precio', perDay: 'Ventas al día', rating: 'Valoración' },
  notYet: 'Aún no hay suficientes registros',
  buyersSay: 'Qué dicen los compradores',
  praise: 'Un comprador satisfecho',
  complaint: 'Un comprador descontento',
  faqTitle: 'Preguntas',
  faq: {
    costQ: (name) => `¿Cuánto cuesta ${name} en AliExpress?`,
    costA: (min, max, when) => `Los anuncios de esta página cuestan entre ${min} y ${max} sin envío, según la comprobación del ${when}.`,
    bestQ: (name) => `¿Qué anuncio de ${name} se vende más ahora mismo?`,
    bestA: (title, n) => `${title} se vende unas ${n} veces al día, según nuestro recuento diario de sus pedidos en AliExpress.`,
    pickQ: '¿Cómo se elige nuestra recomendación?',
    pickA: 'Leemos las valoraciones de los compradores de cada anuncio de esta página y elegimos el mejor valorado entre los que tienen al menos diez opiniones escritas y pocas valoraciones de una o dos estrellas. Nunca es el que más nos paga.',
    sellQ: '¿Shopli vende estos productos?',
    sellA: 'No. Shopli enlaza al anuncio en AliExpress, donde compras al vendedor. Si compras a través de nuestro enlace, Shopli puede recibir una comisión.',
  },
  more: 'Otros productos en tendencia',
  hubTitle: 'Tendencias en AliExpress esta semana',
  hubDescription: (names, count, currency) => `Tendencias en AliExpress esta semana: ${names}. ${count} tipos de producto con precios en ${currency}, nuestra elección y opiniones de compradores.`,
  hubH1: 'Tendencias de esta semana',
  hubIntro: 'Cada página es un tipo de producto que se vende más rápido según nuestro recuento diario o que despega en vídeos de compras. Registramos cada día el precio y los pedidos de sus anuncios y mostramos lo que dicen los compradores.',
  hubEmpty: 'Todavía ningún tipo de producto tiene suficientes registros. Las páginas aparecen aquí tras una semana de registros diarios.',
  hubLink: 'Productos que se venden más rápido esta semana',
};

const it: TrendCopy = {
  title: (name) => `${name}: prezzi, ordini al giorno e recensioni degli acquirenti`,
  description: (name, count) => `${count} inserzioni di ${name} su AliExpress a confronto: il prezzo di oggi, quante se ne vendono ogni giorno secondo il nostro conteggio e cosa dicono gli acquirenti.`,
  titleNew: (name) => `${name}: prezzi, ordini e recensioni degli acquirenti`,
  descriptionNew: (name, count) => `${count} inserzioni di ${name} su AliExpress a confronto: il prezzo di oggi, quanti ordini ha ciascuna e cosa dicono gli acquirenti.`,
  h1: (name) => `${name}: cosa si vende e cosa dicono gli acquirenti`,
  intro: (count) => `Registriamo ogni giorno il prezzo e il numero di ordini di queste inserzioni. Ecco le ${count} più vendute, a partire da quella che sceglieremmo.`,
  toPick: 'Vedi la nostra scelta',
  pickTitle: 'Inizia da qui',
  pickWhy: "L'inserzione con il voto più alto tra quelle i cui acquirenti danno raramente una o due stelle.",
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
  priceChart: 'Prezzo della nostra scelta, come lo abbiamo registrato',
  ordersChart: 'Ordini al giorno della nostra scelta',
  chartNote: (days) => `Dalle nostre registrazioni degli ultimi ${days} giorni.`,
  compareTitle: 'Le inserzioni a confronto',
  cols: { listing: 'Inserzione', price: 'Prezzo', perDay: 'Vendite al giorno', rating: 'Valutazione' },
  notYet: 'Registrazioni ancora insufficienti',
  buyersSay: 'Cosa dicono gli acquirenti',
  praise: 'Un acquirente soddisfatto',
  complaint: 'Un acquirente deluso',
  faqTitle: 'Domande',
  faq: {
    costQ: (name) => `Quanto costa ${name} su AliExpress?`,
    costA: (min, max, when) => `Le inserzioni di questa pagina costano da ${min} a ${max} spedizione esclusa, secondo la verifica del ${when}.`,
    bestQ: (name) => `Quale inserzione di ${name} si vende di più adesso?`,
    bestA: (title, n) => `${title} si vende circa ${n} volte al giorno, secondo il nostro conteggio giornaliero dei suoi ordini su AliExpress.`,
    pickQ: 'Come viene scelta la nostra proposta?',
    pickA: "Leggiamo le valutazioni degli acquirenti di ogni inserzione di questa pagina e scegliamo quella con il voto più alto tra quelle con almeno dieci recensioni scritte e poche valutazioni a una o due stelle. Non è mai quella che ci paga di più.",
    sellQ: 'Shopli vende questi prodotti?',
    sellA: "No. Shopli rimanda all'inserzione su AliExpress, dove acquisti dal venditore. Se acquisti tramite il nostro link, Shopli può ricevere una commissione.",
  },
  more: 'Altri prodotti di tendenza',
  hubTitle: 'Tendenze su AliExpress questa settimana',
  hubDescription: (names, count, currency) => `Di tendenza su AliExpress questa settimana: ${names}. ${count} tipi di prodotto con prezzi in ${currency}, la nostra scelta e le opinioni degli acquirenti.`,
  hubH1: 'Le tendenze della settimana',
  hubIntro: 'Ogni pagina è un tipo di prodotto che si vende più in fretta secondo il nostro conteggio giornaliero o che decolla nei video di shopping. Registriamo ogni giorno il prezzo e gli ordini delle sue inserzioni e mostriamo cosa dicono gli acquirenti.',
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
