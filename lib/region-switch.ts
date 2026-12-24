import { isValidRegion } from './regions';
import { stripTrackingParams } from './tracking-params';

/** Pages every region has at the same address. */
const EVERYWHERE = /^(?:\/(?:about|contact|privacy|terms|collections|compare|search|trending|trend|wishlist|surprise|game|alternative|sales|blog|gifts|winter|aliexpress-12-12-fake-discounts)|\/(?:collection|mood|gifts)\/[^/]+)?$/;

/**
 * Where the region menu leads from the page that is open: the same page in the other region. A page the
 * other region may not have is looked up when it is chosen (pages/api/region.ts).
 */
export function regionHref(asPath: string, to: string): string {
  const url = new URL(asPath, 'https://shopli.invalid');
  stripTrackingParams(url);
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/deals') return `/deals?region=${to}`;
  const [, from, rest = ''] = /^\/([a-z]{2})(\/.*)?$/.exec(path) ?? [];
  if (from && isValidRegion(from) && (from === to || EVERYWHERE.test(rest))) return `/${to}${rest}${url.search}`;
  return `/api/region?to=${to}&from=${encodeURIComponent(path)}`;
}
