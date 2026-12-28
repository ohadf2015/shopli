/** Labels around the kit pages, in every language a region uses. */
export type KitLang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';

export interface KitUi {
  home: string;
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
