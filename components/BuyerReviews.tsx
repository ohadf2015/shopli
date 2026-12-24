import { useState } from 'react';
import type { ProductReviews } from '../lib/reviews';
import { pickReviews, summarizeReviews, variantLabel, type PickedReview, type ReviewGroup } from '../lib/review-summary';
import { cdnImage } from '../lib/img';
import PhotoButton from './PhotoButton';
import { oneDecimal, plural, type PageLang } from '../lib/page-format';

/**
 * What people who actually bought it think, set out so a shopper can decide:
 * the score, what buyers mention, the one thing worth knowing, their photos and
 * words, then the way to buy.
 *
 * Attribution is explicit and repeated: these are AliExpress buyers' reviews,
 * republished, not Shopli reviews. That is also why the page does not emit
 * aggregateRating structured data for them — third-party review content marked
 * up as first-party is a manual-action pattern, and this site is an affiliate.
 *
 * The two counts are labelled separately on purpose. The endpoint reports 6,814
 * ratings and 1,186 written reviews for the same product; showing one number
 * over the other's histogram is the kind of thing a shopper notices.
 */

export interface ReviewsBuy {
  href: string;
  label: string;
  /** The price as the page shows it, with its symbol. */
  price: string;
  /** What the page says about that price: "on AliExpress now", or the day it was last read. */
  priceNote: string;
  product: { id: string; title: string; price: string; currency: string; category: string; region: string };
}

interface Props {
  reviews: ProductReviews;
  rtl: boolean;
  lang: PageLang;
  region: string;
  buy?: ReviewsBuy | null;
}

interface Copy {
  heading: string;
  source: string;
  ratings: (n: string, count: number) => string;
  written: (n: string, count: number) => string;
  mention: string;
  mentionNote: string;
  worth: string;
  concernNote: string;
  topVariant: string;
  ofReviews: (n: string, of: string) => string;
  fit: string;
  fitSmall: string;
  fitOk: string;
  fitLarge: string;
  fitOf: (n: string, count: number) => string;
  photoAlt: (i: number) => string;
  bought: string;
  /** Under the heading: why these reviews and not all of them. */
  picked: string;
  groups: Record<ReviewGroup, { title: string; sub: string }>;
  readWhole: string;
  moreWorth: (n: string, count: number) => string;
  countries: string;
  rated: (avg: string) => string;
}

export const REVIEWS_COPY: Record<string, Copy> = {
  en: {
    heading: 'What buyers say',
    source: 'From verified AliExpress buyers',
    ratings: (n, count) => plural('en', count, `${n} rating`, `${n} ratings`),
    written: (n, count) => plural('en', count, `${n} written review`, `${n} written reviews`),
    mention: 'What buyers mention',
    mentionNote: 'How many buyers picked each tag on AliExpress.',
    worth: 'Worth knowing',
    concernNote: 'Complaints buyers picked on AliExpress.',
    topVariant: 'Most reviewed version',
    ofReviews: (n, of) => `${n} of ${of} reviews`,
    fit: 'Fit',
    fitSmall: 'Runs small',
    fitOk: 'True to size',
    fitLarge: 'Runs large',
    fitOf: (n, count) => plural('en', count, `${n} buyer rated the fit`, `${n} buyers rated the fit`),
    photoAlt: (i) => `Photo ${i} from a buyer. Opens larger.`,
    bought: 'Bought',
    countries: 'Buyers in',
    rated: (avg) => `Buyers rate it ${avg} out of 5`,
    picked: 'Picked because they say something you can use.',
    groups: {
      good: { title: 'The good', sub: 'What buyers liked' },
      bad: { title: 'The bad', sub: 'What bugged them' },
      real: { title: 'In real life', sub: 'Their own photos' },
    },
    readWhole: 'Read the whole review',
    moreWorth: (n, count) => plural('en', count, `${n} more review worth reading`, `${n} more reviews worth reading`),
  },
  he: {
    heading: 'מה הקונים אומרים',
    source: 'מקונים מאומתים באליאקספרס',
    ratings: (n, count) => plural('he', count, 'דירוג אחד', `${n} דירוגים`),
    written: (n, count) => plural('he', count, 'ביקורת כתובה אחת', `${n} ביקורות כתובות`),
    mention: 'מה הקונים מציינים',
    mentionNote: 'כמה קונים בחרו כל תגית באליאקספרס.',
    worth: 'כדאי לדעת',
    concernNote: 'תלונות שקונים בחרו באליאקספרס.',
    topVariant: 'הגרסה שהכי הרבה קונים כתבו עליה',
    ofReviews: (n, of) => `${n} מתוך ${of} ביקורות`,
    fit: 'מידה',
    fitSmall: 'קטן מהמידה',
    fitOk: 'מתאים למידה',
    fitLarge: 'גדול מהמידה',
    fitOf: (n, count) => plural('he', count, 'קונה אחד דירג את המידה', `${n} קונים דירגו את המידה`),
    photoAlt: (i) => `תמונה ${i} מקונה או קונה. נפתחת בגדול.`,
    bought: 'נרכש',
    countries: 'קונים מ',
    rated: (avg) => `הקונים נותנים ${avg} מתוך 5`,
    picked: 'נבחרו כי יש בהן משהו שימושי.',
    groups: {
      good: { title: 'הטוב', sub: 'מה הקונים אהבו' },
      bad: { title: 'הרע', sub: 'מה הפריע להם' },
      real: { title: 'בחיים האמיתיים', sub: 'התמונות שלהם' },
    },
    readWhole: 'לביקורת המלאה',
    moreWorth: (n, count) => plural('he', count, 'עוד ביקורת אחת ששווה לקרוא', `עוד ${n} ביקורות ששווה לקרוא`),
  },
  fr: {
    heading: 'Ce qu’en disent les acheteurs',
    source: 'Acheteurs vérifiés sur AliExpress',
    ratings: (n, count) => plural('fr', count, `${n} note`, `${n} notes`),
    written: (n, count) => plural('fr', count, `${n} avis écrit`, `${n} avis écrits`),
    mention: 'Ce que les acheteurs citent',
    mentionNote: 'Nombre d’acheteurs ayant choisi chaque mot-clé sur AliExpress.',
    worth: 'Bon à savoir',
    concernNote: 'Réserves choisies par les acheteurs sur AliExpress.',
    topVariant: 'Version la plus commentée',
    ofReviews: (n, of) => `${n} avis sur ${of}`,
    fit: 'Taille',
    fitSmall: 'Taille petit',
    fitOk: 'Taille normalement',
    fitLarge: 'Taille grand',
    fitOf: (n, count) => plural('fr', count, `${n} acheteur a noté la taille`, `${n} acheteurs ont noté la taille`),
    photoAlt: (i) => `Photo ${i} d’un acheteur. S’ouvre en grand.`,
    bought: 'Acheté',
    countries: 'Acheteurs en',
    rated: (avg) => `Les acheteurs lui donnent ${avg} sur 5`,
    picked: 'Choisis parce qu’ils disent quelque chose d’utile.',
    groups: {
      good: { title: 'Le bon', sub: 'Ce qui a plu' },
      bad: { title: 'Le moins bon', sub: 'Ce qui a gêné' },
      real: { title: 'En vrai', sub: 'Leurs propres photos' },
    },
    readWhole: 'Lire l’avis complet',
    moreWorth: (n, count) => plural('fr', count, `${n} autre avis utile`, `${n} autres avis utiles`),
  },
  de: {
    heading: 'Was Käufer sagen',
    source: 'Von verifizierten AliExpress-Käufern',
    ratings: (n, count) => plural('de', count, `${n} Bewertung`, `${n} Bewertungen`),
    written: (n, count) => plural('de', count, `${n} geschriebene Rezension`, `${n} geschriebene Rezensionen`),
    mention: 'Was Käufer erwähnen',
    mentionNote: 'Wie viele Käufer jedes Stichwort auf AliExpress gewählt haben.',
    worth: 'Gut zu wissen',
    concernNote: 'Kritikpunkte, die Käufer auf AliExpress gewählt haben.',
    topVariant: 'Am häufigsten bewertete Variante',
    ofReviews: (n, of) => `${n} von ${of} Rezensionen`,
    fit: 'Passform',
    fitSmall: 'Fällt klein aus',
    fitOk: 'Passt genau',
    fitLarge: 'Fällt groß aus',
    fitOf: (n, count) => plural('de', count, `${n} Käufer hat die Passform bewertet`, `${n} Käufer haben die Passform bewertet`),
    photoAlt: (i) => `Foto ${i} von einem Käufer. Öffnet sich groß.`,
    bought: 'Gekauft',
    countries: 'Käufer aus',
    rated: (avg) => `Käufer geben ${avg} von 5`,
    picked: 'Ausgewählt, weil sie etwas Brauchbares sagen.',
    groups: {
      good: { title: 'Das Gute', sub: 'Was Käufern gefiel' },
      bad: { title: 'Das Schlechte', sub: 'Was sie störte' },
      real: { title: 'In echt', sub: 'Ihre eigenen Fotos' },
    },
    readWhole: 'Ganze Rezension lesen',
    moreWorth: (n, count) => plural('de', count, `${n} weitere lesenswerte Rezension`, `${n} weitere lesenswerte Rezensionen`),
  },
  es: {
    heading: 'Lo que dicen los compradores',
    source: 'De compradores verificados de AliExpress',
    ratings: (n, count) => plural('es', count, `${n} valoración`, `${n} valoraciones`),
    written: (n, count) => plural('es', count, `${n} reseña escrita`, `${n} reseñas escritas`),
    mention: 'Lo que mencionan los compradores',
    mentionNote: 'Cuántos compradores eligieron cada etiqueta en AliExpress.',
    worth: 'Conviene saber',
    concernNote: 'Quejas que eligieron los compradores en AliExpress.',
    topVariant: 'Versión con más reseñas',
    ofReviews: (n, of) => `${n} de ${of} reseñas`,
    fit: 'Talla',
    fitSmall: 'Talla pequeña',
    fitOk: 'Talla correcta',
    fitLarge: 'Talla grande',
    fitOf: (n, count) => plural('es', count, `${n} comprador valoró la talla`, `${n} compradores valoraron la talla`),
    photoAlt: (i) => `Foto ${i} de un comprador. Se abre en grande.`,
    bought: 'Comprado',
    countries: 'Compradores en',
    rated: (avg) => `Los compradores le dan ${avg} de 5`,
    picked: 'Elegidas porque dicen algo útil.',
    groups: {
      good: { title: 'Lo bueno', sub: 'Lo que gustó' },
      bad: { title: 'Lo malo', sub: 'Lo que molestó' },
      real: { title: 'En la vida real', sub: 'Sus propias fotos' },
    },
    readWhole: 'Leer la reseña completa',
    moreWorth: (n, count) => plural('es', count, `${n} reseña más que vale la pena leer`, `${n} reseñas más que vale la pena leer`),
  },
  it: {
    heading: 'Cosa dicono gli acquirenti',
    source: 'Da acquirenti verificati su AliExpress',
    ratings: (n, count) => plural('it', count, `${n} valutazione`, `${n} valutazioni`),
    written: (n, count) => plural('it', count, `${n} recensione scritta`, `${n} recensioni scritte`),
    mention: 'Cosa citano gli acquirenti',
    mentionNote: 'Quanti acquirenti hanno scelto ogni etichetta su AliExpress.',
    worth: 'Da sapere',
    concernNote: 'Critiche scelte dagli acquirenti su AliExpress.',
    topVariant: 'Versione più recensita',
    ofReviews: (n, of) => `${n} recensioni su ${of}`,
    fit: 'Vestibilità',
    fitSmall: 'Veste piccolo',
    fitOk: 'Taglia giusta',
    fitLarge: 'Veste grande',
    fitOf: (n, count) => plural('it', count, `${n} acquirente ha valutato la taglia`, `${n} acquirenti hanno valutato la taglia`),
    photoAlt: (i) => `Foto ${i} di un acquirente. Si apre in grande.`,
    bought: 'Acquistato',
    countries: 'Acquirenti in',
    rated: (avg) => `Gli acquirenti gli danno ${avg} su 5`,
    picked: 'Scelte perché dicono qualcosa di utile.',
    groups: {
      good: { title: 'Il buono', sub: 'Cosa è piaciuto' },
      bad: { title: 'Il brutto', sub: 'Cosa ha dato fastidio' },
      real: { title: 'Dal vivo', sub: 'Le loro foto' },
    },
    readWhole: 'Leggi la recensione completa',
    moreWorth: (n, count) => plural('it', count, `${n} altra recensione utile`, `Altre ${n} recensioni utili`),
  },
  ru: {
    heading: 'Что говорят покупатели',
    source: 'От проверенных покупателей AliExpress',
    ratings: (n) => `Оценок: ${n}`,
    written: (n) => `Отзывов с текстом: ${n}`,
    mention: 'Что отмечают покупатели',
    mentionNote: 'Сколько покупателей выбрали каждую метку на AliExpress.',
    worth: 'Стоит знать',
    concernNote: 'Претензии, которые покупатели выбрали на AliExpress.',
    topVariant: 'Вариант, о котором больше всего отзывов',
    ofReviews: (n, of) => `${n} из ${of} отзывов`,
    fit: 'Размер',
    fitSmall: 'Маломерит',
    fitOk: 'Соответствует размеру',
    fitLarge: 'Большемерит',
    fitOf: (n) => `Размер оценили покупателей: ${n}`,
    photoAlt: (i) => `Фото ${i} от покупателя. Открывается крупно.`,
    bought: 'Куплено',
    countries: 'Покупатели из',
    rated: (avg) => `Покупатели ставят ${avg} из 5`,
    picked: 'Выбраны, потому что в них есть что-то полезное.',
    groups: {
      good: { title: 'Хорошее', sub: 'Что понравилось' },
      bad: { title: 'Плохое', sub: 'Что мешало' },
      real: { title: 'В жизни', sub: 'Их собственные фото' },
    },
    readWhole: 'Читать отзыв целиком',
    moreWorth: (n) => `Ещё полезные отзывы: ${n}`,
  },
};

const LOCALE: Record<string, string> = { he: 'he-IL', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT', ru: 'ru-RU' };

const FLAGS: Record<string, string> = {
  US: '🇺🇸', IL: '🇮🇱', RU: '🇷🇺', BR: '🇧🇷', FR: '🇫🇷', DE: '🇩🇪', ES: '🇪🇸', IT: '🇮🇹',
  GB: '🇬🇧', PL: '🇵🇱', NL: '🇳🇱', UA: '🇺🇦', CA: '🇨🇦', AU: '🇦🇺', MX: '🇲🇽', KR: '🇰🇷',
  JP: '🇯🇵', TR: '🇹🇷', SA: '🇸🇦', PT: '🇵🇹', SE: '🇸🇪', CL: '🇨🇱', CO: '🇨🇴', AR: '🇦🇷',
};

/** Reviews each group shows before "show more": three groups, six reviews at most. */
const PER_GROUP = 2;
const GROUPS: ReviewGroup[] = ['good', 'bad', 'real'];

const TONE: Record<ReviewGroup, { bg: string; fg: string; tilt: string }> = {
  good: { bg: 'var(--shopli-drop-bg)', fg: 'var(--shopli-drop)', tilt: '-rotate-2' },
  bad: { bg: '#FFE9D6', fg: 'var(--shopli-orange-text)', tilt: 'rotate-1' },
  real: { bg: '#FFE58A', fg: 'var(--shopli-ink)', tilt: '-rotate-1' },
};

function GroupIcon({ group }: { group: ReviewGroup }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (group === 'real') {
    return (
      <svg {...common}>
        <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </svg>
    );
  }
  return (
    <svg {...common} style={group === 'bad' ? { transform: 'scaleY(-1)' } : undefined}>
      <path d="M7 11v9H4v-9h3zm0 0 4-8a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 16.8 20H7" />
    </svg>
  );
}

function Stars({ n, size = '' }: { n: number; size?: string }) {
  return (
    <span aria-hidden className={`tracking-tight ${size}`} style={{ color: 'var(--shopli-orange-text)' }}>
      {'★'.repeat(n)}
      <span style={{ color: 'oklch(85% 0.02 60)' }}>{'★'.repeat(5 - n)}</span>
    </span>
  );
}

export default function BuyerReviews({ reviews, rtl, lang, region, buy }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<ReviewGroup | null>(null);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const c = REVIEWS_COPY[lang] || (rtl ? REVIEWS_COPY.he : REVIEWS_COPY.en);
  const locale = LOCALE[lang] || 'en-US';
  const num = (n: number) => n.toLocaleString(locale);
  const s = summarizeReviews(reviews);

  // Only reviews that help decide, sorted into the good, the bad and the ones with photos.
  const picked = pickReviews(reviews.reviews);
  const byGroup = Object.fromEntries(GROUPS.map((g) => [g, picked.filter((p) => p.group === g)])) as Record<ReviewGroup, PickedReview[]>;
  const groups = GROUPS.filter((g) => byGroup[g].length > 0);
  const hidden = groups.reduce((n, g) => n + Math.max(0, byGroup[g].length - PER_GROUP), 0);
  // On a phone one group shows at a time; the first one with reviews leads.
  const active = tab && groups.includes(tab) ? tab : groups[0];
  const maxBar = Math.max(1, ...([5, 4, 3, 2, 1] as const).map((n) => reviews.histogram[n]));
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // The bad group quotes the drawbacks; this box keeps the complaint tags and the fit.
  const hasWorth = s.concerns.length > 0;
  const label = 'text-xs font-bold uppercase tracking-wide';

  return (
    <section className="mt-10 fade-in" aria-label={c.heading}>
      <div className="flex items-baseline justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-xl font-bold" style={{ color: 'var(--shopli-navy)' }}>
          {c.heading}
        </h2>
        <span className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
          {c.source}
        </span>
      </div>

      <div className="rounded-2xl border-2 border-[#141414] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap gap-x-7 gap-y-4">
          {/* Score + the two counts, each labelled with what it counts */}
          <div className="shrink-0 min-w-[9rem]">
            <div className="flex items-baseline gap-2.5">
              <span className="text-5xl font-bold leading-none" style={{ color: 'var(--shopli-navy)' }}>
                {oneDecimal(reviews.averageStars, lang, 1)}
              </span>
              <Stars n={Math.round(reviews.averageStars)} size="text-xl" />
            </div>
            <div className="mt-1.5 text-sm leading-snug" style={{ color: 'var(--shopli-warm-gray)' }}>
              {c.ratings(num(reviews.ratingCount), reviews.ratingCount)}
              <br />
              {c.written(num(reviews.writtenCount), reviews.writtenCount)}
            </div>
          </div>

          {/* Histogram */}
          <div className="flex-1 basis-64 min-w-0 flex flex-col justify-center gap-1.5">
            {([5, 4, 3, 2, 1] as const).map((n) => (
              <div key={n} className="flex items-center gap-2">
                <span className="text-xs w-9 shrink-0" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {n} ★
                </span>
                {/* Decorative: the star label and the count beside it carry the
                    data. An aria-label on a role-less div is prohibited ARIA and
                    broke the accessibility tree assistants and agents read. */}
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: 'oklch(94% 0.01 60)' }} aria-hidden="true">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(reviews.histogram[n] / maxBar) * 100}%`, background: 'var(--shopli-orange)' }}
                  />
                </div>
                <span className="text-xs w-12 text-end shrink-0" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {num(reviews.histogram[n])}
                </span>
              </div>
            ))}
          </div>
        </div>

        {(s.praise.length > 0 || hasWorth || s.fit) && (
          <div className="mt-4 pt-4 border-t flex flex-wrap gap-x-7 gap-y-4" style={{ borderColor: 'var(--shopli-line)' }}>
            {s.praise.length > 0 && (
              <div className="flex-1 basis-72 min-w-0">
                <div className={label} style={{ color: 'var(--shopli-navy)' }}>{c.mention}</div>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {s.praise.map((m) => (
                    <li
                      key={m.text}
                      className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#141414] bg-white ps-3.5 pe-1.5 py-1.5 text-sm font-semibold"
                      style={{ color: 'var(--shopli-navy)' }}
                    >
                      {m.text}
                      <span className="text-xs font-bold rounded-full px-2 py-0.5" style={{ background: 'var(--shopli-drop-bg)', color: 'var(--shopli-drop)' }}>
                        {num(m.count)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{c.mentionNote}</p>
              </div>
            )}

            {(hasWorth || s.fit) && (
              <div className="flex-1 basis-72 min-w-0 rounded-xl border-[1.5px] border-dashed border-[#141414] px-4 py-3.5" style={{ background: 'var(--shopli-cream)' }}>
                <div className={label} style={{ color: 'var(--shopli-navy)' }}>{c.worth}</div>
                {s.concerns.length > 0 && (
                  <>
                    <ul className="mt-2.5 flex flex-wrap gap-2">
                      {s.concerns.map((m) => (
                        <li key={m.text} className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#141414] bg-white ps-3.5 pe-1.5 py-1.5 text-sm font-semibold" style={{ color: 'var(--shopli-navy)' }}>
                          {m.text}
                          <span className="text-xs font-bold rounded-full px-2 py-0.5" style={{ background: '#FFF4E4', color: 'var(--shopli-orange-text)' }}>
                            {num(m.count)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{c.concernNote}</p>
                  </>
                )}
                {s.fit && (
                  <div className={hasWorth ? 'mt-3' : 'mt-2.5'}>
                    <div className="text-sm font-semibold" style={{ color: 'var(--shopli-navy)' }}>{c.fit}</div>
                    <div className="mt-1.5 flex h-2.5 rounded-full overflow-hidden" aria-hidden="true">
                      <div style={{ width: `${s.fit.small}%`, background: 'var(--shopli-orange)' }} />
                      <div style={{ width: `${s.fit.ok}%`, background: 'var(--shopli-drop)' }} />
                      <div style={{ width: `${s.fit.large}%`, background: 'var(--shopli-navy)' }} />
                    </div>
                    <p className="mt-1.5 text-xs flex flex-wrap gap-x-3" style={{ color: 'var(--shopli-navy)' }}>
                      <span>{c.fitSmall} {s.fit.small}%</span>
                      <span>{c.fitOk} {s.fit.ok}%</span>
                      <span>{c.fitLarge} {s.fit.large}%</span>
                    </p>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{c.fitOf(num(s.fit.count), s.fit.count)}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {(s.topVariant || reviews.countries.length > 0) && (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {s.topVariant && (
              <span style={{ color: 'var(--shopli-navy)' }}>
                <strong>{c.topVariant}:</strong> {s.topVariant.label}{' '}
                <span style={{ color: 'var(--shopli-warm-gray)' }}>({c.ofReviews(num(s.topVariant.count), num(s.topVariant.of))})</span>
              </span>
            )}
            {reviews.countries.length > 0 && (
              <span className="flex items-center gap-1.5 flex-wrap text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                <span>{c.countries}</span>
                {reviews.countries.slice(0, 8).map((cc) => (
                  <span key={cc} className="px-1.5 py-0.5 rounded-md" style={{ background: 'oklch(96% 0.01 60)' }}>
                    {FLAGS[cc] || ''} {cc}
                  </span>
                ))}
              </span>
            )}
          </div>
        )}
      </div>

      {groups.length > 0 && (
        <div className="mt-6">
          <p className="mb-3 text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>{c.picked}</p>

          {/* Phone: one group at a time, picked with these tabs. Wider screens show all three. */}
          {groups.length > 1 && (
            <div className="md:hidden -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={c.heading}>
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={active === g}
                  onClick={() => setTab(g)}
                  className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full border-2 border-[#141414] text-sm font-bold"
                  style={{ background: active === g ? TONE[g].bg : '#FFFFFF', color: 'var(--shopli-navy)', boxShadow: '2px 2px 0 #141414' }}
                >
                  <GroupIcon group={g} />
                  {c.groups[g].title}
                  <span className="font-medium">{num(byGroup[g].length)}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-x-6 gap-y-8">
            {groups.map((g) => (
              <div key={g} className={`${active === g ? 'block' : 'hidden'} md:block flex-1 basis-72 min-w-0`}>
                <div className="mb-3.5 flex items-center gap-2.5 flex-wrap">
                  <h3
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border-2 border-[#141414] text-lg font-bold ${TONE[g].tilt}`}
                    style={{ background: TONE[g].bg, color: TONE[g].fg, boxShadow: '3px 3px 0 #141414' }}
                  >
                    <GroupIcon group={g} />
                    {c.groups[g].title}
                  </h3>
                  <span className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{c.groups[g].sub}</span>
                </div>
                <ul className="flex flex-col gap-3.5">
                  {(expanded ? byGroup[g] : byGroup[g].slice(0, PER_GROUP)).map(({ review: r, key }) => {
                    const whole = !key || open.has(r.id);
                    return (
                      <li
                        key={r.id}
                        className="rounded-2xl border-2 border-[#141414] bg-white px-4 py-3.5"
                        style={{ boxShadow: '3px 3px 0 #141414' }}
                      >
                        <div className="flex items-center gap-2 flex-wrap text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                          <Stars n={r.stars} size="text-sm" />
                          {r.country && <span>{FLAGS[r.country] || ''} {r.country}</span>}
                          {r.date && <span>{r.date}</span>}
                        </div>
                        {key && (
                          <p className="mt-2 text-[15px] leading-relaxed" style={{ color: 'var(--shopli-navy)' }}>
                            <mark className="rounded px-0.5 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]" style={{ background: TONE[g].bg, color: 'inherit' }}>
                              {key}
                            </mark>
                          </p>
                        )}
                        {whole && (
                          <p className={`${key ? 'mt-1.5 text-sm' : 'mt-2 text-[15px] line-clamp-4'} leading-relaxed`} style={{ color: key ? 'var(--shopli-warm-gray)' : 'var(--shopli-navy)' }}>
                            {r.text}
                          </p>
                        )}
                        {r.photos.length > 0 && (
                          <div className="mt-2.5 flex gap-2">
                            {r.photos.slice(0, 3).map((src, i) => (
                              // Buyer photos come straight from AliExpress' CDN; next/image would
                              // need every one of their hosts allowlisted for no benefit here.
                              <PhotoButton key={src} photos={r.photos} at={i} region={region} place="buyer_review" className="block w-16 h-16 rounded-lg">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={cdnImage(src, 140)}
                                  alt={c.photoAlt(i + 1)}
                                  loading="lazy"
                                  decoding="async"
                                  width={64}
                                  height={64}
                                  className="w-16 h-16 object-cover rounded-lg border-[1.5px] border-[#141414]"
                                />
                              </PhotoButton>
                            ))}
                            {r.photos.length > 3 && (
                              <PhotoButton photos={r.photos} at={3} region={region} place="buyer_review" label={c.photoAlt(4)} className="w-16 h-16 rounded-lg border-[1.5px] border-[#141414] bg-white flex items-center justify-center text-sm font-bold text-[color:var(--shopli-navy)]">
                                +{r.photos.length - 3}
                              </PhotoButton>
                            )}
                          </div>
                        )}
                        <div className="mt-2.5 flex items-center gap-x-3 gap-y-1.5 flex-wrap">
                          {key && (
                            <button
                              type="button"
                              aria-expanded={whole}
                              onClick={() => toggle(r.id)}
                              className="text-xs font-bold hover:underline"
                              style={{ color: 'var(--shopli-orange-text)' }}
                            >
                              {c.readWhole}
                            </button>
                          )}
                          {r.variant && (
                            <span className="text-xs px-2.5 py-1 rounded-full border" style={{ background: 'var(--shopli-cream)', borderColor: 'var(--shopli-line)', color: 'var(--shopli-navy)' }}>
                              {c.bought}: {variantLabel(r.variant)}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          {!expanded && hidden > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="mt-5 min-h-[44px] px-5 rounded-full border-2 border-[#141414] bg-white text-sm font-bold"
              style={{ color: 'var(--shopli-navy)', boxShadow: '3px 3px 0 #141414' }}
            >
              {c.moreWorth(num(hidden), hidden)}
            </button>
          )}
        </div>
      )}

      {buy && (
        <div className="mt-5 rounded-2xl border-2 border-[#141414] px-5 py-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-3" style={{ background: 'var(--shopli-ink)', color: 'var(--shopli-on-ink)' }}>
          <div className="flex-1 basis-60 min-w-0">
            <div className="text-base font-bold">{c.rated(oneDecimal(reviews.averageStars, lang, 1))}</div>
            <div className="mt-1 text-sm opacity-90">
              <span className="price-mono font-bold" dir="ltr">{buy.price}</span> {buy.priceNote}
            </div>
          </div>
          <a
            href={buy.href}
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            data-cta="pdp_reviews"
            data-product-id={buy.product.id}
            data-product-title={buy.product.title}
            data-price={buy.product.price}
            data-currency={buy.product.currency}
            data-category={buy.product.category}
            data-region={buy.product.region}
            className="btn-primary min-h-[48px] px-7 text-base"
          >
            {buy.label}
          </a>
        </div>
      )}
    </section>
  );
}
