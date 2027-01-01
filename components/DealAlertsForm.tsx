import { useState } from 'react';
import { useRouter } from 'next/router';
import { posthogDistinctId, trackConversion } from '../lib/analytics';
import { mailCopy, signupMessage } from '../lib/mail-copy';

interface DealAlertsFormProps {
  source: 'home' | 'collection' | 'mood' | 'weekly';
  rtl: boolean;
}

/** Invisible, unfocusable and zero-size, without moving it in either direction. */
const HONEYPOT_STYLE = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: 0,
  margin: '-1px',
  border: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  opacity: 0,
} as const;

export default function DealAlertsForm({ source, rtl }: DealAlertsFormProps) {
  const region = String(useRouter().query.region || 'eu');
  const copy = mailCopy(region);
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [answer, setAnswer] = useState('');

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const field = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | null)?.value ?? '';
    setState('saving');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: field('email'),
          website: field('website'),
          region,
          source,
          consent_text: copy.consentDeals,
          distinct_id: posthogDistinctId(),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setAnswer(signupMessage(copy, data.confirmation, 'deals'));
      if (data.confirmation === 'not_sent') return setState('error');
      setState('done');
      trackConversion('deal_alerts_signup_completed', { form: 'deal_alerts', source });
    } catch {
      setAnswer(copy.form.error);
      setState('error');
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div
        dir={rtl ? 'rtl' : 'ltr'}
        className="rounded-xl p-6 sm:p-8 md:p-10 text-center"
        style={{ background: 'var(--shopli-navy)', color: 'white' }}
      >
        <h2 className="text-xl md:text-2xl font-bold mb-2">{copy.form.heading}</h2>
        <p className="mb-6 max-w-md mx-auto text-sm" style={{ color: 'oklch(70% 0.02 80)' }}>
          {copy.form.sub}
        </p>
        <div className="max-w-sm mx-auto">
          {state === 'done' ? (
            <p className="text-sm font-semibold rr-mask" data-gr-no-capture="">{answer}</p>
          ) : (
            <form
              onSubmit={onSubmit}
              className="relative flex gap-2"
              toolname="get_deal_alerts"
              tooldescription="Subscribe an email address to shopli's short updates about new collections and price drops. The address gets a confirmation email first."
            >
              <input
                type="email"
                name="email"
                toolparamdescription="The email address that should receive deal alerts."
                required
                placeholder={copy.form.placeholder}
                className="flex-1 min-w-0 px-4 py-2.5 rounded-lg text-sm text-gray-900 placeholder-gray-400 border-0 focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
              {/* Honeypot: people never see or fill it; the server ignores sign-ups that do. */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                style={HONEYPOT_STYLE}
              />
              <button
                type="submit"
                disabled={state === 'saving'}
                className="px-5 py-2.5 rounded-lg font-bold text-sm whitespace-nowrap cursor-pointer disabled:opacity-50"
                style={{ background: 'var(--shopli-orange)', color: 'var(--shopli-on-orange)' }}
              >
                {copy.form.button}
              </button>
            </form>
          )}
          {state === 'error' && <p role="alert" className="text-xs mt-2 text-red-300">{answer}</p>}
          {state !== 'done' && (
            <p className="text-xs mt-3" style={{ color: 'oklch(70% 0.02 80)' }}>{copy.consentDeals}</p>
          )}
        </div>
      </div>
    </section>
  );
}
