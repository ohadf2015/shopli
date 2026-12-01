import { randomUUID } from 'crypto';
import { POSTHOG_KEY } from './analytics';

export const GROWTH_RADAR_KEY = 'grw_aad97f8781412c1b33eb0f82b15275cf';

export interface OffsiteClick {
  /** Where the link was shared: `src` on the go link (agent, telegram), else the referrer's host, else direct. */
  via: string;
  productId?: string;
  region?: string;
  linkHost: string;
  /** The visitor's country; the event is sent from our server, so its IP says nothing. */
  country?: string;
}

/** Our own buy links use rel=noreferrer, so the browser's Sec-Fetch-Site is what says a click came from our page. */
export function fromOurPage(headers: { referer?: string; host?: string; 'sec-fetch-site'?: string | string[] }): boolean {
  if (headers['sec-fetch-site'] === 'same-origin') return true;
  try {
    return !!headers.referer && new URL(headers.referer).host === headers.host;
  } catch {
    return false;
  }
}

/** A buy link followed from outside our pages: no page script runs, so the redirect itself records the affiliate_click. */
export function offsiteClickEvents(c: OffsiteClick, now = new Date()) {
  const distinctId = randomUUID();
  const props = { placement: `offsite_${c.via}`, product_id: c.productId, region: c.region, link_host: c.linkHost, $lib: 'shopli-server' };
  return {
    growthRadar: {
      key: GROWTH_RADAR_KEY,
      sent_at: now.toISOString(),
      batch: [{ event: 'growth:affiliate_click', distinct_id: distinctId, ts: now.toISOString(), insert_id: randomUUID(), props }],
    },
    posthog: { api_key: POSTHOG_KEY, event: 'affiliate_click', distinct_id: distinctId, timestamp: now.toISOString(), properties: { ...props, $process_person_profile: false, $geoip_disable: true, $geoip_country_code: c.country } },
  };
}

export async function recordOffsiteClick(c: OffsiteClick, userAgent: string, timeoutMs = 1500): Promise<void> {
  const { growthRadar, posthog } = offsiteClickEvents(c);
  const post = (url: string, body: unknown, headers: Record<string, string>) =>
    fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) }).catch((e) =>
      console.warn('[go] offsite click not recorded', url, e)
    );
  await Promise.all([
    post('https://growthradar.app/api/e', growthRadar, { 'content-type': 'text/plain', 'user-agent': userAgent }),
    post('https://eu.i.posthog.com/capture/', posthog, { 'content-type': 'application/json', 'user-agent': userAgent }),
  ]);
}
