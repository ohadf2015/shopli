import { FILTER_COPY, type FilterChoices, type Filters } from '../lib/search-filters';
import Icon from './icons';

/** Narrows the products already on the page; the choices come from those products. */
export default function FilterBar({ choices, value, onChange, symbol, lang }: { choices: FilterChoices; value: Filters; onChange: (f: Filters) => void; symbol: string; lang: string }) {
  const t = FILTER_COPY[lang] || FILTER_COPY.en;
  const chip = (key: string, on: boolean, next: Filters, label: React.ReactNode) => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      onClick={() => onChange(next)}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors"
      style={
        on
          ? { background: 'var(--shopli-ink)', color: '#fff', borderColor: 'var(--shopli-ink)' }
          : { background: '#fff', color: 'var(--shopli-navy)', borderColor: 'var(--shopli-line)' }
      }
    >
      {label}
    </button>
  );
  const [before, after] = t.under.split('{p}');
  return (
    <div className="relative mb-4 flex min-h-[2rem] items-center gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={t.label}>
      {(choices.kinds.length > 0 || choices.prices.length > 0 || choices.top) && (
        <span className="shrink-0 text-xs font-semibold" style={{ color: 'var(--shopli-warm-gray)' }}>{t.label}</span>
      )}
      {choices.prices.map((p) =>
        chip(`p${p}`, value.under === p, { ...value, under: value.under === p ? null : p }, (
          <span>{before}<bdi dir="ltr">{symbol}{p}</bdi>{after}</span>
        ))
      )}
      {choices.top && chip('top', value.top, { ...value, top: !value.top }, <><Icon name="star" size={12} />{t.top}</>)}
      {choices.kinds.map((k) => chip(k, value.kind === k, { ...value, kind: value.kind === k ? null : k }, k))}
    </div>
  );
}
