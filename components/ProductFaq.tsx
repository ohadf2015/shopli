import Icon, { type IconName } from './icons';
import type { FaqTopic } from '../lib/pdp-faq-copy';
import type { FaqItem } from '../lib/pdp-faq-item';

const TOPIC_ICON: Record<FaqTopic, IconName> = {
  fit: 'ruler', size: 'ruler', battery: 'battery', charging: 'plug', sound: 'volume', noise: 'volume-off', sturdy: 'shield', fabric: 'layers',
  warm: 'thermometer', setup: 'wrench', fitsOn: 'puzzle', comfort: 'smile', water: 'droplet', light: 'bulb', smell: 'wind', color: 'palette',
  sharp: 'scissors', hold: 'magnet', complaints: 'thumbs-down', price: 'trending-down', customs: 'globe',
};

function Meter({ parts }: { parts: number[] }) {
  const main = parts.length > 1 ? 1 : 0;
  return (
    <div aria-hidden="true" className="flex h-1.5 gap-0.5 overflow-hidden rounded-full" style={{ background: 'var(--shopli-line)' }}>
      {parts.map((p, i) => (
        <span key={i} style={{ width: `${p}%`, background: i === main ? 'var(--shopli-ink)' : 'var(--shopli-warm-gray)' }} />
      ))}
    </div>
  );
}

/** Questions this item's own reviews and price record answer. Nothing to say, no section. */
export default function ProductFaq({ title, items }: { title: string; items: FaqItem[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-10 fade-in" aria-labelledby="product-faq">
      <h2 id="product-faq" className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
        {title}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item) => (
          <article
            key={item.topic}
            className={`flex gap-3 rounded-2xl bg-white p-4 sm:p-5 ${items.length % 2 ? 'md:last:col-span-2' : ''}`}
            style={{ boxShadow: 'var(--shopli-shadow)' }}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: 'var(--shopli-cream)', color: 'var(--shopli-ink)' }}>
              <Icon name={TOPIC_ICON[item.topic]} size={22} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h3 className="text-base font-bold leading-snug" style={{ color: 'var(--shopli-navy)' }}>
                {item.q}
              </h3>
              {item.quotes.map((quote) => (
                <blockquote key={quote.text} className="m-0 text-sm leading-relaxed" style={{ color: 'var(--shopli-navy)' }}>
                  <bdi>“{quote.text}”</bdi>
                  {quote.from && <span style={{ color: 'var(--shopli-warm-gray)' }}> ({quote.from})</span>}
                </blockquote>
              ))}
              {item.fact && (
                <div className="mt-auto flex flex-col gap-1.5 pt-1">
                  {item.meter && <Meter parts={item.meter} />}
                  <p className={item.quotes.length ? 'm-0 text-xs' : 'm-0 text-sm leading-relaxed'} style={{ color: item.quotes.length ? 'var(--shopli-warm-gray)' : 'var(--shopli-navy)' }}>
                    {item.fact}
                  </p>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
