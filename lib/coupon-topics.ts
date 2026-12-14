import { liveCoupons } from './coupons';
import type { CheckedCoupon } from './coupon-view';

/** Which checked codes belong on which Hebrew guide or collection: page slug, how the heading names the topic, what the product must be. */
const TOPICS: Array<[page: RegExp, topic: string, product: RegExp]> = [
  [/earbud|wireless-audio|headphone/, 'לאוזניות', /earbud|earphone|headphone/i],
  [/projector/, 'למקרנים', /projector/i],
  [/dash-cam|^car$/, 'לרכב', /\bcar\b/i],
  [/power-bank|phone-accessories/, 'למטענים', /^(?!.*jump start).*(charger|charging station)/i],
  [/travel/, 'לטיולים', /tracker|locator|luggage|umbrella/i],
  [/coffee/, 'לקפה', /coffee/i],
  [/home-gym/, 'לאימון בבית', /\b(gym|yoga)\b/i],
  [/streaming-setup|content-creator/, 'ליוצרי תוכן', /webcam|photography|ring light|k&f/i],
  [/standing-desk|home-office/, 'לעמדת העבודה', /\bkvm\b|webcam|desktop/i],
  [/smart-home/, 'לבית', /peephole|doorbell|ceiling light/i],
  [/facial-tools|anti-aging|skincare-routine/, 'לטיפוח הפנים', /skin scrubber|RF beauty/i],
  [/oral-care/, 'להיגיינת הפה', /toothbrush/i],
  [/cozy-winter-wear/, 'לבגדי חורף', /sweater|down jacket/i],
  [/aliexpress-(black-friday|gift-guide|israel-customs)/, 'לאליאקספרס', /./],
];

export interface PageCoupons { topic: string; coupons: CheckedCoupon[] }

/** Up to three live codes that fit the page, or null when none does. */
export function couponsForPage(region: string, slug: string, now = new Date(), all?: CheckedCoupon[]): PageCoupons | null {
  if (region !== 'il') return null;
  const hit = TOPICS.find(([page]) => page.test(slug));
  if (!hit) return null;
  const coupons = liveCoupons('IL', now, all).filter((c) => hit[2].test(c.titleEn)).slice(0, 3);
  return coupons.length ? { topic: hit[1], coupons } : null;
}
