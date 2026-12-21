import type { DropProof, Verdict } from '../lib/verdict';
import { verdictLabel, verdictReason } from '../lib/verdict-copy';
import type { ChartReading } from '../lib/price-chart';
import Icon, { type IconName } from './icons';
import PriceChart from './PriceChart';

/**
 * The answer to "is this a good buy?", at the top of every product page,
 * laid out as a till receipt: our own readings, a stamp with the verdict.
 */

interface CardCopy {
  label: string;
  check: string;
  days: (n: number) => string;
  vsUsual: string;
  same: string;
  buyers: string;
  ratings: (stars: string, n: string) => string;
  selling: string;
  perDay: (n: string) => string;
  drop: string;
  was: (price: string, seen: number, day: string, now: string) => string;
  own: string;
}

const COPY: Record<string, CardCopy> = {
  en: { label: 'Is it a good buy', check: 'Shopli price check', days: (n) => `${n} days`, vsUsual: 'Against its usual price', same: 'Same', buyers: 'Buyer rating', ratings: (s, n) => `${s} from ${n} buyers`, selling: 'Selling now', perDay: (n) => `about ${n} a day`, drop: 'Verified drop:', was: (p, n, d, now) => `Was ${p} (${n} daily readings, last on ${d}). Now ${now}.`, own: 'Prices we recorded ourselves, not the seller’s list price.' },
  he: { label: 'האם כדאי לקנות', check: 'בדיקת מחיר של שופלי', days: (n) => `${n} ימים`, vsUsual: 'מול המחיר הרגיל', same: 'כרגיל', buyers: 'דירוג הקונים', ratings: (s, n) => `${s} מתוך ${n} קונים`, selling: 'נמכר עכשיו', perDay: (n) => `בערך ${n} ביום`, drop: 'ירידה מאומתת:', was: (p, n, d, now) => `היה ${p} (${n} ימים, עד ${d}). עכשיו ${now}.`, own: 'מחירים שתיעדנו בעצמנו, לא מחיר מחירון של המוכר.' },
  fr: { label: 'Est-ce un bon achat', check: 'Vérification du prix par Shopli', days: (n) => `${n} jours`, vsUsual: 'Par rapport au prix habituel', same: 'Identique', buyers: 'Note des acheteurs', ratings: (s, n) => `${s} sur ${n} acheteurs`, selling: 'Ventes actuelles', perDay: (n) => `environ ${n} par jour`, drop: 'Baisse vérifiée :', was: (p, n, d, now) => `Était à ${p} (${n} relevés, le dernier le ${d}). Maintenant ${now}.`, own: 'Prix relevés par nous, pas le prix barré du vendeur.' },
  de: { label: 'Lohnt sich der Kauf', check: 'Preisprüfung von Shopli', days: (n) => `${n} Tage`, vsUsual: 'Gegenüber dem üblichen Preis', same: 'Gleich', buyers: 'Käuferbewertung', ratings: (s, n) => `${s} von ${n} Käufern`, selling: 'Verkäufe aktuell', perDay: (n) => `etwa ${n} am Tag`, drop: 'Bestätigte Senkung:', was: (p, n, d, now) => `Vorher ${p} (${n} Messungen, zuletzt am ${d}). Jetzt ${now}.`, own: 'Von uns erfasste Preise, nicht der Listenpreis des Verkäufers.' },
  es: { label: '¿Es buena compra?', check: 'Revisión de precio de Shopli', days: (n) => `${n} días`, vsUsual: 'Frente a su precio habitual', same: 'Igual', buyers: 'Valoración', ratings: (s, n) => `${s} de ${n} compradores`, selling: 'Ventas actuales', perDay: (n) => `unos ${n} al día`, drop: 'Bajada comprobada:', was: (p, n, d, now) => `Costaba ${p} (${n} registros, el último el ${d}). Ahora ${now}.`, own: 'Precios registrados por nosotros, no el precio de lista del vendedor.' },
  it: { label: 'Conviene comprarlo', check: 'Controllo prezzo di Shopli', days: (n) => `${n} giorni`, vsUsual: 'Rispetto al prezzo abituale', same: 'Uguale', buyers: 'Voto degli acquirenti', ratings: (s, n) => `${s} da ${n} acquirenti`, selling: 'Vendite attuali', perDay: (n) => `circa ${n} al giorno`, drop: 'Calo verificato:', was: (p, n, d, now) => `Era ${p} (${n} rilevazioni, l’ultima il ${d}). Ora ${now}.`, own: 'Prezzi registrati da noi, non il prezzo di listino del venditore.' },
  ru: { label: 'Стоит ли покупать', check: 'Проверка цены Shopli', days: (n) => `дней: ${n}`, vsUsual: 'К обычной цене', same: 'Как обычно', buyers: 'Оценка покупателей', ratings: (s, n) => `${s}, оценок: ${n}`, selling: 'Продажи сейчас', perDay: (n) => `около ${n} в день`, drop: 'Подтверждённое снижение:', was: (p, n, d, now) => `Было ${p} (замеров: ${n}, последний ${d}). Сейчас ${now}.`, own: 'Цены, которые записали мы сами, а не цена из прайса продавца.' },
};

export default function VerdictCard({
  verdict,
  readings,
  today,
  rating,
  ratingCount,
  currencySymbol,
  lang,
  rtl,
  drop,
  priceNow,
  priceIsCurrent,
}: {
  verdict: Verdict;
  /** The prices to draw, oldest first. */
  readings: ChartReading[];
  today: string;
  /** 0–100 positive feedback. */
  rating: number;
  ratingCount: number | null;
  currencySymbol: string;
  lang: string;
  rtl: boolean;
  /** Set only when our own daily readings back a drop. */
  drop?: DropProof | null;
  priceNow: number;
  /** False when the price shown was read too long ago to judge. */
  priceIsCurrent: boolean;
}) {
  const t = COPY[lang] || COPY.en;
  const locale = lang === 'he' ? 'he-IL' : lang === 'en' ? 'en-GB' : lang;
  const fmt = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const nf = (n: number) => n.toLocaleString(locale);
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const stars = rating > 0 ? (rating / 20).toFixed(1) : null;
  const vs = priceIsCurrent ? verdict.vsMedianPct : null;
  const judged = priceIsCurrent || verdict.kind === 'mixed';

  const cells: Array<{ icon: IconName; label: string; value: string }> = [];
  if (vs != null) cells.push({ icon: vs > 0 ? 'trending-up' : 'trending-down', label: t.vsUsual, value: vs === 0 ? t.same : `\u2066${vs > 0 ? '+' : '−'}${Math.abs(vs)}%\u2069` });
  if (stars) cells.push({ icon: 'users', label: t.buyers, value: ratingCount ? t.ratings(stars, nf(ratingCount)) : stars });
  if (verdict.perDay) cells.push({ icon: 'package', label: t.selling, value: t.perDay(nf(verdict.perDay)) });

  return (
    <section
      aria-label={t.label}
      className="relative mb-5 flex flex-col gap-3 rounded-lg bg-white p-4 sm:p-5"
      style={{ borderTop: '2px dashed var(--shopli-line-strong)', boxShadow: 'var(--shopli-shadow)', color: 'var(--shopli-ink)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <p className="m-0 text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>
          {t.check}
          {verdict.spanDays ? `, ${t.days(verdict.spanDays)}` : ''}
        </p>
        {/* Only a good price gets the green stamp. */}
        {judged && (
          <span className={`price-stamp price-stamp--${verdict.kind === 'good' ? 'drop' : 'plain'} shrink-0`} style={{ fontSize: '0.9rem', padding: '0.3rem 0.6rem' }}>
            {verdictLabel(verdict.kind, lang)}
          </span>
        )}
      </div>
      {judged && <p className="m-0 text-sm leading-snug sm:text-base">{verdictReason(verdict, lang, fmt)}</p>}

      {drop && (
        <div data-drop-proof className="rounded-xl px-3 py-2.5 text-sm leading-snug" style={{ background: 'var(--shopli-drop-bg)' }}>
          <div className="font-extrabold">
            {t.drop} <span dir="ltr">−{drop.pct}%</span>
          </div>
          <div className="mt-0.5">{t.was(fmt(drop.wasPrice), drop.seen, day(drop.wasDay), fmt(priceNow))}</div>
          <div className="mt-0.5 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{t.own}</div>
        </div>
      )}

      <PriceChart readings={readings} usual={verdict.median} today={today} money={fmt} lang={lang} rtl={rtl} />

      {cells.length > 0 && (
        <dl className="m-0 flex flex-col">
          {cells.map((c, i) => (
            <div key={c.label} className="flex items-center justify-between gap-3 py-1.5 text-sm" style={i > 0 ? { borderTop: '1px dashed var(--shopli-line-strong)' } : undefined}>
              <dt className="flex items-center gap-2" style={{ color: 'var(--shopli-warm-gray)' }}>
                <Icon name={c.icon} size={16} />
                {c.label}
              </dt>
              <dd className="m-0 text-end font-bold tabular-nums">{c.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
