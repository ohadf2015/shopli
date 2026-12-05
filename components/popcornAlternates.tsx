import { popcornPath } from '../lib/popcorn-path';
import { REGIONS } from '../lib/regions';
import { SITE_URL } from '../lib/seo';

/** hreflang set built by hand: the Hebrew page is not under /il. */
export const popcornAlternates = (sub: '' | '/ideas') =>
  [...Object.values(REGIONS).map((r) => [r.hreflang, r.code]), ['x-default', 'eu']].map(([hrefLang, code]) => (
    <link key={hrefLang} rel="alternate" hrefLang={hrefLang} href={`${SITE_URL}${popcornPath(code, sub)}`} />
  ));
