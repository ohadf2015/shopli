import { createHash, randomUUID } from 'crypto';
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

/** One event sent from our server, to PostHog under its own name and to Growth Radar as `growth:<event>`. */
export interface ServerEvent {
  event: string;
  distinctId: string;
  /** Growth Radar keeps its own visitor id; when known, its copy of the event goes to that visitor. */
  grDistinctId?: string;
  timestamp: string;
  /** Stable id so a retried send is not counted twice. */
  insertId: string;
  props: Record<string, unknown>;
}

/** A UUID that is always the same for the same insert id, so PostHog keeps one row when a send is retried. */
export function stableUuid(insertId: string): string {
  const h = createHash('sha1').update(`shopli:${insertId}`).digest('hex');
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function serverEventBodies(events: ServerEvent[], now = new Date()) {
  const clean = (p: Record<string, unknown>) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
  return {
    growthRadar: {
      key: GROWTH_RADAR_KEY,
      sent_at: now.toISOString(),
      batch: events.map((e) => ({ event: `growth:${e.event}`, distinct_id: e.grDistinctId || e.distinctId, ts: e.timestamp, insert_id: e.insertId, props: clean({ ...e.props, $lib: 'shopli-server' }) })),
    },
    posthog: {
      api_key: POSTHOG_KEY,
      batch: events.map((e) => ({
        event: e.event,
        distinct_id: e.distinctId,
        timestamp: e.timestamp,
        uuid: stableUuid(e.insertId),
        properties: clean({ ...e.props, $insert_id: e.insertId, $lib: 'shopli-server', $process_person_profile: false, $geoip_disable: true }),
      })),
    },
  };
}

/** Posts events to both sinks; true only when both accepted them. Never throws. */
export async function sendServerEvents(events: ServerEvent[], timeoutMs = 5000): Promise<boolean> {
  if (!events.length) return true;
  const { growthRadar, posthog } = serverEventBodies(events);
  const post = (url: string, body: unknown, type: string) =>
    fetch(url, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) })
      .then((r) => r.ok)
      .catch((e) => {
        console.warn('[server-events] not sent', url, String(e).slice(0, 200));
        return false;
      });
  const [gr, ph] = await Promise.all([
    post('https://growthradar.app/api/e', growthRadar, 'text/plain'),
    post('https://eu.i.posthog.com/batch/', posthog, 'application/json'),
  ]);
  return gr && ph;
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
