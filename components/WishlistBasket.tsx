import { useCallback, useEffect, useState } from 'react';
import Icon from './icons';
import LandedCostBadge from './LandedCostBadge';
import { basketCopy, basketHref, basketTotal, buyableItems, nextStep, sameCurrency, type BasketItem } from '../lib/basket';
import { trackBasketStep } from '../lib/analytics';

const OPENED_KEY = 'shopli_basket_opened';

function readOpened(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(OPENED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

/** Which saved items the shopper has opened on AliExpress during this visit. */
export function useBasketOpened() {
  const [opened, setOpened] = useState<Set<string>>(new Set());
  useEffect(() => setOpened(readOpened()), []);
  const write = (next: Set<string>) => {
    setOpened(next);
    try { window.sessionStorage.setItem(OPENED_KEY, JSON.stringify([...next])); } catch { /* the steps still work for this page view */ }
  };
  const markOpened = useCallback((id: string) => {
    const next = new Set(readOpened());
    next.add(id);
    write(next);
  }, []);
  const reset = useCallback(() => write(new Set()), []);
  return { opened, markOpened, reset };
}

interface WishlistBasketProps<T extends BasketItem> {
  items: T[];
  region: string;
  lang: string;
  currency: string;
  currencySymbol: string;
  opened: Set<string>;
  onOpen: (id: string) => void;
  onReset: () => void;
}

/** One AliExpress order from the saved list: total, Israel import line, then one item per step. */
export default function WishlistBasket<T extends BasketItem>({
  items, region, lang, currency, currencySymbol, opened, onOpen, onReset,
}: WishlistBasketProps<T>) {
  const t = basketCopy(lang);
  const buyable = buyableItems(items);
  if (buyable.length === 0) return null;

  const priced = sameCurrency(buyable, currency);
  const otherCurrency = buyable.length - priced.length;
  const total = basketTotal(priced);
  const step = nextStep(buyable, opened);
  const current = step >= 0 ? buyable[step] : null;
  const href = current ? basketHref(current) : null;

  return (
    <section
      className="rounded-xl border border-[#141414] bg-white p-4 sm:p-5 mb-8"
      data-wishlist-basket=""
      aria-labelledby="basket-heading"
    >
      <h2 id="basket-heading" className="text-base sm:text-lg font-bold mb-1" style={{ color: 'var(--shopli-navy)' }}>
        {t.heading}
      </h2>
      <p className="text-sm font-semibold mb-1 tabular-nums" style={{ color: 'var(--shopli-navy)' }} data-basket-total={total.toFixed(2)}>
        {t.total(priced.length, `${currencySymbol}${total.toFixed(2)}`)}
      </p>
      {otherCurrency > 0 && (
        <p className="text-xs mb-1" style={{ color: 'var(--shopli-warm-gray)' }}>{t.mixed(otherCurrency)}</p>
      )}
      <p className="text-xs sm:text-sm mb-4" style={{ color: 'var(--shopli-warm-gray)' }}>{t.how}</p>

      {region === 'il' && priced.length > 0 && (
        <LandedCostBadge
          variant="full"
          scope="kit"
          skus={priced.map((i) => ({ price: i.price, currency: i.currency || currency, freeShipping: i.freeShipping }))}
        />
      )}

      {current && href ? (
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer sponsored nofollow"
            data-cta="wishlist_basket"
            data-product-id={current.id}
            data-product-title={current.title}
            data-price={String(current.price)}
            data-currency={current.currency || currency}
            data-region={region}
            onClick={() => {
              trackBasketStep({ region, step: step + 1, items_count: buyable.length, product_id: current.id });
              onOpen(current.id);
            }}
            className="inline-flex items-center justify-center gap-2 text-sm font-bold px-4 py-2.5 rounded-lg transition-opacity hover:opacity-90"
            style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
          >
            <Icon name="cart" size={16} />
            {t.open(step + 1, buyable.length)}
          </a>
          <span className="text-xs sm:text-sm line-clamp-1 min-w-0 flex-1" style={{ color: 'var(--shopli-navy)' }}>
            {current.title}
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: '#047857' }} data-basket-done="">
            <Icon name="check" size={16} />
            {t.done(buyable.length)}
          </span>
        </div>
      )}
      {opened.size > 0 && (
        <button
          type="button"
          onClick={onReset}
          className="mt-3 text-xs font-semibold underline-offset-2 hover:underline"
          style={{ color: 'var(--shopli-warm-gray)' }}
        >
          {t.restart}
        </button>
      )}
    </section>
  );
}
