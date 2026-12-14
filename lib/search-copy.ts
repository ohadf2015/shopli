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
    offline: 'Sie sind offline. Die Vorschläge kommen mit der Verbindung zurück.',
    count: 'Vorschläge: {n}. Mit den Pfeiltasten auswählen.',
    checking: 'Weitere Produkte auf AliExpress werden gesucht',
    partial: 'AliExpress hat nicht geantwortet. Die Liste zeigt nur Produkte, die wir bereits beobachten.',
    noAnswer: 'AliExpress hat nicht geantwortet, deshalb ist die Suche nicht abgeschlossen.',
    retry: 'Noch einmal versuchen',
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
  },
};

export const searchBoxCopy = (lang: string): SearchCopy => SEARCH_BOX_COPY[lang] || SEARCH_BOX_COPY.en;

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));
