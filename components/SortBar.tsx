import { SORT_LABELS, type SortKey } from '../lib/sort-products';

const KEYS: SortKey[] = ['default', 'orders', 'price', 'rating'];

/** Sort chips for a product grid. Sorting is client-side over the products already on the page. */
export default function SortBar({ value, onChange, lang }: { value: SortKey; onChange: (k: SortKey) => void; lang: string }) {
  const t = SORT_LABELS[lang] || SORT_LABELS.en;
  return (
    <div className="flex items-center gap-2 mb-3 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={t.label}>
      <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--shopli-warm-gray)' }}>{t.label}</span>
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors"
          style={
            value === k
              ? { background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)', borderColor: 'var(--shopli-orange)' }
              : { background: '#fff', color: 'var(--shopli-navy)', borderColor: 'var(--shopli-line)' }
          }
        >
          {t[k]}
        </button>
      ))}
    </div>
  );
}
