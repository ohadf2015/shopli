import { useEffect, useState } from 'react';
import { REGIONS, type RegionCode } from '../lib/regions';
import Icon, { type IconName } from './icons';
import { HOME_PRICE_HINT, REGION_HINT, countryPriceLine, countryWithoutPage, homePriceRegion, pathInRegion, suggestedRegion } from '../lib/visitor-region';
import { SAME_PRICE_BAND } from '../lib/verdict';

/** The product's price in another region or country, null when AliExpress does not sell it there. Throws when nobody could say. */
async function priceIn(region: RegionCode, productId: string, country?: string): Promise<number | null> {
  const res = await fetch(`/api/products/by-ids?ids=${productId}&region=${region}&offer=1${country ? `&country=${country}` : ''}`);
  const answer = await res.json();
  if (!answer.success) throw new Error('price check failed');
  const p = answer.products?.[0];
  return p?.price > 0 && p.currency === REGIONS[region].currency ? p.price : null;
}

/**
 * One line under the Buy button for a visitor who reached a page priced for another
 * country: in someone else's currency, or in euros but at another country's
 * price. Decided in the browser from the time zone and language; nothing
 * renders until then, so the cached page stays the same for everyone.
 */
export default function RegionHint({ region, productId, price }: { region: RegionCode; productId: string; price: number }) {
  const [target, setTarget] = useState<{ region: RegionCode; href: string; text: string } | null>(null);
  const [local, setLocal] = useState<{ lang: string; text: string } | null>(null);

  useEffect(() => {
    let left = false;
    setTarget(null);
    setLocal(null);
    const differs = (there: number | null): there is number => there != null && Math.abs(there - price) > price * SAME_PRICE_BAND;
    const show = (to: RegionCode, text: string, props: Record<string, unknown> = {}) => {
      const href = pathInRegion(window.location.pathname, to);
      if (!href || left) return;
      setTarget({ region: to, href: `${href}${window.location.search}`, text });
      window.posthog?.capture('region_hint_view', { from_region: region, to_region: to, placement: 'under_buy', ...props });
    };
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const to = suggestedRegion(region, tz, navigator.language);
      if (to) {
        // Many listings are sold in one region only, and the link would open a page that is not there.
        priceIn(to, productId)
          .then((there) => there != null, () => true)
          .then((sold) => { if (sold) show(to, REGION_HINT[to]); })
          .catch(() => {});
      }
      const home = to ? null : homePriceRegion(region, tz);
      if (home) {
        priceIn(home, productId)
          .then((there) => {
            if (there == null) return;
            show(home, HOME_PRICE_HINT[home]!.replace('{price}', `${REGIONS[home].currencySymbol}${there.toFixed(2)}`), {
              price_gap_pct: Math.round((there / price - 1) * 100),
            });
          })
          .catch(() => {});
      }
      const country = to ? null : countryWithoutPage(region, tz);
      if (country) {
        priceIn(region, productId, country)
          .then((there) => {
            if (left || !differs(there)) return;
            const line = countryPriceLine(country, navigator.language);
            setLocal({ ...line, text: line.text.replace('{price}', `${REGIONS[region].currencySymbol}${there.toFixed(2)}`) });
            window.posthog?.capture('country_price_view', { from_region: region, country, placement: 'under_buy', price_gap_pct: Math.round((there / price - 1) * 100) });
          })
          .catch(() => {});
      }
    } catch {
      /* a hint is optional; the page works without it */
    }
    return () => { left = true; };
  }, [region, productId, price]);

  if (local) return <p lang={local.lang} dir="ltr" className="mt-3 text-sm font-semibold" style={{ color: 'var(--shopli-navy)' }}>{local.text}</p>;
  if (!target) return null;
  const to = REGIONS[target.region];
  return (
    <a
      href={target.href}
      dir={to.direction}
      lang={to.locale}
      className="mt-3 flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-white"
      style={{ color: 'var(--shopli-navy)', borderColor: 'var(--shopli-line)' }}
      onClick={() => {
        try {
          window.posthog?.capture('region_hint_click', { from_region: region, to_region: target.region, placement: 'under_buy' });
        } catch {
          /* analytics must never break the page */
        }
      }}
    >
      <Icon name={`${target.region}-flag` as IconName} size={18} />
      <span className="flex-1">{target.text}</span>
      <Icon name={to.direction === 'rtl' ? 'chevron-left' : 'chevron-right'} size={16} />
    </a>
  );
}
