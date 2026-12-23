import type { Comparison } from '../lib/blog';
import type { PromoCode } from '../lib/aliexpress';
import CouponChip from './CouponChip';
import Icon from './icons';
import Reveal from './Reveal';
import { productImage } from '../lib/img';
import { outHref } from '../lib/out-link';
import { buyCopy } from '../lib/buy-copy';

interface Seller { id: string; price: number; shopName: string; promoCode: PromoCode | null }

const UI: Record<string, Record<string, string>> = {
  en: { side: 'Side by side', price: 'Price', rating: 'Rating', buyers: 'What buyers say', liked: 'Liked', disliked: 'Complaints', sample: '{p} of {n} recent written reviews gave 4-5 stars', ratings: 'ratings', measured: 'Prices and reviews read on {d}.', measuredPrices: 'Prices read on {d}.', verdict: 'Verdict', low: 'Lowest price for this model on AliExpress right now: {p} from {s}', same: 'This listing is the cheapest seller of this model we found right now.', ship: 'item price, before shipping', life: '{p}% of {n} ratings are 4-5 stars', picks: 'Our three picks', anyPicks: 'Our picks', specs: 'Specs side by side', more: 'More from the reviews' },
  he: { side: 'השוואה', price: 'מחיר', rating: 'דירוג', buyers: 'מה הקונים אומרים', liked: 'אהבו', disliked: 'תלונות', sample: '{p} מתוך {n} ביקורות כתובות אחרונות נתנו 4-5 כוכבים', ratings: 'דירוגים', measured: 'המחירים והביקורות נבדקו ב-{d}.', measuredPrices: 'המחירים נבדקו ב-{d}.', verdict: 'השורה התחתונה', low: 'המחיר הכי נמוך לדגם הזה באליאקספרס כרגע: {p} אצל {s}', same: 'זה המוכר הכי זול של הדגם הזה שמצאנו כרגע.', ship: 'מחיר המוצר, לפני משלוח', life: '{p}% מתוך {n} דירוגים הם 4-5 כוכבים', picks: 'שלוש הבחירות שלנו', anyPicks: 'הבחירות שלנו', specs: 'המפרט זה לצד זה', more: 'עוד מהביקורות' },
  fr: { side: 'Comparatif', price: 'Prix', rating: 'Note', buyers: 'Ce que disent les acheteurs', liked: 'Points forts', disliked: 'Reproches', sample: '{p} avis écrits récents sur {n} donnent 4 ou 5 étoiles', ratings: 'notes', measured: 'Prix et avis relevés le {d}.', measuredPrices: 'Prix relevés le {d}.', verdict: 'Verdict', low: 'Prix le plus bas pour ce modèle sur AliExpress en ce moment : {p} chez {s}', same: "C'est le vendeur le moins cher de ce modèle que nous trouvons en ce moment.", ship: 'prix de l’article, hors livraison', life: '{p} % des {n} notes sont de 4 ou 5 étoiles', picks: 'Nos trois choix', anyPicks: 'Notre sélection', specs: 'Caractéristiques côte à côte', more: 'Plus d’avis' },
  de: { side: 'Im Vergleich', price: 'Preis', rating: 'Bewertung', buyers: 'Was Käufer sagen', liked: 'Gelobt', disliked: 'Kritik', sample: '{p} von {n} aktuellen schriftlichen Bewertungen geben 4-5 Sterne', ratings: 'Bewertungen', measured: 'Preise und Bewertungen erfasst am {d}.', measuredPrices: 'Preise erfasst am {d}.', verdict: 'Fazit', low: 'Günstigster Preis für dieses Modell auf AliExpress gerade: {p} bei {s}', same: 'Das ist gerade der günstigste Anbieter dieses Modells, den wir gefunden haben.', ship: 'Artikelpreis ohne Versand', life: '{p} % von {n} Bewertungen haben 4-5 Sterne', picks: 'Unsere drei Favoriten', anyPicks: 'Unsere Auswahl', specs: 'Technische Daten im Vergleich', more: 'Mehr aus den Bewertungen' },
  es: { side: 'Comparativa', price: 'Precio', rating: 'Valoración', buyers: 'Qué dicen los compradores', liked: 'Lo bueno', disliked: 'Quejas', sample: '{p} de {n} reseñas escritas recientes dan 4-5 estrellas', ratings: 'valoraciones', measured: 'Precios y reseñas consultados el {d}.', measuredPrices: 'Precios consultados el {d}.', verdict: 'Veredicto', low: 'Precio más bajo de este modelo en AliExpress ahora mismo: {p} en {s}', same: 'Este es el vendedor más barato de este modelo que encontramos ahora mismo.', ship: 'precio del artículo, sin envío', life: 'El {p} % de {n} valoraciones son de 4-5 estrellas', picks: 'Nuestras tres opciones', anyPicks: 'Nuestra selección', specs: 'Características frente a frente', more: 'Más de las reseñas' },
  it: { side: 'A confronto', price: 'Prezzo', rating: 'Valutazione', buyers: 'Cosa dicono gli acquirenti', liked: 'Piace', disliked: 'Lamentele', sample: '{p} recensioni scritte recenti su {n} danno 4-5 stelle', ratings: 'valutazioni', measured: 'Prezzi e recensioni rilevati il {d}.', measuredPrices: 'Prezzi rilevati il {d}.', verdict: 'Verdetto', low: 'Prezzo più basso per questo modello su AliExpress in questo momento: {p} da {s}', same: 'Questo è il venditore più economico di questo modello che troviamo adesso.', ship: 'prezzo dell’articolo, spedizione esclusa', life: 'Il {p}% di {n} valutazioni è da 4-5 stelle', picks: 'Le nostre tre scelte', anyPicks: 'La nostra selezione', specs: 'Caratteristiche a confronto', more: 'Altro dalle recensioni' },
  ru: { side: 'Сравнение', price: 'Цена', rating: 'Оценка', buyers: 'Что говорят покупатели', liked: 'Хвалят', disliked: 'Жалобы', sample: '{p} из {n} последних письменных отзывов — 4-5 звёзд', ratings: 'оценок', measured: 'Цены и отзывы проверены {d}.', measuredPrices: 'Цены проверены {d}.', verdict: 'Итог', low: 'Самая низкая цена на эту модель на AliExpress сейчас: {p} у продавца {s}', same: 'Это самый дешёвый продавец этой модели, которого мы нашли сейчас.', ship: 'цена товара без доставки', life: '{p}% из {n} оценок — 4-5 звёзд', picks: 'Наши три варианта', anyPicks: 'Наш выбор', specs: 'Характеристики рядом', more: 'Ещё из отзывов' },
};

const LOCALES: Record<string, string> = { en: 'en-US', he: 'he-IL', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT', ru: 'ru-RU' };

/**
 * A guide's comparison: one table for the specs, then one card per pick
 * digesting what its buyers wrote. Plain HTML table on purpose — it is what
 * search and AI answers can lift as-is.
 */
export default function BlogComparison({ comparison, lang, t, region, currencySymbol, currency, cheapest = {}, picked = [] }: {
  comparison: Comparison;
  lang: string;
  t: (o: any) => string;
  region: string;
  currencySymbol: string;
  /** ISO code, for locale price formatting. */
  currency: string;
  /** Cheapest seller of each pick's model, by pick name, read at render. */
  cheapest?: Record<string, Seller>;
  /** The live listings the picks resolved to, to compare against. */
  picked?: { id: string; price: number; pickKey: string; promoCode?: PromoCode | null; imageUrl?: string; affiliateLink?: string; title?: string; rating?: number }[];
}) {
  const ui = UI[lang] || UI.en;
  const locale = LOCALES[lang] || 'en-US';
  const date = new Date(comparison.measuredOn).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const num = (n: number) => n.toLocaleString(locale);
  const cell = 'px-3 py-2 align-top border-b border-orange-100';
  const money = (n: number) => {
    try {
      return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(n);
    } catch {
      return `${currencySymbol}${n.toFixed(2)}`;
    }
  };

  const withReviews = comparison.picks.some((p) => p.reviews);
  const officialRating = (pick: string) => picked.find((x) => x.pickKey === pick)?.rating || 0;

  const BADGE_ICONS = ['tag', 'star', 'flash'] as const;
  const BAR = ['#dc2626', '#f97316', '#facc15', '#86efac', '#16a34a'];

  return (
    <section className="py-8 -mx-4 sm:-mx-6 px-4 sm:px-6 bg-white">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-xl font-bold mb-4" style={{ color: 'var(--shopli-navy)' }}>{comparison.picks.length === 3 ? ui.picks : ui.anyPicks}</h2>
        <div className={`grid gap-4 ${comparison.picks.length % 3 === 0 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {comparison.picks.map((p, idx) => {
            const r = p.reviews;
            const mine = picked.find((x) => x.pickKey === p.pick);
            const low = cheapest[p.pick];
            const cheaperElsewhere = low && mine && low.id !== mine.id && low.price < mine.price;
            const coupon = cheaperElsewhere ? low!.promoCode : mine?.promoCode;
            const good = r?.histogram ? Math.round((100 * (r.histogram[3] + r.histogram[4])) / Math.max(1, r.ratingCount)) : null;
            const stars = r ? r.avgStars : (mine?.rating || 0) / 20;
            return (
              <Reveal key={p.productId} delay={idx * 90} className="cmp-card flex flex-col rounded-2xl border border-orange-100 bg-white overflow-hidden">
                <div className="relative bg-orange-50/40">
                  {mine?.imageUrl && (
                    <img {...productImage(mine.imageUrl, 300, '(max-width: 768px) 90vw, 240px')} alt={mine.title || t(p.badge)} className="w-full aspect-square object-cover" />
                  )}
                  <span className="absolute top-2 start-2 inline-flex items-center gap-1 text-[0.7rem] font-bold px-2 py-1 rounded-full shadow-sm" style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}>
                    <Icon name={BADGE_ICONS[idx % 3]} size={12} />
                    {t(p.badge)}
                  </span>
                </div>
                <div className="p-4 flex flex-col gap-3 grow">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-extrabold tabular-nums" style={{ color: 'var(--shopli-navy)' }}>
                      {mine ? money(mine.price) : t(p.price)}
                    </span>
                    {stars > 0 && (
                      <span className="inline-flex items-center gap-1 text-sm font-semibold" style={{ color: 'var(--shopli-navy)' }}>
                        <Icon name="star" size={14} className="text-yellow-500" />
                        {stars.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {r?.histogram && (
                    <div>
                      <div className="cmp-bar flex h-2 rounded-full overflow-hidden" role="img" aria-label={r.histogram.map((c, i) => `${i + 1}★ ${c}`).join(', ')}>
                        {r.histogram.map((c, i) => (
                          <div key={i} style={{ width: `${(100 * c) / Math.max(1, r.ratingCount)}%`, background: BAR[i] }} />
                        ))}
                      </div>
                      <p className="text-[0.7rem] mt-1" style={{ color: 'var(--shopli-warm-gray)' }}>
                        {ui.life.replace('{p}', String(good)).replace('{n}', num(r.ratingCount))}
                      </p>
                    </div>
                  )}
                  {r && <ul className="text-sm space-y-1" style={{ color: 'var(--shopli-navy)' }}>
                    {r.praise.slice(0, 2).map((x, i) => (
                      <li key={`p${i}`} className="flex gap-1.5"><Icon name="check" size={14} className="text-green-600 shrink-0 mt-0.5" />{t(x)}</li>
                    ))}
                    {r.complaints.slice(0, 2).map((x, i) => (
                      <li key={`c${i}`} className="flex gap-1.5"><Icon name="close" size={14} className="text-red-600 shrink-0 mt-0.5" />{t(x)}</li>
                    ))}
                  </ul>}
                  <p className="text-sm leading-snug" style={{ color: 'var(--shopli-warm-gray)' }}>{t(p.verdict)}</p>
                  {r && (r.praise.length > 2 || r.complaints.length > 2 || r.quote) && (
                    <details className="text-sm group">
                      <summary className="cursor-pointer text-orange-700 font-semibold text-xs">{ui.more}</summary>
                      <ul className="mt-2 space-y-1" style={{ color: 'var(--shopli-warm-gray)' }}>
                        {r.praise.slice(2).map((x, i) => <li key={`mp${i}`} className="flex gap-1.5"><Icon name="check" size={12} className="text-green-600 shrink-0 mt-1" />{t(x)}</li>)}
                        {r.complaints.slice(2).map((x, i) => <li key={`mc${i}`} className="flex gap-1.5"><Icon name="close" size={12} className="text-red-600 shrink-0 mt-1" />{t(x)}</li>)}
                      </ul>
                      {r.quote && <blockquote className="italic border-s-2 border-orange-200 ps-3 mt-2" style={{ color: 'var(--shopli-warm-gray)' }}>{t(r.quote)}</blockquote>}
                      <p className="text-[0.7rem] mt-2" style={{ color: 'var(--shopli-warm-gray)' }}>{ui.sample.replace('{p}', num(r.positive)).replace('{n}', num(r.sampled))}</p>
                    </details>
                  )}
                  <div className="mt-auto pt-1 space-y-2">
                    {cheaperElsewhere && (
                      <a href={`/${region}/product/${low!.id}`} className="flex items-start gap-1.5 text-xs font-semibold text-green-800 bg-green-50 rounded-lg px-2 py-1.5 hover:bg-green-100 transition-colors">
                        <Icon name="discount" size={14} className="shrink-0 mt-0.5" />
                        <span>{ui.low.replace('{p}', money(low!.price)).replace('{s}', low!.shopName || 'AliExpress')} <span className="font-normal">({ui.ship})</span></span>
                      </a>
                    )}
                    {coupon && <CouponChip promo={coupon} productId={cheaperElsewhere ? low!.id : mine!.id} locale={lang} placement="blog_comparison" />}
                    {mine?.affiliateLink && (
                      <a
                        href={outHref(mine.affiliateLink)}
                        target="_blank"
                        rel="nofollow sponsored noopener noreferrer"
                        data-cta="blog_comparison"
                        className="cmp-buy flex items-center justify-center gap-1.5 w-full text-center text-sm font-bold px-3 py-2.5 rounded-xl"
                        style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
                      >
                        {buyCopy(lang).cta}
                        <Icon name="external" size={14} rtl={lang === 'he'} />
                      </a>
                    )}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <details className="mt-6 rounded-xl border border-orange-100 group">
          <summary className="cursor-pointer px-4 py-3 font-semibold flex items-center gap-2" style={{ color: 'var(--shopli-navy)' }}>
            <Icon name="list" size={16} />
            {ui.specs}
          </summary>
          <div className="relative overflow-x-auto border-t border-orange-100">
            <table className="w-full text-sm text-start">
              <thead className="bg-orange-50/60">
                <tr>
                  <th className={cell} scope="col"><span className="sr-only">{ui.side}</span></th>
                  {comparison.picks.map((p) => (
                    <th key={p.productId} className={`${cell} font-semibold`} scope="col" style={{ color: 'var(--shopli-navy)' }}>{t(p.badge)}</th>
                  ))}
                </tr>
              </thead>
              <tbody style={{ color: 'var(--shopli-warm-gray)' }}>
                <tr>
                  <th className={`${cell} font-medium`} scope="row">{ui.price}</th>
                  {comparison.picks.map((p) => <td key={p.productId} className={cell}>{t(p.price)}</td>)}
                </tr>
                {comparison.picks.some((p) => p.reviews || officialRating(p.pick)) && (
                  <tr>
                    <th className={`${cell} font-medium`} scope="row">{ui.rating}</th>
                    {comparison.picks.map((p) => (
                      <td key={p.productId} className={cell}>
                        {p.reviews ? `${p.reviews.avgStars.toFixed(1)} ★ · ${num(p.reviews.ratingCount)} ${ui.ratings}` : officialRating(p.pick) ? `${(officialRating(p.pick) / 20).toFixed(1)} ★` : '–'}
                      </td>
                    ))}
                  </tr>
                )}
                {comparison.specLabels.map((label, i) => (
                  <tr key={i}>
                    <th className={`${cell} font-medium`} scope="row">{t(label)}</th>
                    {comparison.picks.map((p) => <td key={p.productId} className={cell}>{t(p.specs[i])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <p className="text-xs mt-3 flex items-center gap-1" style={{ color: 'var(--shopli-warm-gray)' }}>
          <Icon name="clock" size={12} />
          {(withReviews ? ui.measured : ui.measuredPrices).replace('{d}', date)}
        </p>
      </div>
    </section>
  );
}
