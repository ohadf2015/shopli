import { useState } from 'react';
import { posthogDistinctId, trackConversion } from '../lib/analytics';
import { mailCopy, signupMessage } from '../lib/mail-copy';
import { alertBelow, DROP_PCT } from '../lib/price-drop-rule';

const EMAIL_KEY = 'shopli_alert_email';

function savedEmail(): string {
  try { return localStorage.getItem(EMAIL_KEY) || ''; } catch { return ''; }
}

/**
 * "Tell me when this drops" for one product, fed into the daily price-drop email.
 * Given the product's price, it is a box with the email field already open and the
 * price the alert fires below; without one, a one-line link.
 */
export default function PriceDropAlert({ productId, region, rtl, placement, price, currencySymbol }: {
  productId: string;
  region: string;
  rtl: boolean;
  placement: string;
  price?: number;
  currencySymbol?: string;
}) {
  const [state, setState] = useState<'idle' | 'asking' | 'saving' | 'done' | 'error'>('idle');
  const [email, setEmail] = useState('');

  const copy = mailCopy(region);
  const consent = copy.consentAlerts;
  const [doneText, setDoneText] = useState('');

  // A remembered address saves in one tap without showing the sentence, so it sends none.
  const save = async (address: string, consentText: string | null) => {
    setState('saving');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: address,
          region,
          wishlist: true,
          items: [productId],
          source: 'shopli_price_alert',
          consent_text: consentText,
          distinct_id: posthogDistinctId(),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      try { localStorage.setItem(EMAIL_KEY, address); } catch { /* alert is saved server-side either way */ }
      setDoneText(signupMessage(copy, (await res.json()).confirmation, 'alerts'));
      setState('done');
      trackConversion('price_alert_signup_completed', { form: 'price_alert', placement, product_id: productId, region });
    } catch {
      setState('error');
    }
  };

  const linkStyle = { color: 'var(--shopli-orange-text)' };

  if (state === 'done') {
    return (
      <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--shopli-navy)' }}>
        {doneText}
      </p>
    );
  }

  if (price && price > 0 && currencySymbol !== undefined) {
    const [before, after = ''] = copy.alert.body(DROP_PCT).split('{price}');
    const onSubmit = (e: { preventDefault: () => void }) => {
      e.preventDefault();
      const address = (email || savedEmail()).trim();
      if (address.includes('@')) save(address, consent);
    };
    return (
      <form
        onSubmit={onSubmit}
        className="mt-4 rounded-xl p-3.5 flex flex-col gap-2.5"
        style={{ border: '1.5px solid var(--shopli-line)', background: 'var(--shopli-warm-card)' }}
        data-cta="price_alert_box"
      >
        <p className="m-0 text-[15px] font-bold" style={{ color: 'var(--shopli-navy)' }}>{copy.alert.heading}</p>
        <p className="m-0 text-sm leading-snug" style={{ color: 'var(--shopli-navy)' }}>
          {before}
          <bdi dir="ltr" className="font-semibold">{currencySymbol}{alertBelow(price).toFixed(2)}</bdi>
          {after}
        </p>
        <div className="flex gap-2">
          <input
            type="email"
            required
            value={email}
            onFocus={() => { if (!email) setEmail(savedEmail()); }}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={copy.form.placeholder}
            aria-label={copy.alert.label}
            dir="ltr"
            className="min-w-0 flex-1 px-3 rounded-lg text-[15px] border focus:outline-none focus:ring-1 focus:ring-orange-400"
            style={{ minHeight: 44, borderColor: 'var(--shopli-line)', background: '#FFFFFF' }}
          />
          <button
            type="submit"
            disabled={state === 'saving'}
            className="px-3.5 rounded-lg text-sm font-bold cursor-pointer"
            style={{ minHeight: 44, background: 'var(--shopli-ink)', color: 'var(--shopli-on-ink)' }}
          >
            {copy.alert.button}
          </button>
        </div>
        <p className="m-0 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
          {state === 'error' ? copy.form.error : consent}
        </p>
      </form>
    );
  }

  if (state === 'idle' || (state === 'error' && !email)) {
    return (
      <button
        type="button"
        className="mt-1.5 text-xs font-semibold underline underline-offset-2 cursor-pointer bg-transparent border-0 p-0"
        style={linkStyle}
        onClick={() => {
          const known = savedEmail();
          if (known) { setEmail(known); save(known, null); } else setState('asking');
        }}
      >
        {copy.alert.link}
      </button>
    );
  }

  return (
    <>
    <form
      className="mt-1.5 flex gap-1"
      onSubmit={(e) => { e.preventDefault(); if (email.includes('@')) save(email.trim(), consent); }}
    >
      <input
        type="email"
        required
        autoFocus
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={copy.form.placeholder}
        aria-label={copy.alert.label}
        className="min-w-0 flex-1 px-2 py-1 rounded-md text-xs border border-orange-200 focus:outline-none focus:ring-1 focus:ring-orange-400"
      />
      <button
        type="submit"
        disabled={state === 'saving'}
        className="px-2 py-1 rounded-md text-xs font-bold cursor-pointer"
        style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
      >
        {copy.alert.button}
      </button>
    </form>
    <p className="mt-1 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{consent}</p>
    </>
  );
}
