import { useEffect, useState } from 'react';
import { REGIONS, type RegionCode } from '../lib/regions';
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
    <p className="mb-4 text-sm" dir={to.direction} lang={to.locale}>
      <a
        href={target.href}
        className="font-semibold underline underline-offset-2"
        style={{ color: 'var(--shopli-navy)' }}
        onClick={() => {
          try {
            window.posthog?.capture('region_hint_click', { from_region: region, to_region: target.region });
          } catch {
            /* analytics must never break the page */
          }
        }}
      >
        {REGION_HINT[target.region]}
      </a>
    </p>
  );
}
