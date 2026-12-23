import { useEffect, useState } from 'react';
import { promoCaveat, promoTerms, type PromoCode } from '../lib/promo-code';
import { trackConversion } from '../lib/analytics';

const COPY: Record<string, { code: string; copied: string; until: string }> = {
  en: { code: 'Code', copied: 'Copied', until: 'until' },
  he: { code: 'קוד', copied: 'הועתק', until: 'עד' },
  fr: { code: 'Code', copied: 'Copié', until: "jusqu'au" },
  de: { code: 'Code', copied: 'Kopiert', until: 'bis' },
  es: { code: 'Código', copied: 'Copiado', until: 'hasta el' },
  it: { code: 'Codice', copied: 'Copiato', until: 'fino al' },
  ru: { code: 'Код', copied: 'Скопировано', until: 'до' },
};

/** A seller promo code for this listing; tap to copy. */
export default function CouponChip({ promo, productId, locale = 'en', placement, large }: { promo: PromoCode; productId: string; locale?: string; placement: string; large?: boolean }) {
  const [copied, setCopied] = useState(false);
  const c = COPY[locale] || COPY.en;
  const day = `${Number(promo.endsAt.slice(8, 10))}.${Number(promo.endsAt.slice(5, 7))}`;
  // A cached page can outlive its code.
  const [ended, setEnded] = useState(false);
  useEffect(() => setEnded(Date.parse(`${promo.endsAt.replace(' ', 'T')}Z`) < Date.now()), [promo.endsAt]);
  if (ended) return null;
  const terms = promoTerms(promo, locale);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        navigator.clipboard?.writeText(promo.code).then(() => setCopied(true)).catch(() => {});
        trackConversion('coupon_code_copy', { product_id: productId, code: promo.code, min_spend: promo.minSpend, placement });
      }}
      className={`relative z-10 w-full text-start leading-tight rounded-md border border-dashed border-green-600 bg-green-50 text-green-800 ${large ? 'mt-2 text-sm px-3 py-2.5 cursor-pointer' : 'mt-1.5 text-[0.65rem] px-2 py-1'}`}
    >
      <span className="font-bold">{c.code} {promo.code}</span>
      <span> · {copied ? c.copied : `${terms ? `${terms}, ` : ''}${c.until} ${day}`}</span>
      <span className="block font-normal opacity-90">{promoCaveat(locale)}</span>
    </button>
  );
}
