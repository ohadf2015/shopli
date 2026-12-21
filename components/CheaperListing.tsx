import { useEffect, useState } from 'react';
import Icon from './icons';
import { outHref } from '../lib/out-link';
import { CHEAPER_COPY } from '../lib/cheaper-listing-copy';
import type { CheapestResult, Offer } from '../lib/duplicates-live';

/** Every listing of the item we priced, the viewed one among them, cheapest first. */
function Sellers({ result, lang, money }: { result: CheapestResult; lang: string; money: (n: number) => string }) {
  const t = CHEAPER_COPY[lang] || CHEAPER_COPY.en;
  const here: Offer = { id: '', title: '', shopName: t.here, price: result.price, rating: result.rating, volume: result.volume || 0, affiliateLink: '' };
  const rows = [...(result.listings || []), here].sort((a, b) => a.price - b.price);
  return (
    <table className="mt-3 w-full text-sm" style={{ color: 'var(--shopli-navy)' }}>
      <thead>
        <tr className="text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
          <th scope="col" className="pb-1 text-start font-normal">{t.listing}</th>
          <th scope="col" className="pb-1 text-end font-normal">{t.positive}</th>
          <th scope="col" className="pb-1 text-end font-normal">{t.orders}</th>
          <th scope="col" className="pb-1 text-end font-normal">{t.price}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((o) => (
          <tr key={o.id} style={{ borderTop: '1px solid var(--shopli-line)', background: o.id ? undefined : 'var(--shopli-cream)' }}>
            <th scope="row" className="w-1/2 py-1 text-start font-medium">
              {o.id ? (
                <a
                  href={outHref(o.affiliateLink, o.id)}
                  target="_blank"
                  rel="nofollow sponsored noopener noreferrer"
                  data-cta="pdp_seller"
                  className="flex min-h-[40px] items-center gap-1.5 underline underline-offset-4"
                >
                  <Icon name="store" size={16} className="shrink-0" />
                  <bdi className="line-clamp-1 break-all">{o.shopName || t.listing}</bdi>
                </a>
              ) : (
                <span className="flex min-h-[40px] items-center gap-1.5 ps-1.5">{o.shopName}</span>
              )}
            </th>
            <td className="py-1 text-end tabular-nums" dir="ltr">{o.rating > 0 ? `${Math.round(o.rating)}%` : ''}</td>
            <td className="py-1 text-end tabular-nums">{o.volume > 0 ? o.volume.toLocaleString(lang) : ''}</td>
            <td className="price-mono py-1 pe-1.5 text-end font-bold" dir="ltr">{money(o.price)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function CheaperListing({ productId, region, lang, currencySymbol }: { productId: string; region: string; lang: string; currencySymbol: string }) {
  const [result, setResult] = useState<CheapestResult | null>(null);
  useEffect(() => {
    setResult(null);
    const ctrl = new AbortController();
    fetch(`/api/products/cheapest?region=${encodeURIComponent(region)}&id=${encodeURIComponent(productId)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.ok && setResult(d))
      .catch(() => {});
    return () => ctrl.abort();
  }, [productId, region]);

  if (!result || !result.matches) return null;
  const t = CHEAPER_COPY[lang] || CHEAPER_COPY.en;
  const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const c = result.cheaper;
  const priced = result.listings?.length ? <Sellers result={result} lang={lang} money={money} /> : null;

  if (!c) {
    const line = (
      <>
        <Icon name="search" size={15} className="mt-0.5 shrink-0" />
        <span className="flex-1">{t.best(result.matches)}</span>
      </>
    );
    if (!priced) {
      return (
        <p className="mb-6 flex items-start gap-2 text-sm" style={{ color: 'var(--shopli-warm-gray)' }}>
          {line}
        </p>
      );
    }
    // Folded, so an answer that arrives late does not push the page down.
    return (
      <details className="group mb-6 text-sm" data-region={region} data-currency={currencySymbol}>
        <summary className="flex cursor-pointer list-none items-start gap-2 [&::-webkit-details-marker]:hidden" style={{ color: 'var(--shopli-warm-gray)' }}>
          {line}
          <Icon name="chevron-down" size={16} className="mt-0.5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        {priced}
      </details>
    );
  }
  return (
    <section
      className="mb-6 rounded-xl border bg-white p-4"
      style={{ borderColor: 'var(--shopli-orange)' }}
      data-product-id={c.id}
      data-product-title={c.title}
      data-price={c.price.toFixed(2)}
      data-currency={currencySymbol}
      data-region={region}
    >
      <h2 className="text-sm sm:text-base font-bold" style={{ color: 'var(--shopli-navy)' }}>
        {t.title(money(result.price - c.price))}
      </h2>
      {priced || (
        <p className="mt-1 text-sm" style={{ color: 'var(--shopli-navy)' }}>
          {t.at}: <strong dir="ltr">{money(c.price)}</strong>
          {c.rating > 0 ? ` (${t.stats(Math.round(c.rating), c.volume)})` : ''}
        </p>
      )}
      <a
        href={outHref(c.affiliateLink, c.id)}
        target="_blank"
        rel="nofollow sponsored noopener noreferrer"
        data-cta="pdp_cheaper"
        className="mt-2 inline-flex items-center gap-1.5 py-2 text-sm font-bold underline underline-offset-4"
        style={{ color: 'var(--shopli-orange-text)' }}
      >
        {t.buy}
        <Icon name="external" size={14} rtl={lang === 'he'} />
      </a>
      <p className="mt-1 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{t.check}</p>
    </section>
  );
}
