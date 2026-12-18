import { useRef, useState } from 'react';
import type { BuyerReview, ProductReviews } from '../lib/reviews';
import { summarizeReviews } from '../lib/review-summary';
import { cdnImage } from '../lib/img';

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
  lang: string;
  buy?: ReviewsBuy | null;
}

interface Copy {
  heading: string;
  source: string;
  ratings: (n: string) => string;
  written: (n: string) => string;
  mention: string;
  mentionNote: string;
  worth: string;
  concernNote: string;
  critical: string;
  topVariant: string;
  ofReviews: (n: string, of: string) => string;
  fit: string;
  fitSmall: string;
  fitOk: string;
  fitLarge: string;
  fitOf: (n: string) => string;
  photos: string;
  photoHint: string;
  photoAlt: (i: number) => string;
  bought: string;
  more: (n: string) => string;
  countries: string;
  rated: (avg: string) => string;
}

const COPY: Record<string, Copy> = {
  en: {
    heading: 'What buyers say',
    source: 'From verified AliExpress buyers',
    ratings: (n) => `${n} ratings`,
    written: (n) => `${n} written reviews`,
    mention: 'What buyers mention',
    mentionNote: 'How many buyers picked each tag on AliExpress.',
    worth: 'Worth knowing',
    concernNote: 'Complaints buyers picked on AliExpress.',
    critical: 'From the lowest-rated review here',
    topVariant: 'Most reviewed version',
    ofReviews: (n, of) => `${n} of ${of} reviews`,
    fit: 'Fit',
    fitSmall: 'Runs small',
    fitOk: 'True to size',
    fitLarge: 'Runs large',
    fitOf: (n) => `${n} buyers rated the fit`,
    photos: 'Buyer photos',
    photoHint: 'Tap a photo to read its review',
    photoAlt: (i) => `Photo ${i} from a buyer. Opens the review.`,
    bought: 'Bought',
    more: (n) => `Read ${n} more reviews`,
    countries: 'Buyers in',
    rated: (avg) => `Buyers rate it ${avg} out of 5`,
  },
  he: {
    heading: 'מה הקונים אומרים',
    source: 'מקונים מאומתים באליאקספרס',
    ratings: (n) => `${n} דירוגים`,
    written: (n) => `${n} ביקורות כתובות`,
    mention: 'מה הקונים מציינים',
    mentionNote: 'כמה קונים בחרו כל תגית באליאקספרס.',
    worth: 'כדאי לדעת',
    concernNote: 'תלונות שקונים בחרו באליאקספרס.',
    critical: 'מתוך הביקורת עם הדירוג הנמוך ביותר כאן',
    topVariant: 'הגרסה שהכי הרבה קונים כתבו עליה',
    ofReviews: (n, of) => `${n} מתוך ${of} ביקורות`,
    fit: 'מידה',
    fitSmall: 'קטן מהמידה',
    fitOk: 'מתאים למידה',
    fitLarge: 'גדול מהמידה',
    fitOf: (n) => `${n} קונים דירגו את המידה`,
    photos: 'תמונות מקונים',
    photoHint: 'הקישו על תמונה כדי לקרוא את הביקורת',
    photoAlt: (i) => `תמונה ${i} מקונה או קונה. פותחת את הביקורת.`,
    bought: 'נרכש',
    more: (n) => `עוד ${n} ביקורות`,
    countries: 'קונים מ',
    rated: (avg) => `הקונים נותנים ${avg} מתוך 5`,
  },
  fr: {
    heading: 'Ce qu’en disent les acheteurs',
    source: 'Acheteurs vérifiés sur AliExpress',
    ratings: (n) => `${n} notes`,
    written: (n) => `${n} avis écrits`,
    mention: 'Ce que les acheteurs citent',
    mentionNote: 'Nombre d’acheteurs ayant choisi chaque mot-clé sur AliExpress.',
    worth: 'Bon à savoir',
    concernNote: 'Réserves choisies par les acheteurs sur AliExpress.',
    critical: 'Extrait de l’avis le moins bien noté ici',
    topVariant: 'Version la plus commentée',
    ofReviews: (n, of) => `${n} avis sur ${of}`,
    fit: 'Taille',
    fitSmall: 'Taille petit',
    fitOk: 'Taille normalement',
    fitLarge: 'Taille grand',
    fitOf: (n) => `${n} acheteurs ont noté la taille`,
    photos: 'Photos des acheteurs',
    photoHint: 'Touchez une photo pour lire son avis',
    photoAlt: (i) => `Photo ${i} d’un acheteur. Ouvre son avis.`,
    bought: 'Acheté',
    more: (n) => `Lire ${n} avis de plus`,
    countries: 'Acheteurs en',
    rated: (avg) => `Les acheteurs lui donnent ${avg} sur 5`,
  },
  de: {
    heading: 'Was Käufer sagen',
    source: 'Von verifizierten AliExpress-Käufern',
    ratings: (n) => `${n} Bewertungen`,
    written: (n) => `${n} geschriebene Rezensionen`,
    mention: 'Was Käufer erwähnen',
    mentionNote: 'Wie viele Käufer jedes Stichwort auf AliExpress gewählt haben.',
    worth: 'Gut zu wissen',
    concernNote: 'Kritikpunkte, die Käufer auf AliExpress gewählt haben.',
    critical: 'Aus der am schlechtesten bewerteten Rezension hier',
    topVariant: 'Am häufigsten bewertete Variante',
    ofReviews: (n, of) => `${n} von ${of} Rezensionen`,
    fit: 'Passform',
    fitSmall: 'Fällt klein aus',
    fitOk: 'Passt genau',
    fitLarge: 'Fällt groß aus',
    fitOf: (n) => `${n} Käufer haben die Passform bewertet`,
    photos: 'Fotos von Käufern',
    photoHint: 'Tippe auf ein Foto, um die Rezension zu lesen',
    photoAlt: (i) => `Foto ${i} von einem Käufer. Öffnet die Rezension.`,
    bought: 'Gekauft',
    more: (n) => `${n} weitere Rezensionen lesen`,
    countries: 'Käufer aus',
    rated: (avg) => `Käufer geben ${avg} von 5`,
  },
  es: {
    heading: 'Lo que dicen los compradores',
    source: 'De compradores verificados de AliExpress',
    ratings: (n) => `${n} valoraciones`,
    written: (n) => `${n} reseñas escritas`,
    mention: 'Lo que mencionan los compradores',
    mentionNote: 'Cuántos compradores eligieron cada etiqueta en AliExpress.',
    worth: 'Conviene saber',
    concernNote: 'Quejas que eligieron los compradores en AliExpress.',
    critical: 'De la reseña con la nota más baja aquí',
    topVariant: 'Versión con más reseñas',
    ofReviews: (n, of) => `${n} de ${of} reseñas`,
    fit: 'Talla',
    fitSmall: 'Talla pequeña',
    fitOk: 'Talla correcta',
    fitLarge: 'Talla grande',
    fitOf: (n) => `${n} compradores valoraron la talla`,
    photos: 'Fotos de compradores',
    photoHint: 'Toca una foto para leer su reseña',
    photoAlt: (i) => `Foto ${i} de un comprador. Abre la reseña.`,
    bought: 'Comprado',
    more: (n) => `Leer ${n} reseñas más`,
    countries: 'Compradores en',
    rated: (avg) => `Los compradores le dan ${avg} de 5`,
  },
  it: {
    heading: 'Cosa dicono gli acquirenti',
    source: 'Da acquirenti verificati su AliExpress',
    ratings: (n) => `${n} valutazioni`,
    written: (n) => `${n} recensioni scritte`,
    mention: 'Cosa citano gli acquirenti',
    mentionNote: 'Quanti acquirenti hanno scelto ogni etichetta su AliExpress.',
    worth: 'Da sapere',
    concernNote: 'Critiche scelte dagli acquirenti su AliExpress.',
    critical: 'Dalla recensione con il voto più basso qui',
    topVariant: 'Versione più recensita',
    ofReviews: (n, of) => `${n} recensioni su ${of}`,
    fit: 'Vestibilità',
    fitSmall: 'Veste piccolo',
    fitOk: 'Taglia giusta',
    fitLarge: 'Veste grande',
    fitOf: (n) => `${n} acquirenti hanno valutato la taglia`,
    photos: 'Foto degli acquirenti',
    photoHint: 'Tocca una foto per leggere la recensione',
    photoAlt: (i) => `Foto ${i} di un acquirente. Apre la recensione.`,
    bought: 'Acquistato',
    more: (n) => `Leggi altre ${n} recensioni`,
    countries: 'Acquirenti in',
    rated: (avg) => `Gli acquirenti gli danno ${avg} su 5`,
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
    critical: 'Из отзыва с самой низкой оценкой здесь',
    topVariant: 'Вариант, о котором больше всего отзывов',
    ofReviews: (n, of) => `${n} из ${of} отзывов`,
    fit: 'Размер',
    fitSmall: 'Маломерит',
    fitOk: 'Соответствует размеру',
    fitLarge: 'Большемерит',
    fitOf: (n) => `Размер оценили покупателей: ${n}`,
    photos: 'Фото покупателей',
    photoHint: 'Нажмите на фото, чтобы прочитать отзыв',
    photoAlt: (i) => `Фото ${i} от покупателя. Открывает отзыв.`,
    bought: 'Куплено',
    more: (n) => `Ещё отзывы: ${n}`,
    countries: 'Покупатели из',
    rated: (avg) => `Покупатели ставят ${avg} из 5`,
  },
};

const LOCALE: Record<string, string> = { he: 'he-IL', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT', ru: 'ru-RU' };

const FLAGS: Record<string, string> = {
  US: '🇺🇸', IL: '🇮🇱', RU: '🇷🇺', BR: '🇧🇷', FR: '🇫🇷', DE: '🇩🇪', ES: '🇪🇸', IT: '🇮🇹',
  GB: '🇬🇧', PL: '🇵🇱', NL: '🇳🇱', UA: '🇺🇦', CA: '🇨🇦', AU: '🇦🇺', MX: '🇲🇽', KR: '🇰🇷',
  JP: '🇯🇵', TR: '🇹🇷', SA: '🇸🇦', PT: '🇵🇹', SE: '🇸🇪', CL: '🇨🇱', CO: '🇨🇴', AR: '🇦🇷',
};

const INITIAL = 3;

function Stars({ n, size = '' }: { n: number; size?: string }) {
  return (
    <span aria-hidden className={`tracking-tight ${size}`} style={{ color: 'var(--shopli-orange-text)' }}>
      {'★'.repeat(n)}
      <span style={{ color: 'oklch(85% 0.02 60)' }}>{'★'.repeat(5 - n)}</span>
    </span>
  );
}

/** A long review cut at a sentence or word boundary for the "worth knowing" quote. */
function excerpt(text: string, max = 240): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return stop > max * 0.5 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

export default function BuyerReviews({ reviews, rtl, lang, buy }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const c = COPY[lang] || (rtl ? COPY.he : COPY.en);
  const locale = LOCALE[lang] || 'en-US';
  const num = (n: number) => n.toLocaleString(locale);
  const s = summarizeReviews(reviews);

  const shown = expanded ? reviews.reviews : reviews.reviews.slice(0, INITIAL);
  const photos = reviews.reviews
    .flatMap((r, i) => r.photos.map((src) => ({ src, review: r, index: i })))
    .slice(0, 10);
  const maxBar = Math.max(1, ...([5, 4, 3, 2, 1] as const).map((n) => reviews.histogram[n]));

  const openReview = (r: BuyerReview, index: number) => {
    if (index >= INITIAL) setExpanded(true);
    setFlash(r.id);
    // After the list has rendered the review, bring it into view.
    window.setTimeout(() => {
      const el = listRef.current?.querySelector<HTMLElement>(`[data-review="${CSS.escape(r.id)}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }, 30);
    window.setTimeout(() => setFlash(null), 1800);
    window.posthog?.capture('review_photo_open', { product_id: reviews.productId });
  };

  const hasWorth = s.concerns.length > 0 || s.critical;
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
                {reviews.averageStars.toFixed(1)}
              </span>
              <Stars n={Math.round(reviews.averageStars)} size="text-xl" />
            </div>
            <div className="mt-1.5 text-sm leading-snug" style={{ color: 'var(--shopli-warm-gray)' }}>
              {c.ratings(num(reviews.ratingCount))}
              <br />
              {c.written(num(reviews.writtenCount))}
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
                {s.critical && (
                  <figure className="mt-2">
                    <blockquote className="text-sm leading-relaxed" style={{ color: 'var(--shopli-navy)' }}>
                      “{excerpt(s.critical.text)}”
                    </blockquote>
                    <figcaption className="mt-1.5 text-xs flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {c.critical}
                      <Stars n={s.critical.stars} />
                      {s.critical.country && <span>{FLAGS[s.critical.country] || ''} {s.critical.country}</span>}
                    </figcaption>
                  </figure>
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
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{c.fitOf(num(s.fit.count))}</p>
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

      {photos.length > 0 && (
        <div className="mt-5">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <span className="text-sm font-bold" style={{ color: 'var(--shopli-navy)' }}>{c.photos}</span>
            <span className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{c.photoHint}</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {photos.map((p, i) => (
              <button
                key={p.src}
                type="button"
                onClick={() => openReview(p.review, p.index)}
                className="shrink-0 rounded-xl overflow-hidden border-[1.5px] border-[#141414] transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {/* Buyer photos come straight from AliExpress' CDN; next/image would
                    need every one of their hosts allowlisted for no benefit here. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  // 96px slot: the 200px CDN variant covers 2x screens. The raw
                  // URL is the full upload (540px+, up to 40 KB per thumb).
                  src={cdnImage(p.src, 200)}
                  alt={c.photoAlt(i + 1)}
                  loading="lazy"
                  decoding="async"
                  width={96}
                  height={96}
                  className="w-24 h-24 object-cover block"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      <ul ref={listRef} className="mt-4 grid gap-3 sm:grid-cols-2">
        {shown.map((r) => (
          <li
            key={r.id}
            data-review={r.id}
            tabIndex={-1}
            className="rounded-2xl border-[1.5px] border-[#141414] bg-white p-4 outline-none transition-shadow duration-300"
            style={flash === r.id ? { boxShadow: '0 0 0 3px var(--shopli-orange)' } : undefined}
          >
            <div className="flex items-center gap-2 flex-wrap text-xs mb-1.5" style={{ color: 'var(--shopli-warm-gray)' }}>
              <Stars n={r.stars} size="text-sm" />
              {r.country && <span>{FLAGS[r.country] || ''} {r.country}</span>}
              {r.date && <span>{r.date}</span>}
            </div>
            <p className="text-[15px] leading-relaxed" style={{ color: 'var(--shopli-navy)' }}>
              {r.text}
            </p>
            {r.photos.length > 0 && (
              <div className="mt-2.5 flex gap-2">
                {r.photos.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={src}
                    src={cdnImage(src, 140)}
                    alt={c.photoAlt(i + 1)}
                    loading="lazy"
                    decoding="async"
                    width={64}
                    height={64}
                    className="w-16 h-16 object-cover rounded-lg border border-[#141414]"
                  />
                ))}
              </div>
            )}
            {r.variant && (
              <div className="mt-2.5">
                <span className="inline-block text-xs px-2.5 py-1 rounded-full border" style={{ background: 'var(--shopli-cream)', borderColor: 'var(--shopli-line)', color: 'var(--shopli-navy)' }}>
                  {c.bought}: {r.variant}
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>

      {!expanded && reviews.reviews.length > INITIAL && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-3 text-sm font-semibold hover:underline"
          style={{ color: 'var(--shopli-orange-text)' }}
        >
          {c.more(num(reviews.reviews.length - INITIAL))}
        </button>
      )}

      {buy && (
        <div className="mt-5 rounded-2xl border-2 border-[#141414] px-5 py-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-3" style={{ background: 'var(--shopli-ink)', color: 'var(--shopli-on-ink)' }}>
          <div className="flex-1 basis-60 min-w-0">
            <div className="text-base font-bold">{c.rated(reviews.averageStars.toFixed(1))}</div>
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
