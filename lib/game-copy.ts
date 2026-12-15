/**
 * Copy for Guess the Price and the places that point at it, in every site language.
 * The game rounds themselves come from lib/picks.ts; nothing here states a number.
 */

export interface GameCopy {
  title: string;
  lead: string;
  round: (i: number, n: number) => string;
  correct: string;
  close: string;
  wrong: string;
  actual: string;
  sold: (n: number) => string;
  drop: (n: number) => string;
  buyers: (stars: string, n: string) => string;
  next: string;
  see: string;
  done: string;
  outOf: (n: number) => string;
  share: string;
  empty: string;
  browse: string;
}

export const GAME_COPY: Record<string, GameCopy> = {
  en: {
    title: 'Guess the Price',
    lead: 'Five products people are actually buying right now. How close can you get?',
    round: (i, n) => `Round ${i} of ${n}`,
    correct: 'Spot on',
    close: 'Close',
    wrong: 'Not even close',
    actual: 'Actual price',
    sold: (n) => `${n} sold a day lately`,
    drop: (n) => `${n}% below its own median price`,
    buyers: (s, n) => `${s} ★ from ${n} buyer ratings`,
    next: 'Next product',
    see: 'See it on Shopli',
    done: 'You scored',
    outOf: (n) => `out of ${n}`,
    share: 'I scored {score} on Shopli Guess the Price',
    empty: 'No game today — come back after the next daily update.',
    browse: 'Browse trending instead',
  },
  he: {
    title: 'נחשו את המחיר',
    lead: 'חמישה מוצרים שאנשים קונים ממש עכשיו. כמה קרוב תגיעו?',
    round: (i, n) => `סיבוב ${i} מתוך ${n}`,
    correct: 'בול',
    close: 'קרוב',
    wrong: 'רחוק מאוד',
    actual: 'המחיר האמיתי',
    sold: (n) => `${n} נמכרים ביום בזמן האחרון`,
    drop: (n) => `${n}% מתחת למחיר החציוני שלו`,
    buyers: (s, n) => `${s} ★ מתוך ${n} דירוגי קונים`,
    next: 'המוצר הבא',
    see: 'לצפייה בשופלי',
    done: 'הניקוד שלכם',
    outOf: (n) => `מתוך ${n}`,
    share: 'קלעתי {score} במשחק "נחשו את המחיר" של שופלי',
    empty: 'אין משחק היום — חזרו אחרי העדכון היומי הבא.',
    browse: 'לצפייה בטרנדים',
  },
  fr: {
    title: 'Devinez le prix',
    lead: 'Cinq produits que les gens achètent vraiment en ce moment. À quel point pouvez-vous vous approcher ?',
    round: (i, n) => `Manche ${i} sur ${n}`,
    correct: 'En plein dans le mille',
    close: 'Proche',
    wrong: 'Loin du compte',
    actual: 'Prix réel',
    sold: (n) => `${n} vendus par jour récemment`,
    drop: (n) => `${n} % sous son prix médian`,
    buyers: (s, n) => `${s} ★ sur ${n} avis d’acheteurs`,
    next: 'Produit suivant',
    see: 'Le voir sur Shopli',
    done: 'Votre score',
    outOf: (n) => `sur ${n}`,
    share: 'J’ai fait {score} à Devinez le prix sur Shopli',
    empty: 'Pas de jeu aujourd’hui — revenez après la prochaine mise à jour quotidienne.',
    browse: 'Voir les tendances',
  },
  de: {
    title: 'Errate den Preis',
    lead: 'Fünf Produkte, die gerade wirklich gekauft werden. Wie nah kommst du heran?',
    round: (i, n) => `Runde ${i} von ${n}`,
    correct: 'Volltreffer',
    close: 'Nah dran',
    wrong: 'Weit daneben',
    actual: 'Tatsächlicher Preis',
    sold: (n) => `Zuletzt ${n} Verkäufe pro Tag`,
    drop: (n) => `${n} % unter dem eigenen Medianpreis`,
    buyers: (s, n) => `${s} ★ aus ${n} Käuferbewertungen`,
    next: 'Nächstes Produkt',
    see: 'Auf Shopli ansehen',
    done: 'Dein Ergebnis',
    outOf: (n) => `von ${n}`,
    share: 'Ich habe {score} bei „Errate den Preis“ auf Shopli',
    empty: 'Heute kein Spiel — komm nach dem nächsten täglichen Update wieder.',
    browse: 'Stattdessen Trends ansehen',
  },
  es: {
    title: 'Adivina el precio',
    lead: 'Cinco productos que la gente está comprando ahora mismo. ¿Cuánto te acercas?',
    round: (i, n) => `Ronda ${i} de ${n}`,
    correct: 'Justo',
    close: 'Cerca',
    wrong: 'Lejísimos',
    actual: 'Precio real',
    sold: (n) => `${n} vendidos al día últimamente`,
    drop: (n) => `${n} % por debajo de su precio mediano`,
    buyers: (s, n) => `${s} ★ de ${n} valoraciones de compradores`,
    next: 'Siguiente producto',
    see: 'Verlo en Shopli',
    done: 'Tu puntuación',
    outOf: (n) => `de ${n}`,
    share: 'Saqué {score} en Adivina el precio de Shopli',
    empty: 'Hoy no hay juego — vuelve tras la próxima actualización diaria.',
    browse: 'Ver tendencias',
  },
  it: {
    title: 'Indovina il prezzo',
    lead: 'Cinque prodotti che la gente sta davvero comprando adesso. Quanto ti avvicini?',
    round: (i, n) => `Round ${i} di ${n}`,
    correct: 'Preciso',
    close: 'Vicino',
    wrong: 'Lontanissimo',
    actual: 'Prezzo reale',
    sold: (n) => `${n} venduti al giorno di recente`,
    drop: (n) => `${n}% sotto il suo prezzo mediano`,
    buyers: (s, n) => `${s} ★ da ${n} valutazioni di acquirenti`,
    next: 'Prodotto successivo',
    see: 'Guardalo su Shopli',
    done: 'Il tuo punteggio',
    outOf: (n) => `su ${n}`,
    share: 'Ho fatto {score} a Indovina il prezzo su Shopli',
    empty: 'Oggi niente gioco — torna dopo il prossimo aggiornamento giornaliero.',
    browse: 'Vedi le tendenze',
  },
  ru: {
    title: 'Угадай цену',
    lead: 'Пять товаров, которые люди покупают прямо сейчас. Насколько близко вы угадаете?',
    round: (i, n) => `Раунд ${i} из ${n}`,
    correct: 'В точку',
    close: 'Близко',
    wrong: 'Далеко',
    actual: 'Настоящая цена',
    sold: (n) => `В последнее время продаётся ${n} в день`,
    drop: (n) => `На ${n}% ниже своей медианной цены`,
    buyers: (s, n) => `${s} ★ по ${n} оценкам покупателей`,
    next: 'Следующий товар',
    see: 'Открыть на Shopli',
    done: 'Ваш результат',
    outOf: (n) => `из ${n}`,
    share: 'Мой результат в «Угадай цену» на Shopli: {score}',
    empty: 'Сегодня игры нет — возвращайтесь после следующего ежедневного обновления.',
    browse: 'Посмотреть тренды',
  },
};

export const gameCopy = (lang: string): GameCopy => GAME_COPY[lang] || GAME_COPY.en;

interface Promo {
  heading: string;
  body: string;
  cta: string;
}

/** The game's card on the homepage and on a page for an ended deal. */
export const GAME_PROMO: Record<string, Promo> = {
  en: { heading: 'Guess the Price', body: 'Five products people are buying right now. How close can you get?', cta: 'Play' },
  he: { heading: 'נחשו את המחיר', body: 'חמישה מוצרים שאנשים קונים ממש עכשיו. כמה קרוב תגיעו?', cta: 'לשחק' },
  fr: { heading: 'Devinez le prix', body: 'Cinq produits que les gens achètent en ce moment. À quel point pouvez-vous vous approcher ?', cta: 'Jouer' },
  de: { heading: 'Errate den Preis', body: 'Fünf Produkte, die gerade gekauft werden. Wie nah kommst du heran?', cta: 'Spielen' },
  es: { heading: 'Adivina el precio', body: 'Cinco productos que la gente compra ahora mismo. ¿Cuánto te acercas?', cta: 'Jugar' },
  it: { heading: 'Indovina il prezzo', body: 'Cinque prodotti che la gente compra adesso. Quanto ti avvicini?', cta: 'Gioca' },
  ru: { heading: 'Угадай цену', body: 'Пять товаров, которые люди покупают прямо сейчас. Насколько близко вы угадаете?', cta: 'Играть' },
};

export const promoCopy = (lang: string): Promo => GAME_PROMO[lang] || GAME_PROMO.en;

/** The homepage's second tile, which points at the trend hub. */
export const TREND_TILE: Record<string, { heading: string; body: string; cta: string }> = {
  en: { heading: 'Trend watch', body: 'Products that are picking up speed right now.', cta: 'See trends' },
  he: { heading: 'מעקב טרנדים', body: 'מוצרים שצוברים תאוצה ממש עכשיו.', cta: 'לטרנדים' },
  fr: { heading: 'Veille tendances', body: 'Des produits qui prennent de la vitesse en ce moment.', cta: 'Voir les tendances' },
  de: { heading: 'Trendbeobachtung', body: 'Produkte, die gerade Fahrt aufnehmen.', cta: 'Trends ansehen' },
  es: { heading: 'Radar de tendencias', body: 'Productos que están cogiendo velocidad ahora mismo.', cta: 'Ver tendencias' },
  it: { heading: 'Radar tendenze', body: 'Prodotti che stanno prendendo velocità adesso.', cta: 'Vedi le tendenze' },
  ru: { heading: 'Радар трендов', body: 'Товары, которые набирают обороты прямо сейчас.', cta: 'Смотреть тренды' },
};

export const trendTileCopy = (lang: string) => TREND_TILE[lang] || TREND_TILE.en;
