import type { SearchProduct } from '../lib/aliexpress';
import { outHref } from '../lib/out-link';
import { productImage } from '../lib/img';

export default function PopcornSets({ sets, placement }: { sets: SearchProduct[]; placement: string }) {
  if (!sets.length) {
    return (
      <p className="rounded-2xl bg-white p-5 border border-[color:var(--shopli-line)]">
        לא הצלחנו לטעון מחירים כרגע. <a className="underline font-bold" href="/il/search?q=popcorn%20pen">לחיפוש עטי פופקורן</a>
      </p>
    );
  }
  return (
    <ul className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
      {sets.map((p) => (
        <li
          key={p.id}
          className="product-card flex flex-col rounded-2xl bg-white border border-[color:var(--shopli-line)] overflow-hidden shadow-[var(--shopli-shadow)]"
          data-product-id={p.id}
          data-product-title={p.title}
          data-price={p.price}
          data-currency={p.currency}
          data-region="il"
          data-category="popcorn-pens"
        >
          <img {...productImage(p.imageUrl, 320, '(min-width: 1024px) 240px, 50vw')} alt={p.title} className="aspect-square w-full object-cover" />
          <div className="flex flex-1 flex-col gap-2 p-3">
            <h3 className="text-sm font-semibold leading-snug line-clamp-2">{p.title}</h3>
            <p className="text-2xl font-extrabold">₪{p.price}</p>
            <p className="text-xs text-[color:var(--shopli-warm-gray)]">
              {p.volume > 0 ? `${p.volume.toLocaleString('he-IL')} הזמנות באליאקספרס` : 'מוצר חדש באליאקספרס'}
            </p>
            <a
              href={outHref(p.affiliateLink)}
              target="_blank"
              rel="sponsored nofollow noopener"
              data-cta={placement}
              className="mt-auto flex min-h-11 items-center justify-center rounded-xl bg-[color:var(--shopli-orange)] px-1 text-xs sm:text-base font-bold text-[color:var(--shopli-ink)] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--shopli-ink)]"
            >
              לקנייה באליאקספרס
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}
