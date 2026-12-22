import type { RegionConfig } from './regions';

type Lang = RegionConfig['lang'];

/** Products near the guide's subject, or today's picks when nothing near it could be read. */
export type ClosestMode = 'closest' | 'picks';

interface ClosestCopy {
  /** On the button that leads to the products. */
  button: string;
  closest: { heading: string; note: string };
  picks: { heading: string; note: string };
  /** Heading when no product could be read at all. */
  empty: string;
  /** Link to the best sellers, under the products. */
  all: string;
}

export const CLOSEST_COPY: Record<Lang, ClosestCopy> = {
  en: {
    button: 'See what is on sale now',
    closest: { heading: 'The closest products on sale now', note: 'We have no pick for this guide right now. These are the closest products on sale. Some are a different type, so read the listing before you order.' },
    picks: { heading: 'Other products on sale now', note: 'We have no pick for this guide right now. These are today’s picks from the rest of the shop.' },
    empty: 'No pick right now',
    all: 'See the best sellers',
  },
  he: {
    button: 'מה אפשר לקנות עכשיו',
    closest: { heading: 'המוצרים הכי קרובים שנמכרים עכשיו', note: 'כרגע אין לנו המלצה למדריך הזה. אלה המוצרים הכי קרובים שנמכרים עכשיו. חלקם מסוג אחר, אז כדאי לקרוא את דף המוצר לפני שמזמינים.' },
    picks: { heading: 'מוצרים אחרים שנמכרים עכשיו', note: 'כרגע אין לנו המלצה למדריך הזה. אלה המומלצים של היום משאר האתר.' },
    empty: 'כרגע אין המלצה',
    all: 'למוצרים הנמכרים ביותר',
  },
  fr: {
    button: 'Voir ce qui est en vente',
    closest: { heading: 'Les produits les plus proches en vente', note: 'Nous n’avons pas de produit à recommander pour ce guide en ce moment. Voici les produits les plus proches en vente. Certains sont d’un autre type : lisez bien l’annonce avant de commander.' },
    picks: { heading: 'D’autres produits en vente', note: 'Nous n’avons pas de produit à recommander pour ce guide en ce moment. Voici les sélections du jour dans le reste de la boutique.' },
    empty: 'Pas de recommandation pour le moment',
    all: 'Voir les meilleures ventes',
  },
  de: {
    button: 'Ansehen, was es gerade gibt',
    closest: { heading: 'Die ähnlichsten Produkte im Angebot', note: 'Für diesen Ratgeber haben wir gerade keine Empfehlung. Das hier sind die ähnlichsten Produkte, die du jetzt kaufen kannst. Manche sind von anderer Art, also lies die Beschreibung, bevor du bestellst.' },
    picks: { heading: 'Andere Produkte im Angebot', note: 'Für diesen Ratgeber haben wir gerade keine Empfehlung. Das hier sind die Tipps von heute aus dem übrigen Shop.' },
    empty: 'Gerade keine Empfehlung',
    all: 'Zu den Bestsellern',
  },
  es: {
    button: 'Ver qué hay a la venta',
    closest: { heading: 'Los productos más parecidos a la venta', note: 'Ahora mismo no tenemos una recomendación para esta guía. Estos son los más parecidos a la venta. Algunos son de otro tipo: lee bien el anuncio antes de pedir.' },
    picks: { heading: 'Otros productos a la venta', note: 'Ahora mismo no tenemos una recomendación para esta guía. Estos son los elegidos de hoy en el resto de la tienda.' },
    empty: 'Ahora mismo no hay recomendación',
    all: 'Ver los más vendidos',
  },
  it: {
    button: 'Vedi cosa c’è in vendita',
    closest: { heading: 'I prodotti più simili in vendita', note: 'Al momento non abbiamo un consiglio per questa guida. Questi sono i più simili in vendita. Alcuni sono di un altro tipo: leggi bene l’inserzione prima di ordinare.' },
    picks: { heading: 'Altri prodotti in vendita', note: 'Al momento non abbiamo un consiglio per questa guida. Questi sono i consigliati di oggi dal resto del negozio.' },
    empty: 'Al momento nessun consiglio',
    all: 'Vedi i più venduti',
  },
  ru: {
    button: 'Что есть в продаже',
    closest: { heading: 'Самые похожие товары в продаже', note: 'Сейчас у нас нет рекомендации для этого гида. Это самые похожие товары, которые есть в продаже. Некоторые из них другого типа, поэтому прочитайте описание перед заказом.' },
    picks: { heading: 'Другие товары в продаже', note: 'Сейчас у нас нет рекомендации для этого гида. Это подборка на сегодня из остального магазина.' },
    empty: 'Сейчас нет рекомендации',
    all: 'Посмотреть самые продаваемые товары',
  },
};

export const closestCopy = (lang: string): ClosestCopy => CLOSEST_COPY[lang as Lang] || CLOSEST_COPY.en;

export const closestHeading = (lang: string, closest: { mode: ClosestMode } | null) =>
  closest ? closestCopy(lang)[closest.mode].heading : closestCopy(lang).empty;
