import { useState } from 'react';
import { posthogDistinctId, trackConversion } from '../lib/analytics';
import { mailCopy, signupMessage } from '../lib/mail-copy';
import { DROP_PCT, parsePrice, priceOff, targetFits } from '../lib/price-drop-rule';

/** The shortcuts next to the price field, in percent under today's price. */
const SHORTCUTS = [5, DROP_PCT];

const EMAIL_KEY = 'shopli_alert_email';

function savedEmail(): string {
  try { return localStorage.getItem(EMAIL_KEY) || ''; } catch { return ''; }
}

/**
 * "Tell me when this drops" for one product, fed into the daily price-drop email.
 * Given the product's price, it is a box where the shopper picks the price to be
 * told about and leaves an email; without one, a one-line link.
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
  const [target, setTarget] = useState(price ? priceOff(price, DROP_PCT).toFixed(2) : '');
  // Today's price when the one asked for is not under it; it may have moved since the page was made.
  const [tooHigh, setTooHigh] = useState<number | null>(null);
  const [email, setEmail] = useState('');

  const copy = mailCopy(region);
  const consent = copy.consentAlerts;
  const [answer, setAnswer] = useState('');

  // A remembered address saves in one tap without showing the sentence, so it sends none.
  const save = async (address: string, consentText: string | null, wanted: number | null = null) => {
    setState('saving');
    setTooHigh(null);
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
          ...(wanted ? { target_price: wanted } : {}),
        }),
      });
      if (res.status === 409) {
        setTooHigh((await res.json()).price);
        setState('idle');
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const { confirmation } = await res.json();
      setAnswer(signupMessage(copy, confirmation, 'alerts'));
      if (confirmation === 'not_sent') return setState('error');
      try { localStorage.setItem(EMAIL_KEY, address); } catch { /* alert is saved server-side either way */ }
      setState('done');
      trackConversion('price_alert_signup_completed', { form: 'price_alert', placement, product_id: productId, region, ...(wanted && price ? { target_price: wanted, target_pct: Math.round((1 - wanted / price) * 100) } : {}) });
    } catch {
      setAnswer(copy.form.error);
      setState('error');
    }
  };

  const linkStyle = { color: 'var(--shopli-orange-text)' };

  if (state === 'done') {
    return (
      <p className="mt-1.5 text-xs font-semibold rr-mask" data-gr-no-capture="" style={{ color: 'var(--shopli-navy)' }}>
        {answer}
      </p>
    );
  }

  const problem = state === 'error' && <p role="alert" className="m-0 mt-1 text-xs font-semibold" style={{ color: '#B42318' }}>{answer}</p>;

  if (price && price > 0 && currencySymbol !== undefined) {
    const onSubmit = (e: { preventDefault: () => void }) => {
      e.preventDefault();
      const wanted = parsePrice(target);
      if (!wanted || !targetFits(wanted, price)) return setTooHigh(price);
      const address = (email || savedEmail()).trim();
      if (address.includes('@')) save(address, consent, wanted);
    };
    return (
      <form
        onSubmit={onSubmit}
        className="mt-4 rounded-xl p-3.5 flex flex-col gap-2.5"
        style={{ border: '1.5px solid var(--shopli-line)', background: 'var(--shopli-warm-card)' }}
        data-cta="price_alert_box"
      >
        <p className="m-0 text-[15px] font-bold" style={{ color: 'var(--shopli-navy)' }}>{copy.alert.heading}</p>
        <p className="m-0 text-sm leading-snug" style={{ color: 'var(--shopli-navy)' }}>{copy.alert.body}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--shopli-navy)' }}>
            {copy.alert.target}
            <span dir="ltr" className="flex items-center rounded-lg border px-3 focus-within:ring-1 focus-within:ring-orange-400" style={{ minHeight: 44, borderColor: 'var(--shopli-line)', background: '#FFFFFF' }}>
              {currencySymbol}
              <input
                type="text"
                inputMode="decimal"
                required
                value={target}
                onChange={(e) => { setTarget(e.target.value); setTooHigh(null); }}
                aria-invalid={tooHigh != null}
                aria-describedby={tooHigh != null ? 'price-alert-too-high' : undefined}
                className="w-16 bg-transparent ps-1 text-[15px] tabular-nums focus:outline-none"
              />
            </span>
          </label>
          {SHORTCUTS.map((pct) => {
            const value = priceOff(price, pct).toFixed(2);
            const on = target === value;
            return (
              <button
                key={pct}
                type="button"
                aria-pressed={on}
                aria-label={copy.alert.off(pct)}
                onClick={() => { setTarget(value); setTooHigh(null); }}
                className="rounded-lg border px-3 text-sm font-semibold cursor-pointer"
                style={{ minHeight: 44, borderColor: on ? 'var(--shopli-ink)' : 'var(--shopli-line)', background: '#FFFFFF', color: 'var(--shopli-navy)' }}
              >
                <span dir="ltr">−{pct}%</span>
              </button>
            );
          })}
        </div>
        {tooHigh != null && (
          <p id="price-alert-too-high" role="alert" className="m-0 text-sm font-semibold" style={{ color: '#B42318' }}>
            {copy.alert.tooHigh.replace('{price}', `\u2066${currencySymbol}${tooHigh.toFixed(2)}\u2069`)}
          </p>
        )}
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
        {problem}
        <p className="m-0 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{consent}</p>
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
    {problem}
    <p className="mt-1 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{consent}</p>
    </>
  );
}
