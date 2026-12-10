/** Labels around the kit pages, in every language a region uses. */
export type KitLang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';

export interface KitUi {
  home: string;
  method: string;
  share: string;
  faq: string;
  more: string;
  addKit: string;
  kitSaved: string;
  viewWishlist: string;
  addWish: string;
  removeWish: string;
  freeShip: string;
  compare: string;
  sold: (n: string) => string;
}

export const KIT_UI: Record<KitLang, KitUi> = {
  en: {
    home: 'Home',
    method: 'How we picked: for each piece we search live AliExpress listings, rank them on rating and order volume, and drop items under 90% positive feedback or 100 orders whenever better ones are available. Prices are refreshed about every hour and can change on AliExpress.',
    share: 'Like this kit? Share it:',
    faq: 'FAQ',
    more: 'More kits',
    addKit: 'Add kit to wishlist',
    kitSaved: 'Kit saved',
    viewWishlist: 'View wishlist',
    addWish: 'Add to wishlist',
    removeWish: 'Remove from wishlist',
    freeShip: 'Free ship',
    compare: 'Compare',
    sold: (n) => `${n} sold`,
  },
  he: {
    home: 'דף הבית',
    method: 'איך בחרנו: לכל פריט אנחנו מחפשים מוצרים חיים באליאקספרס, ממיינים לפי דירוג וכמות הזמנות, ומורידים פריטים עם פחות מ-90% משוב חיובי או פחות מ-100 הזמנות כשיש חלופות טובות יותר. המחירים מתעדכנים בערך כל שעה ועשויים להשתנות באליאקספרס.',
    share: 'אהבתם את הערכה? שתפו:',
    faq: 'שאלות נפוצות',
    more: 'ערכות דומות',
    addKit: 'הוסף ערכה למועדפים',
    kitSaved: 'הערכה נוספה למועדפים',
    viewWishlist: 'למועדפים',
    addWish: 'הוסף למועדפים',
    removeWish: 'הסר מהמועדפים',
    freeShip: 'משלוח חינם',
    compare: 'השווה',
    sold: (n) => `${n} נמכרו`,
  },
  fr: {
    home: 'Accueil',
    method: 'Notre méthode : pour chaque pièce, nous cherchons les annonces AliExpress en direct, nous les classons selon la note et le nombre de commandes, et nous écartons celles sous 90 % d’avis positifs ou 100 commandes quand il existe mieux. Les prix sont mis à jour environ toutes les heures et peuvent changer sur AliExpress.',
    share: 'Ce kit vous plaît ? Partagez-le :',
    faq: 'Questions fréquentes',
    more: 'Autres kits',
    addKit: 'Ajouter le kit aux favoris',
    kitSaved: 'Kit enregistré',
    viewWishlist: 'Voir les favoris',
    addWish: 'Ajouter aux favoris',
    removeWish: 'Retirer des favoris',
    freeShip: 'Livraison gratuite',
    compare: 'Comparer',
    sold: (n) => `${n} vendus`,
  },
  de: {
    home: 'Startseite',
    method: 'So wählen wir aus: Für jedes Teil durchsuchen wir aktuelle AliExpress-Angebote, sortieren sie nach Bewertung und Bestellungen und lassen Artikel unter 90 % positiver Bewertungen oder 100 Bestellungen weg, wenn es bessere gibt. Die Preise werden etwa stündlich aktualisiert und können sich auf AliExpress ändern.',
    share: 'Gefällt dir das Set? Teile es:',
    faq: 'Häufige Fragen',
    more: 'Weitere Sets',
    addKit: 'Set auf die Wunschliste',
    kitSaved: 'Set gespeichert',
    viewWishlist: 'Zur Wunschliste',
    addWish: 'Auf die Wunschliste',
    removeWish: 'Von der Wunschliste entfernen',
    freeShip: 'Gratis Versand',
    compare: 'Vergleichen',
    sold: (n) => `${n} verkauft`,
  },
  es: {
    home: 'Inicio',
    method: 'Cómo elegimos: para cada pieza buscamos anuncios de AliExpress en directo, los ordenamos por valoración y número de pedidos, y quitamos los que tienen menos del 90 % de valoraciones positivas o menos de 100 pedidos cuando hay opciones mejores. Los precios se actualizan cada hora más o menos y pueden cambiar en AliExpress.',
    share: '¿Te gusta este kit? Compártelo:',
    faq: 'Preguntas frecuentes',
    more: 'Más kits',
    addKit: 'Añadir el kit a favoritos',
    kitSaved: 'Kit guardado',
    viewWishlist: 'Ver favoritos',
    addWish: 'Añadir a favoritos',
    removeWish: 'Quitar de favoritos',
    freeShip: 'Envío gratis',
    compare: 'Comparar',
    sold: (n) => `${n} vendidos`,
  },
  it: {
    home: 'Home',
    method: 'Come scegliamo: per ogni pezzo cerchiamo le inserzioni AliExpress in tempo reale, le ordiniamo per voto e numero di ordini, e scartiamo quelle sotto il 90% di feedback positivi o 100 ordini quando ce ne sono di migliori. I prezzi si aggiornano circa ogni ora e possono cambiare su AliExpress.',
    share: 'Ti piace questo kit? Condividilo:',
    faq: 'Domande frequenti',
    more: 'Altri kit',
    addKit: 'Aggiungi il kit ai preferiti',
    kitSaved: 'Kit salvato',
    viewWishlist: 'Vedi i preferiti',
    addWish: 'Aggiungi ai preferiti',
    removeWish: 'Rimuovi dai preferiti',
    freeShip: 'Spedizione gratuita',
    compare: 'Confronta',
    sold: (n) => `${n} venduti`,
  },
  ru: {
    home: 'Главная',
    method: 'Как мы выбираем: для каждого предмета мы ищем актуальные объявления на AliExpress, сортируем их по оценке и числу заказов и убираем товары с долей положительных отзывов ниже 90% или меньше чем 100 заказами, если есть варианты лучше. Цены обновляются примерно раз в час и могут меняться на AliExpress.',
    share: 'Понравился набор? Поделитесь:',
    faq: 'Частые вопросы',
    more: 'Другие наборы',
    addKit: 'Добавить набор в избранное',
    kitSaved: 'Набор сохранён',
    viewWishlist: 'Открыть избранное',
    addWish: 'В избранное',
    removeWish: 'Убрать из избранного',
    freeShip: 'Бесплатная доставка',
    compare: 'Сравнить',
    sold: (n) => `${n} продано`,
  },
};

export function kitUi(lang: string | undefined): KitUi {
  return KIT_UI[(lang as KitLang) in KIT_UI ? (lang as KitLang) : 'en'];
}
