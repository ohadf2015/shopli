import type { Comparison } from '../lib/blog';
import type { PromoCode } from '../lib/aliexpress';
import CouponChip from './CouponChip';

interface Seller { id: string; price: number; shopName: string; promoCode: PromoCode | null }

const UI: Record<string, Record<string, string>> = {
  en: { side: 'Side by side', price: 'Price', rating: 'Rating', buyers: 'What buyers say', liked: 'Liked', disliked: 'Complaints', sample: '{p} of {n} recent written reviews gave 4-5 stars', ratings: 'ratings', measured: 'Prices and reviews read on {d}.', verdict: 'Verdict', low: 'Lowest price for this model on AliExpress right now: {p} from {s}', same: 'This listing is the cheapest seller of this model we found right now.', ship: 'item price, before shipping', life: '{p}% of {n} ratings are 4-5 stars' },
  he: { side: 'השוואה', price: 'מחיר', rating: 'דירוג', buyers: 'מה הקונים אומרים', liked: 'אהבו', disliked: 'תלונות', sample: '{p} מתוך {n} ביקורות כתובות אחרונות נתנו 4-5 כוכבים', ratings: 'דירוגים', measured: 'המחירים והביקורות נבדקו ב-{d}.', verdict: 'השורה התחתונה', low: 'המחיר הכי נמוך לדגם הזה באליאקספרס כרגע: {p} אצל {s}', same: 'זה המוכר הכי זול של הדגם הזה שמצאנו כרגע.', ship: 'מחיר המוצר, לפני משלוח', life: '{p}% מתוך {n} דירוגים הם 4-5 כוכבים' },
  fr: { side: 'Comparatif', price: 'Prix', rating: 'Note', buyers: 'Ce que disent les acheteurs', liked: 'Points forts', disliked: 'Reproches', sample: '{p} avis écrits récents sur {n} donnent 4 ou 5 étoiles', ratings: 'notes', measured: 'Prix et avis relevés le {d}.', verdict: 'Verdict', low: 'Prix le plus bas pour ce modèle sur AliExpress en ce moment : {p} chez {s}', same: "C'est le vendeur le moins cher de ce modèle que nous trouvons en ce moment.", ship: 'prix de l’article, hors livraison', life: '{p} % des {n} notes sont de 4 ou 5 étoiles' },
  de: { side: 'Im Vergleich', price: 'Preis', rating: 'Bewertung', buyers: 'Was Käufer sagen', liked: 'Gelobt', disliked: 'Kritik', sample: '{p} von {n} aktuellen schriftlichen Bewertungen geben 4-5 Sterne', ratings: 'Bewertungen', measured: 'Preise und Bewertungen erfasst am {d}.', verdict: 'Fazit', low: 'Günstigster Preis für dieses Modell auf AliExpress gerade: {p} bei {s}', same: 'Das ist gerade der günstigste Anbieter dieses Modells, den wir gefunden haben.', ship: 'Artikelpreis ohne Versand', life: '{p} % von {n} Bewertungen haben 4-5 Sterne' },
  es: { side: 'Comparativa', price: 'Precio', rating: 'Valoración', buyers: 'Qué dicen los compradores', liked: 'Lo bueno', disliked: 'Quejas', sample: '{p} de {n} reseñas escritas recientes dan 4-5 estrellas', ratings: 'valoraciones', measured: 'Precios y reseñas consultados el {d}.', verdict: 'Veredicto', low: 'Precio más bajo de este modelo en AliExpress ahora mismo: {p} en {s}', same: 'Este es el vendedor más barato de este modelo que encontramos ahora mismo.', ship: 'precio del artículo, sin envío', life: 'El {p} % de {n} valoraciones son de 4-5 estrellas' },
  it: { side: 'A confronto', price: 'Prezzo', rating: 'Valutazione', buyers: 'Cosa dicono gli acquirenti', liked: 'Piace', disliked: 'Lamentele', sample: '{p} recensioni scritte recenti su {n} danno 4-5 stelle', ratings: 'valutazioni', measured: 'Prezzi e recensioni rilevati il {d}.', verdict: 'Verdetto', low: 'Prezzo più basso per questo modello su AliExpress in questo momento: {p} da {s}', same: 'Questo è il venditore più economico di questo modello che troviamo adesso.', ship: 'prezzo dell’articolo, spedizione esclusa', life: 'Il {p}% di {n} valutazioni è da 4-5 stelle' },
  ru: { side: 'Сравнение', price: 'Цена', rating: 'Оценка', buyers: 'Что говорят покупатели', liked: 'Хвалят', disliked: 'Жалобы', sample: '{p} из {n} последних письменных отзывов — 4-5 звёзд', ratings: 'оценок', measured: 'Цены и отзывы проверены {d}.', verdict: 'Итог', low: 'Самая низкая цена на эту модель на AliExpress сейчас: {p} у продавца {s}', same: 'Это самый дешёвый продавец этой модели, которого мы нашли сейчас.', ship: 'цена товара без доставки', life: '{p}% из {n} оценок — 4-5 звёзд' },
};

const LOCALES: Record<string, string> = { en: 'en-US', he: 'he-IL', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT', ru: 'ru-RU' };

/**
 * A guide's comparison: one table for the specs, then one card per pick
 * digesting what its buyers wrote. Plain HTML table on purpose — it is what
 * search and AI answers can lift as-is.
 */
export default function BlogComparison({ comparison, lang, t, region, currencySymbol, cheapest = {}, picked = [] }: {
  comparison: Comparison;
  lang: string;
  t: (o: any) => string;
  region: string;
  currencySymbol: string;
  /** Cheapest seller of each pick's model, by pick name, read at render. */
  cheapest?: Record<string, Seller>;
  /** The live listings the picks resolved to, to compare against. */
  picked?: { id: string; price: number; pickKey: string; promoCode?: PromoCode | null }[];
}) {
  const ui = UI[lang] || UI.en;
  const locale = LOCALES[lang] || 'en-US';
  const date = new Date(comparison.measuredOn).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const num = (n: number) => n.toLocaleString(locale);
  const cell = 'px-3 py-2 align-top border-b border-orange-100';

  return (
    <section className="py-8 -mx-4 sm:-mx-6 px-4 sm:px-6 bg-white">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-xl font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>{ui.side}</h2>
        <div className="relative overflow-x-auto rounded-xl border border-orange-100">
          <table className="w-full text-sm text-start">
            <thead className="bg-orange-50/60">
              <tr>
                <th className={cell} scope="col"><span className="sr-only">{ui.side}</span></th>
                {comparison.picks.map((p) => (
                  <th key={p.productId} className={`${cell} font-semibold`} scope="col" style={{ color: 'var(--shopli-navy)' }}>
                    {t(p.badge)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody style={{ color: 'var(--shopli-warm-gray)' }}>
              <tr>
                <th className={`${cell} font-medium`} scope="row">{ui.price}</th>
                {comparison.picks.map((p) => <td key={p.productId} className={cell}>{t(p.price)}</td>)}
              </tr>
              <tr>
                <th className={`${cell} font-medium`} scope="row">{ui.rating}</th>
                {comparison.picks.map((p) => (
                  <td key={p.productId} className={cell}>
                    {p.reviews.avgStars.toFixed(1)} ★ · {num(p.reviews.ratingCount)} {ui.ratings}
                  </td>
                ))}
              </tr>
              {comparison.specLabels.map((label, i) => (
                <tr key={i}>
                  <th className={`${cell} font-medium`} scope="row">{t(label)}</th>
                  {comparison.picks.map((p) => <td key={p.productId} className={cell}>{t(p.specs[i])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="text-xl font-bold mt-8 mb-3" style={{ color: 'var(--shopli-navy)' }}>{ui.buyers}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {comparison.picks.map((p) => {
            const r = p.reviews;
            const low = cheapest[p.pick];
            const mine = picked.find((x) => x.pickKey === p.pick);
            const sameOrDearer = low && mine && (low.id === mine.id || low.price >= mine.price);
            const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
            return (
              <div key={p.productId} className="rounded-xl border border-orange-100 p-4">
                <h3 className="font-semibold mb-1" style={{ color: 'var(--shopli-navy)' }}>{t(p.badge)}</h3>
                {r.histogram ? (
                  <>
                    <p className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {ui.life.replace('{p}', String(Math.round((100 * (r.histogram[3] + r.histogram[4])) / Math.max(1, r.ratingCount)))).replace('{n}', num(r.ratingCount))}
                    </p>
                    <div className="flex h-1.5 rounded-full overflow-hidden my-2" role="img" aria-label={r.histogram.map((c, i) => `${i + 1}★ ${c}`).join(', ')}>
                      {r.histogram.map((c, i) => (
                        <div key={i} style={{ width: `${(100 * c) / Math.max(1, r.ratingCount)}%`, background: ['#dc2626', '#f97316', '#facc15', '#86efac', '#16a34a'][i] }} />
                      ))}
                    </div>
                    <p className="text-[0.7rem] mb-3" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {ui.sample.replace('{p}', num(r.positive)).replace('{n}', num(r.sampled))}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs mb-3" style={{ color: 'var(--shopli-warm-gray)' }}>
                      {ui.sample.replace('{p}', num(r.positive)).replace('{n}', num(r.sampled))}
                    </p>
                    <div className="h-1.5 rounded-full bg-red-100 mb-3" aria-hidden="true">
                      <div className="h-1.5 rounded-full bg-green-500" style={{ width: `${r.sampled ? Math.round((100 * r.positive) / r.sampled) : 0}%` }} />
                    </div>
                  </>
                )}
                <p className="text-xs font-semibold text-green-700">{ui.liked}</p>
                <ul className="text-sm list-disc ps-5 mb-2" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {r.praise.map((x, i) => <li key={i}>{t(x)}</li>)}
                </ul>
                <p className="text-xs font-semibold text-red-700">{ui.disliked}</p>
                <ul className="text-sm list-disc ps-5 mb-2" style={{ color: 'var(--shopli-warm-gray)' }}>
                  {r.complaints.map((x, i) => <li key={i}>{t(x)}</li>)}
                </ul>
                {r.quote && <blockquote className="text-sm italic border-s-2 border-orange-200 ps-3 my-2" style={{ color: 'var(--shopli-warm-gray)' }}>{t(r.quote)}</blockquote>}
                <p className="text-sm mt-2" style={{ color: 'var(--shopli-navy)' }}><strong>{ui.verdict}:</strong> {t(p.verdict)}</p>
                {low && (
                  <div className="mt-3 pt-3 border-t border-orange-100 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                    {sameOrDearer ? (
                      <p>{ui.same}</p>
                    ) : (
                      <p>
                        <a href={`/${region}/product/${low.id}`} className="font-semibold text-orange-700 hover:underline">
                          {ui.low.replace('{p}', money(low.price)).replace('{s}', low.shopName || 'AliExpress')}
                        </a>{' '}
                        ({ui.ship})
                      </p>
                    )}
                    {(sameOrDearer ? mine?.promoCode : low.promoCode) && (
                      <CouponChip promo={(sameOrDearer ? mine!.promoCode : low.promoCode)!} productId={sameOrDearer ? mine!.id : low.id} locale={lang} placement="blog_comparison" />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-xs mt-3" style={{ color: 'var(--shopli-warm-gray)' }}>{ui.measured.replace('{d}', date)}</p>
      </div>
    </section>
  );
}
