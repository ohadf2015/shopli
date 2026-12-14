/** Words on the early finds page. Every number is passed in from our readings. */
import type { EarlyLang, EarlyStage } from './early';

export interface EarlyCopy {
  title: string;
  description: string;
  h1: string;
  intro: string;
  link: string;
  stage: Record<EarlyStage, { name: string; note: string }>;
  clips: (n: string, views: string) => string;
  noClips: string;
  watch: string;
  perDay: (n: string) => string;
  orders: (n: string) => string;
  searchUp: string;
  searchFlat: string;
  searchNone: string;
  sites: (n: number) => string;
  labels: { clips: string; orders: string; search: string };
  from: (price: string) => string;
  since: (day: string) => string;
  buy: string;
  details: string;
  trendPage: string;
  ask: string;
  yes: string;
  no: string;
  youSaid: (yes: boolean, day: string) => string;
  sinceThen: (a: string, b: string) => string;
  nothingYet: string;
  chart: string;
  record: string;
  recordLine: (found: number, hits: number, faded: number) => string;
  howTitle: string;
  how: string;
  affiliate: string;
}

const en: EarlyCopy = {
  title: 'Products Just Starting to Trend, Measured Daily',
  description: 'Product types we think are about to take off, found early and measured every day: new videos, orders on AliExpress, searches, and how our past calls turned out.',
  h1: 'Spotted early',
  intro: 'Products that have only just started showing up. We check each one every day and say when we were wrong.',
  link: 'Products only starting to trend',
  stage: {
    rising: { name: 'Picking up', note: 'At least two of our three daily counts are climbing.' },
    new: { name: 'Just spotted', note: 'Under a week of readings, so it is too soon to say.' },
    watching: { name: 'Still watching', note: 'People are talking about these, but our counts have not moved much.' },
    hit: { name: 'Took off', note: 'Selling at least three times faster than when we found them.' },
    faded: { name: 'Faded', note: 'Three weeks on, interest has dropped.' },
  },
  clips: (n, views) => `${n} new this week, ${views} views`,
  noClips: 'None this week that name it',
  watch: 'Watch the most viewed',
  perDay: (n) => `About ${n} a day`,
  orders: (n) => `${n} so far`,
  searchUp: 'Rising on Google',
  searchFlat: 'No clear rise yet',
  searchNone: 'No reading yet',
  sites: (n) => `Written about by ${n} sites we checked`,
  labels: { clips: 'Videos', orders: 'Orders', search: 'Searches' },
  from: (p) => `From ${p}`,
  since: (d) => `Spotted ${d}`,
  buy: 'Buy on AliExpress',
  details: 'Price history and reviews',
  trendPage: 'Compare the listings',
  ask: 'Will it take off?',
  yes: 'Yes',
  no: 'No',
  youSaid: (y, d) => `You said ${y ? 'yes' : 'no'} on ${d}.`,
  sinceThen: (a, b) => `Weekly video views went from ${a} to ${b} since.`,
  nothingYet: 'Come back in a few days to see if you were right.',
  chart: 'Views of the week’s new videos, day by day',
  record: 'How our calls turned out',
  recordLine: (f, h, x) => `${f} products followed so far. ${h} took off and ${x} faded.`,
  howTitle: 'How we find them',
  how: 'We read recent articles and look for product types that at least two sites have just started writing about. We keep one only if several AliExpress sellers already list it and sales are still low. After that we count new videos, orders and Google searches every day. A product moves up when two of those three climb.',
  affiliate: 'Buy buttons are affiliate links: Shopli may earn a commission at no extra cost to you.',
};

const he: EarlyCopy = {
  title: 'מוצרים שרק מתחילים לתפוס, עם מדידה יומית',
  description: 'סוגי מוצרים שנראה לנו שעומדים להתפוצץ. אנחנו מוצאים אותם מוקדם ובודקים כל יום סרטונים חדשים, הזמנות באליאקספרס וחיפושים, וגם מראים איפה טעינו.',
  h1: 'עלינו על זה מוקדם',
  intro: 'מוצרים שרק עכשיו התחילו לצוץ. אנחנו בודקים כל אחד מהם מדי יום, ואומרים גם מתי טעינו.',
  link: 'מוצרים שרק מתחילים לתפוס',
  stage: {
    rising: { name: 'תופסים תאוצה', note: 'לפחות שניים משלושת הדברים שאנחנו סופרים נמצאים בעלייה.' },
    new: { name: 'גילינו עכשיו', note: 'יש לנו פחות משבוע של מדידות, אז מוקדם לדעת.' },
    watching: { name: 'עדיין במעקב', note: 'מדברים עליהם, אבל המספרים שלנו כמעט לא זזו.' },
    hit: { name: 'התפוצצו', note: 'נמכרים לפחות פי שלושה מהקצב שהיה כשמצאנו אותם.' },
    faded: { name: 'דעכו', note: 'עברו שלושה שבועות וההתעניינות ירדה.' },
  },
  clips: (n, v) => `${n} חדשים השבוע, ${v} צפיות`,
  noClips: 'אין השבוע סרטון שמזכיר אותו',
  watch: 'לסרטון הנצפה ביותר',
  perDay: (n) => `בערך ${n} ביום`,
  orders: (n) => `${n} עד היום`,
  searchUp: 'בעלייה בגוגל',
  searchFlat: 'עוד אין עלייה ברורה',
  searchNone: 'עוד אין מדידה',
  sites: (n) => `${n} אתרים שבדקנו כתבו עליו`,
  labels: { clips: 'סרטונים', orders: 'הזמנות', search: 'חיפושים' },
  from: (p) => `החל מ־${p}`,
  since: (d) => `מצאנו ב־${d}`,
  buy: 'לקנייה באליאקספרס',
  details: 'היסטוריית מחיר וביקורות',
  trendPage: 'להשוואת המוצרים',
  ask: 'זה יתפוס?',
  yes: 'כן',
  no: 'לא',
  youSaid: (y, d) => `אמרתם ${y ? 'כן' : 'לא'} ב־${d}.`,
  sinceThen: (a, b) => `מאז הצפיות השבועיות בסרטונים עברו מ־${a} ל־${b}.`,
  nothingYet: 'חזרו בעוד כמה ימים לראות אם צדקתם.',
  chart: 'צפיות בסרטונים החדשים של השבוע, לפי ימים',
  record: 'מה יצא מהניחושים שלנו',
  recordLine: (f, h, x) => `עקבנו עד היום אחרי ${f} מוצרים. ${h} התפוצצו ו־${x} דעכו.`,
  howTitle: 'איך אנחנו מוצאים אותם',
  how: 'אנחנו קוראים כתבות חדשות ומחפשים סוגי מוצרים שלפחות שני אתרים התחילו לכתוב עליהם לא מזמן. מוצר נכנס לרשימה רק אם כמה מוכרים באליאקספרס כבר מציעים אותו והמכירות עוד נמוכות. מאותו רגע אנחנו סופרים כל יום סרטונים חדשים, הזמנות וחיפושים בגוגל. כששניים מהשלושה עולים, המוצר מתקדם.',
  affiliate: 'כפתורי הקנייה הם קישורי שותפים: ייתכן ששופלי תקבל עמלה, בלי תוספת מחיר עבורכם.',
};

const de: EarlyCopy = {
  title: 'Produkte, die gerade erst zum Trend werden',
  description: 'Produktarten, die bald gefragt sein könnten: früh entdeckt und täglich gemessen, mit neuen Videos, AliExpress-Bestellungen, Suchanfragen und unserer Trefferquote.',
  h1: 'Früh entdeckt',
  intro: 'Produkte, die gerade erst auftauchen. Wir prüfen jedes davon täglich und sagen auch, wenn wir danebenlagen.',
  link: 'Produkte, die gerade erst zum Trend werden',
  stage: {
    rising: { name: 'Im Kommen', note: 'Mindestens zwei unserer drei täglichen Zählungen steigen.' },
    new: { name: 'Neu entdeckt', note: 'Wir messen seit weniger als einer Woche, für ein Urteil ist es zu früh.' },
    watching: { name: 'Unter Beobachtung', note: 'Es wird darüber gesprochen, aber unsere Zahlen bewegen sich kaum.' },
    hit: { name: 'Durchgestartet', note: 'Verkauft sich mindestens dreimal so schnell wie bei der Entdeckung.' },
    faded: { name: 'Abgeflaut', note: 'Nach drei Wochen ist das Interesse gesunken.' },
  },
  clips: (n, v) => `${n} neue diese Woche, ${v} Aufrufe`,
  noClips: 'Diese Woche keines, das es nennt',
  watch: 'Meistgesehenes ansehen',
  perDay: (n) => `Etwa ${n} am Tag`,
  orders: (n) => `${n} bisher`,
  searchUp: 'Steigt bei Google',
  searchFlat: 'Noch kein klarer Anstieg',
  searchNone: 'Noch keine Messung',
  sites: (n) => `${n} von uns geprüfte Seiten haben darüber geschrieben`,
  labels: { clips: 'Videos', orders: 'Bestellungen', search: 'Suchen' },
  from: (p) => `Ab ${p}`,
  since: (d) => `Entdeckt am ${d}`,
  buy: 'Bei AliExpress kaufen',
  details: 'Preisverlauf und Bewertungen',
  trendPage: 'Angebote vergleichen',
  ask: 'Setzt es sich durch?',
  yes: 'Ja',
  no: 'Nein',
  youSaid: (y, d) => `Dein Tipp am ${d}: ${y ? 'Ja' : 'Nein'}.`,
  sinceThen: (a, b) => `Seitdem gingen die wöchentlichen Videoaufrufe von ${a} auf ${b}.`,
  nothingYet: 'Schau in ein paar Tagen wieder vorbei, ob du richtig lagst.',
  chart: 'Aufrufe der neuen Videos der Woche, Tag für Tag',
  record: 'Was aus unseren Tipps wurde',
  recordLine: (f, h, x) => `Bisher ${f} Produkte verfolgt. Durchgestartet: ${h}, abgeflaut: ${x}.`,
  howTitle: 'So finden wir sie',
  how: 'Wir lesen aktuelle Artikel und suchen Produktarten, über die mindestens zwei Seiten gerade erst schreiben. Aufgenommen wird nur, was mehrere AliExpress-Händler schon anbieten und was sich bisher wenig verkauft. Danach zählen wir täglich neue Videos, Bestellungen und Google-Suchen. Steigen zwei dieser drei Werte, rückt das Produkt auf.',
  affiliate: 'Die Kaufbuttons sind Affiliate-Links: Shopli erhält eventuell eine Provision, für dich kostet es nicht mehr.',
};

const fr: EarlyCopy = {
  title: 'Les produits qui commencent tout juste à percer',
  description: 'Des types de produits repérés tôt et mesurés chaque jour : nouvelles vidéos, commandes sur AliExpress, recherches, et ce que sont devenus nos anciens paris.',
  h1: 'Repérés tôt',
  intro: 'Des produits qui viennent tout juste d’apparaître. Nous les vérifions chaque jour et nous disons aussi quand nous nous sommes trompés.',
  link: 'Les produits qui commencent tout juste à percer',
  stage: {
    rising: { name: 'En train de monter', note: 'Au moins deux de nos trois relevés quotidiens augmentent.' },
    new: { name: 'Tout juste repérés', note: 'Moins d’une semaine de relevés : il est trop tôt pour se prononcer.' },
    watching: { name: 'À surveiller', note: 'On en parle, mais nos chiffres bougent peu.' },
    hit: { name: 'Ils ont percé', note: 'Ils se vendent au moins trois fois plus vite qu’à leur découverte.' },
    faded: { name: 'Retombés', note: 'Trois semaines plus tard, l’intérêt a baissé.' },
  },
  clips: (n, v) => `${n} cette semaine, ${v} vues`,
  noClips: 'Aucune cette semaine ne le mentionne',
  watch: 'Voir la plus regardée',
  perDay: (n) => `Environ ${n} par jour`,
  orders: (n) => `${n} à ce jour`,
  searchUp: 'En hausse sur Google',
  searchFlat: 'Pas encore de hausse nette',
  searchNone: 'Pas encore de relevé',
  sites: (n) => `${n} sites que nous avons vérifiés en parlent`,
  labels: { clips: 'Vidéos', orders: 'Commandes', search: 'Recherches' },
  from: (p) => `À partir de ${p}`,
  since: (d) => `Repéré le ${d}`,
  buy: 'Acheter sur AliExpress',
  details: 'Historique du prix et avis',
  trendPage: 'Comparer les annonces',
  ask: 'Est-ce que ça va percer ?',
  yes: 'Oui',
  no: 'Non',
  youSaid: (y, d) => `Votre pari du ${d} : ${y ? 'oui' : 'non'}.`,
  sinceThen: (a, b) => `Depuis, les vues hebdomadaires sont passées de ${a} à ${b}.`,
  nothingYet: 'Revenez dans quelques jours pour voir si vous aviez raison.',
  chart: 'Vues des nouvelles vidéos de la semaine, jour après jour',
  record: 'Ce que sont devenus nos paris',
  recordLine: (f, h, x) => `${f} produits suivis jusqu’ici. Ont percé : ${h}. Sont retombés : ${x}.`,
  howTitle: 'Comment nous les trouvons',
  how: 'Nous lisons les articles récents et cherchons des types de produits dont au moins deux sites viennent de commencer à parler. Nous n’en gardons un que si plusieurs vendeurs AliExpress le proposent déjà et que les ventes sont encore faibles. Ensuite, nous comptons chaque jour les nouvelles vidéos, les commandes et les recherches Google. Quand deux de ces trois chiffres montent, le produit avance.',
  affiliate: 'Les boutons d’achat sont des liens affiliés : Shopli peut toucher une commission, sans frais supplémentaires pour vous.',
};

const es: EarlyCopy = {
  title: 'Productos que apenas empiezan a ser tendencia',
  description: 'Tipos de producto detectados pronto y medidos cada día: vídeos nuevos, pedidos en AliExpress, búsquedas y qué pasó con nuestras apuestas anteriores.',
  h1: 'Detectados a tiempo',
  intro: 'Productos que acaban de empezar a aparecer. Revisamos cada uno a diario y también decimos cuándo nos equivocamos.',
  link: 'Productos que apenas empiezan a ser tendencia',
  stage: {
    rising: { name: 'Cogiendo fuerza', note: 'Suben al menos dos de las tres cosas que contamos cada día.' },
    new: { name: 'Recién detectados', note: 'Llevamos menos de una semana midiendo, es pronto para saberlo.' },
    watching: { name: 'En observación', note: 'Se habla de ellos, pero nuestras cifras apenas se mueven.' },
    hit: { name: 'Despegaron', note: 'Se venden al menos tres veces más rápido que cuando los encontramos.' },
    faded: { name: 'Se apagaron', note: 'Tres semanas después, el interés ha bajado.' },
  },
  clips: (n, v) => `${n} nuevos esta semana, ${v} visualizaciones`,
  noClips: 'Ninguno lo menciona esta semana',
  watch: 'Ver el más visto',
  perDay: (n) => `Unos ${n} al día`,
  orders: (n) => `${n} hasta ahora`,
  searchUp: 'Suben en Google',
  searchFlat: 'Aún sin subida clara',
  searchNone: 'Aún sin medición',
  sites: (n) => `${n} webs que comprobamos han escrito sobre él`,
  labels: { clips: 'Vídeos', orders: 'Pedidos', search: 'Búsquedas' },
  from: (p) => `Desde ${p}`,
  since: (d) => `Detectado el ${d}`,
  buy: 'Comprar en AliExpress',
  details: 'Historial de precio y opiniones',
  trendPage: 'Comparar los anuncios',
  ask: '¿Triunfará?',
  yes: 'Sí',
  no: 'No',
  youSaid: (y, d) => `Dijiste que ${y ? 'sí' : 'no'} el ${d}.`,
  sinceThen: (a, b) => `Desde entonces, las visualizaciones semanales pasaron de ${a} a ${b}.`,
  nothingYet: 'Vuelve en unos días para ver si acertaste.',
  chart: 'Visualizaciones de los vídeos nuevos de la semana, día a día',
  record: 'Qué pasó con nuestras apuestas',
  recordLine: (f, h, x) => `Hemos seguido ${f} productos. Despegaron ${h} y se apagaron ${x}.`,
  howTitle: 'Cómo los encontramos',
  how: 'Leemos artículos recientes y buscamos tipos de producto de los que al menos dos webs acaban de empezar a hablar. Solo entra en la lista si varios vendedores de AliExpress ya lo ofrecen y las ventas aún son bajas. Desde ese día contamos a diario los vídeos nuevos, los pedidos y las búsquedas en Google. Cuando suben dos de las tres cifras, el producto avanza.',
  affiliate: 'Los botones de compra son enlaces de afiliado: Shopli puede ganar una comisión sin coste extra para ti.',
};

const it: EarlyCopy = {
  title: 'Prodotti che stanno appena iniziando a fare tendenza',
  description: 'Tipi di prodotto scoperti presto e misurati ogni giorno: nuovi video, ordini su AliExpress, ricerche e com’è andata con le nostre previsioni passate.',
  h1: 'Scoperti in anticipo',
  intro: 'Prodotti comparsi da pochissimo. Li controlliamo uno per uno ogni giorno e diciamo anche quando ci siamo sbagliati.',
  link: 'Prodotti che stanno appena iniziando a fare tendenza',
  stage: {
    rising: { name: 'In crescita', note: 'Salgono almeno due delle tre cose che contiamo ogni giorno.' },
    new: { name: 'Appena scoperti', note: 'Li misuriamo da meno di una settimana, è presto per dirlo.' },
    watching: { name: 'Sotto osservazione', note: 'Se ne parla, ma i nostri numeri si muovono poco.' },
    hit: { name: 'Esplosi', note: 'Si vendono almeno tre volte più in fretta di quando li abbiamo trovati.' },
    faded: { name: 'Spenti', note: 'Dopo tre settimane l’interesse è calato.' },
  },
  clips: (n, v) => `${n} nuovi questa settimana, ${v} visualizzazioni`,
  noClips: 'Nessuno lo cita questa settimana',
  watch: 'Guarda il più visto',
  perDay: (n) => `Circa ${n} al giorno`,
  orders: (n) => `${n} finora`,
  searchUp: 'In aumento su Google',
  searchFlat: 'Ancora nessun aumento chiaro',
  searchNone: 'Ancora nessun dato',
  sites: (n) => `${n} siti che abbiamo controllato ne hanno scritto`,
  labels: { clips: 'Video', orders: 'Ordini', search: 'Ricerche' },
  from: (p) => `Da ${p}`,
  since: (d) => `Scoperto il ${d}`,
  buy: 'Compra su AliExpress',
  details: 'Storico del prezzo e recensioni',
  trendPage: 'Confronta gli annunci',
  ask: 'Prenderà piede?',
  yes: 'Sì',
  no: 'No',
  youSaid: (y, d) => `Hai detto ${y ? 'sì' : 'no'} il ${d}.`,
  sinceThen: (a, b) => `Da allora le visualizzazioni settimanali sono passate da ${a} a ${b}.`,
  nothingYet: 'Torna tra qualche giorno per vedere se avevi ragione.',
  chart: 'Visualizzazioni dei nuovi video della settimana, giorno per giorno',
  record: 'Com’è andata con le nostre previsioni',
  recordLine: (f, h, x) => `Finora abbiamo seguito ${f} prodotti. Esplosi: ${h}. Spenti: ${x}.`,
  howTitle: 'Come li troviamo',
  how: 'Leggiamo articoli recenti e cerchiamo tipi di prodotto di cui almeno due siti hanno appena iniziato a parlare. Ne teniamo uno solo se diversi venditori di AliExpress lo offrono già e le vendite sono ancora basse. Da quel momento contiamo ogni giorno i nuovi video, gli ordini e le ricerche su Google. Quando due di questi tre numeri salgono, il prodotto avanza.',
  affiliate: 'I pulsanti di acquisto sono link affiliati: Shopli può ricevere una commissione, senza costi aggiuntivi per te.',
};

const COPY: Record<EarlyLang, EarlyCopy> = { en, he, de, fr, es, it };
export const earlyCopy = (lang: string): EarlyCopy => COPY[lang as EarlyLang] ?? en;
