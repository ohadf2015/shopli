import { useEffect, useState } from 'react';
import { REGIONS, type RegionCode } from '../lib/regions';
import Icon, { type IconName } from './icons';
import { REGION_HINT, pathInRegion, suggestedRegion } from '../lib/visitor-region';

/**
 * One line under the price for a visitor who reached the regional copy priced
 * in someone else's currency, linking to the copy priced in theirs. Decided
 * in the browser from the time zone and language; nothing renders until then,
 * so the cached page stays the same for everyone.
 */
export default function RegionHint({ region }: { region: RegionCode }) {
  const [target, setTarget] = useState<{ region: RegionCode; href: string } | null>(null);

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const to = suggestedRegion(region, tz, navigator.language);
      const href = to ? pathInRegion(window.location.pathname, to) : null;
      if (!to || !href) return;
      setTarget({ region: to, href: `${href}${window.location.search}` });
      window.posthog?.capture('region_hint_view', { from_region: region, to_region: to });
    } catch {
      /* a hint is optional; the page works without it */
    }
  }, [region]);

  if (!target) return null;
  const to = REGIONS[target.region];
  return (
    <a
      href={target.href}
      dir={to.direction}
      lang={to.locale}
      className="mb-4 flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-white"
      style={{ color: 'var(--shopli-navy)', borderColor: 'var(--shopli-line)' }}
      onClick={() => {
        try {
          window.posthog?.capture('region_hint_click', { from_region: region, to_region: target.region });
        } catch {
          /* analytics must never break the page */
        }
      }}
    >
      <Icon name={`${target.region}-flag` as IconName} size={18} />
      <span className="flex-1">{REGION_HINT[target.region]}</span>
      <Icon name={to.direction === 'rtl' ? 'chevron-left' : 'chevron-right'} size={16} />
    </a>
  );
}
