import { useState } from 'react';
import type { PromoCode } from '../lib/aliexpress';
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

/** A seller promo code the affiliate API returned for this listing; tap to copy. */
export default function CouponChip({ promo, productId, locale = 'en', placement }: { promo: PromoCode; productId: string; locale?: string; placement: string }) {
  const [copied, setCopied] = useState(false);
  const c = COPY[locale] || COPY.en;
  const day = promo.endsAt.slice(0, 10);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        navigator.clipboard?.writeText(promo.code).then(() => setCopied(true)).catch(() => {});
        trackConversion('coupon_code_copy', { product_id: productId, code: promo.code, min_spend: promo.minSpend, placement });
      }}
      title={promo.value}
      className="relative z-10 w-full mt-1.5 text-start text-[0.65rem] leading-tight px-2 py-1 rounded-md border border-dashed border-green-600 bg-green-50 text-green-800"
    >
      <span className="font-bold">{c.code} {promo.code}</span>
      <span> · {copied ? c.copied : `${promo.value} (${c.until} ${day})`}</span>
    </button>
  );
}
