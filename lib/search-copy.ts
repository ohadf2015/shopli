import type { DealTag } from './deal-tag';
import type { PageKind } from './search-results';

export interface SearchCopy {
  products: string;
  pages: string;
  kinds: Record<PageKind, string>;
  /** Heading over another store's own items. */
  store: string;
  storeNote: string;
  storeCta: string;
  all: string;
  /** The same row when nothing we hold matches. */
  wide: string;
  none: string;
  failed: string;
  offline: string;
  /** Read out when the list changes. */
  count: string;
  /** On the results page, while and after AliExpress is asked. */
  checking: string;
  partial: string;
  noAnswer: string;
  retry: string;
  /** Shown when nothing holds every word and the list is the nearest there is. */
  near: string;
  /** Heading over items that are something else and only name the search. */
  mentions: string;
  narrow: string;
  goodPrice: string;
  sold: string;
  /** Today's price against the ones we recorded, see lib/deal-tag.ts. */
  deal: Record<DealTag['kind'], string>;
  /** Before anything is typed. */
  recent: string;
  clear: string;
  popular: string;
  surprise: string;
  /** The one row under a pasted link. */
  link: string;
  /** Searches the empty box on the home page types out by itself. */
  examples: string[];
}

export const SEARCH_BOX_COPY: Record<string, SearchCopy> = {
  en: {
    products: 'Products',
    pages: 'Guides and collections',
    kinds: { collection: 'Collection', guide: 'Guide', compare: 'Comparison', trend: 'Trend' },
    store: 'From {store}',
    storeNote: 'Sold by {store} at its own price. A separate listing, not the same item as the ones from AliExpress.',
    storeCta: 'View at {store}',
    all: 'All results for "{q}"',
    wide: 'Search all of AliExpress for "{q}"',
    none: 'None of the products we track match "{q}".',
    failed: 'Products could not be loaded just now.',
    offline: 'You are offline. Suggestions return when the connection does.',
    count: 'Suggestions: {n}. Use the up and down arrows.',
    checking: 'Looking for more on AliExpress',
    partial: 'AliExpress did not answer, so this list has only the products we already track.',
    noAnswer: 'AliExpress did not answer, so we could not finish this search.',
    retry: 'Try again',
    near: 'Nothing matches every word of "{q}". These come closest.',
    mentions: 'Other things that mention "{q}"',
    narrow: 'Narrow it down',
    goodPrice: 'Good price now',
    sold: '{n} sold',
    deal: { low: 'Lowest in {n} days', under: '{n}% under its usual price', over: '{n}% over its usual price' },
    recent: 'Recent searches',
    clear: 'Clear',
    popular: 'Popular right now',
    surprise: 'Not sure? Surprise me',
    link: 'Check the price of this product',
    examples: ['power bank', 'heated gloves', 'desk lamp', 'mini projector'],
  },
  he: {
    products: 'מוצרים',
    pages: 'מדריכים וקטגוריות',
    kinds: { collection: 'קטגוריה', guide: 'מדריך', compare: 'השוואה', trend: 'טרנד' },
    store: 'מהחנות של {store}',
    storeNote: 'נמכר ב{store} במחיר של {store}. זה פריט נפרד, לא אותו מוצר שמופיע מאליאקספרס.',
    storeCta: 'לצפייה ב{store}',
    all: 'כל התוצאות עבור "{q}"',
    wide: 'לחפש "{q}" בכל אליאקספרס',
    none: 'לא מצאנו "{q}" בין המוצרים שאנחנו עוקבים אחריהם.',
    failed: 'המוצרים לא נטענו כרגע.',
    offline: 'אין חיבור לאינטרנט. ההצעות יחזרו כשהחיבור יחזור.',
    count: 'מספר ההצעות: {n}. אפשר לעבור ביניהן עם החצים למעלה ולמטה.',
    checking: 'מחפשים עוד מוצרים באליאקספרס',
    partial: 'אליאקספרס לא ענתה, ולכן ברשימה יש רק מוצרים שאנחנו כבר עוקבים אחריהם.',
    noAnswer: 'אליאקספרס לא ענתה, ולכן החיפוש לא הושלם.',
    retry: 'לנסות שוב',
    near: 'אין מוצר שמתאים לכל המילים ב"{q}". אלה הכי קרובים.',
    mentions: 'עוד מוצרים שמזכירים "{q}"',
    narrow: 'לדייק את החיפוש',
    goodPrice: 'מחיר טוב עכשיו',
    sold: '{n} נמכרו',
    deal: { low: 'המחיר הנמוך ב-{n} ימים', under: 'זול ב-{n}% מהמחיר הרגיל', over: 'יקר ב-{n}% מהמחיר הרגיל' },
    recent: 'חיפושים אחרונים',
    clear: 'ניקוי',
    popular: 'פופולרי עכשיו',
    surprise: 'לא בטוחים? הפתיעו אותי',
    link: 'לבדוק את המחיר של המוצר הזה',
    examples: ['מטען נייד', 'כפפות מחוממות', 'מנורת שולחן', 'אוזניות'],
  },
  fr: {
    products: 'Produits',
    pages: 'Guides et catégories',
    kinds: { collection: 'Catégorie', guide: 'Guide', compare: 'Comparatif', trend: 'Tendance' },
    store: 'Chez {store}',
    storeNote: 'Vendu par {store}, à son propre prix. Une annonce distincte, pas le même article que ceux d’AliExpress.',
    storeCta: 'Voir chez {store}',
    all: 'Tous les résultats pour « {q} »',
    wide: 'Chercher « {q} » sur tout AliExpress',
    none: 'Aucun des produits que nous suivons ne correspond à « {q} ».',
    failed: 'Les produits n’ont pas pu être chargés pour le moment.',
    offline: 'Vous êtes hors ligne. Les suggestions reviendront avec la connexion.',
    count: 'Suggestions : {n}. Utilisez les flèches haut et bas.',
    checking: 'Recherche d’autres produits sur AliExpress',
    partial: 'AliExpress n’a pas répondu : cette liste ne contient que les produits que nous suivons déjà.',
    noAnswer: 'AliExpress n’a pas répondu, la recherche n’a donc pas pu aboutir.',
    retry: 'Réessayer',
    near: 'Aucun produit ne correspond à tous les mots de « {q} ». Voici les plus proches.',
    mentions: 'D’autres articles qui mentionnent « {q} »',
    narrow: 'Affiner',
    goodPrice: 'Bon prix en ce moment',
    sold: '{n} vendus',
    deal: { low: 'Plus bas sur {n} jours', under: '{n} % sous son prix habituel', over: '{n} % au-dessus de son prix habituel' },
    recent: 'Recherches récentes',
    clear: 'Effacer',
    popular: 'Populaire en ce moment',
    surprise: 'Pas d’idée ? Surprenez-moi',
    link: 'Vérifier le prix de ce produit',
    examples: ['batterie externe', 'gants chauffants', 'lampe de bureau', 'mini projecteur'],
  },
  de: {
    products: 'Produkte',
    pages: 'Ratgeber und Kategorien',
    kinds: { collection: 'Kategorie', guide: 'Ratgeber', compare: 'Vergleich', trend: 'Trend' },
    store: 'Bei {store}',
    storeNote: 'Verkauft von {store} zum eigenen Preis. Ein eigenes Angebot, nicht derselbe Artikel wie bei AliExpress.',
    storeCta: 'Bei {store} ansehen',
    all: 'Alle Ergebnisse für „{q}“',
    wide: '„{q}“ auf ganz AliExpress suchen',
    none: 'Keines der Produkte, die wir beobachten, passt zu „{q}“.',
    failed: 'Die Produkte konnten gerade nicht geladen werden.',
    offline: 'Du bist offline. Die Vorschläge kommen mit der Verbindung zurück.',
    count: 'Vorschläge: {n}. Mit den Pfeiltasten auswählen.',
    checking: 'Weitere Produkte auf AliExpress werden gesucht',
    partial: 'AliExpress hat nicht geantwortet. Die Liste zeigt nur Produkte, die wir bereits beobachten.',
    noAnswer: 'AliExpress hat nicht geantwortet, deshalb ist die Suche nicht abgeschlossen.',
    retry: 'Noch einmal versuchen',
    near: 'Kein Produkt passt zu jedem Wort von „{q}“. Diese kommen am nächsten.',
    mentions: 'Andere Artikel, die „{q}“ erwähnen',
    narrow: 'Eingrenzen',
    goodPrice: 'Gerade günstig',
    sold: '{n} verkauft',
    deal: { low: 'Tiefster Preis in {n} Tagen', under: '{n} % unter dem üblichen Preis', over: '{n} % über dem üblichen Preis' },
    recent: 'Letzte Suchen',
    clear: 'Löschen',
    popular: 'Gerade beliebt',
    surprise: 'Keine Idee? Überrasch mich',
    link: 'Preis dieses Produkts prüfen',
    examples: ['Powerbank', 'beheizbare Handschuhe', 'Schreibtischlampe', 'Mini Beamer'],
  },
  es: {
    products: 'Productos',
    pages: 'Guías y categorías',
    kinds: { collection: 'Categoría', guide: 'Guía', compare: 'Comparativa', trend: 'Tendencia' },
    store: 'En {store}',
    storeNote: 'Lo vende {store} a su propio precio. Es un anuncio aparte, no el mismo artículo que los de AliExpress.',
    storeCta: 'Ver en {store}',
    all: 'Todos los resultados para «{q}»',
    wide: 'Buscar «{q}» en todo AliExpress',
    none: 'Ninguno de los productos que seguimos coincide con «{q}».',
    failed: 'No se pudieron cargar los productos en este momento.',
    offline: 'No tienes conexión. Las sugerencias volverán cuando se recupere.',
    count: 'Sugerencias: {n}. Usa las flechas arriba y abajo.',
    checking: 'Buscando más productos en AliExpress',
    partial: 'AliExpress no respondió, así que la lista solo tiene productos que ya seguimos.',
    noAnswer: 'AliExpress no respondió, así que no pudimos terminar la búsqueda.',
    retry: 'Reintentar',
    near: 'Ningún producto coincide con todas las palabras de «{q}». Estos son los más parecidos.',
    mentions: 'Otros artículos que mencionan «{q}»',
    narrow: 'Afinar',
    goodPrice: 'Buen precio ahora',
    sold: '{n} vendidos',
    deal: { low: 'El más bajo en {n} días', under: '{n} % por debajo de su precio habitual', over: '{n} % por encima de su precio habitual' },
    recent: 'Búsquedas recientes',
    clear: 'Borrar',
    popular: 'Popular ahora',
    surprise: '¿Sin ideas? Sorpréndeme',
    link: 'Comprobar el precio de este producto',
    examples: ['batería externa', 'guantes calefactables', 'lámpara de escritorio', 'mini proyector'],
  },
  it: {
    products: 'Prodotti',
    pages: 'Guide e categorie',
    kinds: { collection: 'Categoria', guide: 'Guida', compare: 'Confronto', trend: 'Tendenza' },
    store: 'Su {store}',
    storeNote: 'Venduto da {store} al suo prezzo. È un’inserzione separata, non lo stesso articolo di quelli di AliExpress.',
    storeCta: 'Vedi su {store}',
    all: 'Tutti i risultati per «{q}»',
    wide: 'Cerca «{q}» in tutto AliExpress',
    none: 'Nessuno dei prodotti che seguiamo corrisponde a «{q}».',
    failed: 'Al momento non è stato possibile caricare i prodotti.',
    offline: 'Sei offline. I suggerimenti torneranno con la connessione.',
    count: 'Suggerimenti: {n}. Usa le frecce su e giù.',
    checking: 'Cerchiamo altri prodotti su AliExpress',
    partial: 'AliExpress non ha risposto, quindi l’elenco contiene solo i prodotti che già seguiamo.',
    noAnswer: 'AliExpress non ha risposto, quindi la ricerca non è stata completata.',
    retry: 'Riprova',
    near: 'Nessun prodotto corrisponde a tutte le parole di «{q}». Questi sono i più vicini.',
    mentions: 'Altri articoli che citano «{q}»',
    narrow: 'Affina',
    goodPrice: 'Buon prezzo ora',
    sold: '{n} venduti',
    deal: { low: 'Il più basso in {n} giorni', under: '{n}% sotto il suo prezzo abituale', over: '{n}% sopra il suo prezzo abituale' },
    recent: 'Ricerche recenti',
    clear: 'Cancella',
    popular: 'Popolari ora',
    surprise: 'Senza idee? Sorprendimi',
    link: 'Controlla il prezzo di questo prodotto',
    examples: ['power bank', 'guanti riscaldati', 'lampada da scrivania', 'mini proiettore'],
  },
  ru: {
    products: 'Товары',
    pages: 'Гиды и категории',
    kinds: { collection: 'Категория', guide: 'Гид', compare: 'Сравнение', trend: 'Тренд' },
    store: 'В магазине {store}',
    storeNote: 'Продаёт {store} по своей цене. Это отдельное предложение, а не тот же товар, что на AliExpress.',
    storeCta: 'Открыть в {store}',
    all: 'Все результаты по запросу «{q}»',
    wide: 'Искать «{q}» по всему AliExpress',
    none: 'Среди товаров, за которыми мы следим, нет «{q}».',
    failed: 'Товары сейчас не загрузились.',
    offline: 'Нет подключения к интернету. Подсказки появятся, когда связь восстановится.',
    count: 'Подсказок: {n}. Выбирайте стрелками вверх и вниз.',
    checking: 'Ищем другие товары на AliExpress',
    partial: 'AliExpress не ответил, поэтому в списке только товары, за которыми мы уже следим.',
    noAnswer: 'AliExpress не ответил, поэтому поиск не завершён.',
    retry: 'Повторить',
    near: 'Нет товара, который подходит под все слова «{q}». Вот самые близкие.',
    mentions: 'Другие товары, где упоминается «{q}»',
    narrow: 'Уточнить',
    goodPrice: 'Сейчас дешевле обычного',
    sold: '{n} продано',
    deal: { low: 'Минимум за {n} дн.', under: 'На {n}% ниже обычной цены', over: 'На {n}% выше обычной цены' },
    recent: 'Недавние запросы',
    clear: 'Очистить',
    popular: 'Популярно сейчас',
    surprise: 'Нет идей? Удиви меня',
    link: 'Проверить цену этого товара',
    examples: ['повербанк', 'перчатки с подогревом', 'настольная лампа', 'мини проектор'],
  },
};

export const searchBoxCopy = (lang: string): SearchCopy => SEARCH_BOX_COPY[lang] || SEARCH_BOX_COPY.en;

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));

/** 34066 as "34.1k", the way product cards write it. */
export const shortCount = (n: number): string => (n > 999 ? `${(n / 1000).toFixed(1)}k` : String(n));

export const dealLabel = (d: DealTag, copy: SearchCopy): string => fill(copy.deal[d.kind], { n: d.n });
