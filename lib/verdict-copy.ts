import type { Verdict, VerdictKind } from './verdict';

type Money = (n: number) => string;

interface VerdictCopy {
  labels: Record<VerdictKind, string>;
  new: string;
  mixed: string;
  lowest: (days: number, usual: string) => string;
  under: (pct: number, usual: string, days: number) => string;
  above: (pct: number, usual: string, low: string) => string;
  fair: (usual: string, low: string, high: string) => string;
  steady: (price: string) => string;
}

const COPY: Record<string, VerdictCopy> = {
  en: {
    labels: { good: 'Good time to buy', fair: 'Fair price', wait: 'Pricier than usual', mixed: 'Buyers are mixed', new: 'New to our tracking' },
    new: "We haven't tracked its price long enough to judge yet. Lean on the rating and reviews.",
    mixed: 'Its buyer rating is lower than the products we usually point to. Read the reviews first.',
    lowest: (d, u) => `The lowest price we've seen in ${d} days. It's usually around ${u}.`,
    under: (p, u, d) => `${p}% under its usual ${u} over the last ${d} days.`,
    above: (p, u, l) => `${p}% above its usual ${u}. We've seen it at ${l}.`,
    fair: (u, l, h) => `Close to its usual ${u}. It has ranged from ${l} to ${h}.`,
    steady: (p) => `It has cost ${p} every day we checked.`,
  },
  he: {
    labels: { good: 'זמן טוב לקנות', fair: 'מחיר הוגן', wait: 'יקר מהרגיל', mixed: 'הקונים חלוקים', new: 'חדש במעקב שלנו' },
    new: 'עוד אין לנו מספיק ימים של מחירים כדי לשפוט. בדקו את הדירוג והביקורות.',
    mixed: 'הדירוג נמוך מהרגיל למוצרים שאנחנו ממליצים עליהם. קראו את הביקורות לפני שקונים.',
    lowest: (d, u) => `המחיר הנמוך ביותר שראינו ב-${d} הימים האחרונים. בדרך כלל ${u}.`,
    under: (p, u, d) => `${p}% מתחת למחיר הרגיל שלו (${u}) ב-${d} הימים האחרונים.`,
    above: (p, u, l) => `${p}% מעל המחיר הרגיל שלו (${u}). הוא כבר היה ב-${l}.`,
    fair: (u, l, h) => `קרוב למחיר הרגיל שלו (${u}). נע בין ${l} ל-${h}.`,
    steady: (p) => `המחיר היה ${p} בכל הימים שבדקנו.`,
  },
  fr: {
    labels: { good: 'Bon prix', fair: 'Prix correct', wait: 'Plus cher que d’habitude', mixed: 'Avis partagés', new: 'Suivi récent' },
    new: 'Nous ne suivons pas son prix depuis assez longtemps pour en juger. Fiez-vous à la note et aux avis.',
    mixed: 'Sa note est plus basse que celle des produits que nous mettons en avant. Lisez d’abord les avis.',
    lowest: (d, u) => `Le prix le plus bas que nous ayons vu en ${d} jours. D’habitude, il est autour de ${u}.`,
    under: (p, u, d) => `${p} % de moins que son prix habituel (${u}) sur les ${d} derniers jours.`,
    above: (p, u, l) => `${p} % de plus que son prix habituel (${u}). Nous l’avons déjà vu à ${l}.`,
    fair: (u, l, h) => `Proche de son prix habituel (${u}). Il a varié de ${l} à ${h}.`,
    steady: (p) => `Il était à ${p} chaque jour où nous avons vérifié.`,
  },
  de: {
    labels: { good: 'Guter Preis', fair: 'Fairer Preis', wait: 'Teurer als sonst', mixed: 'Geteilte Meinungen', new: 'Neu beobachtet' },
    new: 'Wir beobachten den Preis noch nicht lange genug für ein Urteil. Achten Sie auf Bewertung und Rezensionen.',
    mixed: 'Die Bewertung ist niedriger als bei Produkten, die wir sonst zeigen. Lesen Sie zuerst die Rezensionen.',
    lowest: (d, u) => `Der niedrigste Preis, den wir in ${d} Tagen gesehen haben. Üblich sind etwa ${u}.`,
    under: (p, u, d) => `${p} % unter dem üblichen Preis von ${u} in den letzten ${d} Tagen.`,
    above: (p, u, l) => `${p} % über dem üblichen Preis von ${u}. Wir haben ihn schon bei ${l} gesehen.`,
    fair: (u, l, h) => `Nahe am üblichen Preis von ${u}. Er lag zwischen ${l} und ${h}.`,
    steady: (p) => `An jedem geprüften Tag lag der Preis bei ${p}.`,
  },
  es: {
    labels: { good: 'Buen precio', fair: 'Precio normal', wait: 'Más caro de lo habitual', mixed: 'Opiniones divididas', new: 'Seguimiento reciente' },
    new: 'Todavía no seguimos su precio el tiempo suficiente para juzgarlo. Fíjate en la valoración y las reseñas.',
    mixed: 'Su valoración es más baja que la de los productos que solemos mostrar. Lee antes las reseñas.',
    lowest: (d, u) => `El precio más bajo que hemos visto en ${d} días. Lo habitual es alrededor de ${u}.`,
    under: (p, u, d) => `Un ${p} % por debajo de su precio habitual (${u}) en los últimos ${d} días.`,
    above: (p, u, l) => `Un ${p} % por encima de su precio habitual (${u}). Lo hemos visto a ${l}.`,
    fair: (u, l, h) => `Cerca de su precio habitual (${u}). Se ha movido entre ${l} y ${h}.`,
    steady: (p) => `Ha costado ${p} todos los días que lo revisamos.`,
  },
  it: {
    labels: { good: 'Buon prezzo', fair: 'Prezzo giusto', wait: 'Più caro del solito', mixed: 'Pareri contrastanti', new: 'Monitorato da poco' },
    new: 'Non seguiamo il suo prezzo da abbastanza tempo per giudicare. Guarda la valutazione e le recensioni.',
    mixed: 'La valutazione è più bassa di quella dei prodotti che di solito segnaliamo. Leggi prima le recensioni.',
    lowest: (d, u) => `Il prezzo più basso che abbiamo visto in ${d} giorni. Di solito è intorno a ${u}.`,
    under: (p, u, d) => `Il ${p}% in meno del prezzo abituale (${u}) negli ultimi ${d} giorni.`,
    above: (p, u, l) => `Il ${p}% in più del prezzo abituale (${u}). Lo abbiamo visto a ${l}.`,
    fair: (u, l, h) => `Vicino al prezzo abituale (${u}). È andato da ${l} a ${h}.`,
    steady: (p) => `È costato ${p} in tutti i giorni controllati.`,
  },
  ru: {
    labels: { good: 'Хорошая цена', fair: 'Нормальная цена', wait: 'Дороже обычного', mixed: 'Мнения разделились', new: 'Следим недавно' },
    new: 'Мы ещё недостаточно долго следим за ценой, чтобы судить. Ориентируйтесь на рейтинг и отзывы.',
    mixed: 'Рейтинг ниже, чем у товаров, которые мы обычно показываем. Сначала прочитайте отзывы.',
    lowest: (d, u) => `Самая низкая цена за период наблюдений (дней: ${d}). Обычно около ${u}.`,
    under: (p, u, d) => `На ${p}% ниже обычной цены (${u}) за период наблюдений (дней: ${d}).`,
    above: (p, u, l) => `На ${p}% выше обычной цены (${u}). Мы видели цену ${l}.`,
    fair: (u, l, h) => `Близко к обычной цене (${u}). Менялась от ${l} до ${h}.`,
    steady: (p) => `Во все проверенные дни цена была ${p}.`,
  },
};

const copyFor = (lang: string) => COPY[lang] || COPY.en;

export function verdictLabel(kind: VerdictKind, lang: string): string {
  return copyFor(lang).labels[kind];
}

/** One plain sentence on why. `fmt` formats a price in the page's currency. */
export function verdictReason(v: Verdict, lang: string, fmt: Money): string {
  const c = copyFor(lang);
  if (v.kind === 'new' || v.kind === 'mixed') return c[v.kind];
  const usual = fmt(v.median!);
  if (v.kind === 'good') return v.isLowest ? c.lowest(v.spanDays, usual) : c.under(Math.abs(v.vsMedianPct!), usual, v.spanDays);
  if (v.kind === 'wait') return c.above(v.vsMedianPct!, usual, fmt(v.low!));
  const [low, high] = [fmt(v.low!), fmt(v.high!)];
  return low === high ? c.steady(low) : c.fair(usual, low, high);
}
