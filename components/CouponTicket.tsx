import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Icon from './icons';
import CouponBurst from './CouponBurst';
import { tileBg } from '../lib/tile';
import { productImage } from '../lib/img';
import { trackConversion } from '../lib/analytics';
import { goByIdPath } from '../lib/out-link';
import { afterCode, dayMonth, ils, type CheckedCoupon } from '../lib/coupon-view';

/** A checked code as a paper ticket. Copying it tears the stub, throws confetti and opens the way to buy. */
export default function CouponTicket({ c, placement, onCopied }: { c: CheckedCoupon; placement: string; onCopied?: (c: CheckedCoupon) => void }) {
  const [copied, setCopied] = useState(false);
  const [burst, setBurst] = useState(0);
  const buyRef = useRef<HTMLAnchorElement>(null);

  // The copy button leaves the page, so keyboard focus moves on to the next step.
  useEffect(() => { if (copied) buyRef.current?.focus({ preventScroll: true }); }, [copied]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(c.code); } catch { /* the code stays on the ticket to copy by hand */ }
    setCopied(true);
    setBurst((n) => n + 1);
    onCopied?.(c);
    trackConversion('coupon_code_copy', { product_id: c.productId, code: c.code, value: c.off, currency: c.currency, kind: c.kind, min_spend: c.minSpend, placement });
  };

  return (
    <article className="ticket" data-copied={copied || undefined} style={{ '--ticket': tileBg(c.productId) } as CSSProperties}>
      <div className="ticket-top">
        <div className="min-w-0">
          <p className="ticket-off"><span dir="ltr">{ils(c.off)}</span> הנחה</p>
          <p className="ticket-price">
            <s dir="ltr">{ils(c.price)}</s> <b dir="ltr">{ils(afterCode(c))}</b>
          </p>
        </div>
        <img {...productImage(c.imageUrl, 200, '104px')} alt="" width={104} height={104} loading="lazy" className="ticket-img" />
        <h3 className="ticket-title">{c.title}</h3>
        <p className="ticket-terms">
          {c.minSpend > c.off + 1 ? `בהזמנה מעל ${ils(c.minSpend)}, עד ${dayMonth(c.endsAt)}` : `בתוקף עד ${dayMonth(c.endsAt)}`}
        </p>
      </div>
      <div className="ticket-stub">
        {burst > 0 && <CouponBurst key={burst} />}
        {copied ? (
          <div className="ticket-won" role="status">
            <p className="ticket-won-line">
              <Icon name="check" size={18} /> הקוד הועתק, <bdi dir="ltr">{ils(c.off)}</bdi> פחות בקופה!
            </p>
            <a
              ref={buyRef}
              href={goByIdPath(c.productId, 'coupons', 'il') || undefined}
              target="_blank"
              rel="nofollow sponsored noopener noreferrer"
              data-cta={`coupon_${placement}`}
              data-product-id={c.productId}
              data-product-title={c.titleEn}
              data-price={c.price.toFixed(2)}
              data-currency="₪"
              data-category={`coupon:${c.kind}`}
              data-region="il"
              className="btn-primary w-full"
            >
              לקנייה באליאקספרס
              <Icon name="external" size={16} rtl />
            </a>
          </div>
        ) : (
          <button type="button" onClick={copy} className="ticket-code" aria-label={`העתקת הקוד ${c.code}, ${ils(c.off)} הנחה`}>
            <bdi className="price-mono">{c.code}</bdi>
            <span className="ticket-copy">העתקה</span>
          </button>
        )}
      </div>
    </article>
  );
}
