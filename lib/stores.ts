import type { RegionCode } from './regions';

/**
 * Stores other than AliExpress that Shopli can show beside an AliExpress item.
 *
 * Each store is off until its product feed is configured for a region:
 * `SHEIN_FEED_URL_US`, `SHEIN_FEED_URL_IL` and so on, one per region, each the
 * download link the affiliate network gives for a CSV product feed (Awin's
 * Create-a-Feed, Admitad's CSV export). The feed's own links carry the
 * affiliate tracking, so no other key is needed. See docs/OTHER-STORES.md.
 */
export type StoreId = 'shein';

export interface StoreDef {
  id: StoreId;
  name: string;
  envPrefix: string;
}

export const STORES: Record<StoreId, StoreDef> = {
  shein: { id: 'shein', name: 'Shein', envPrefix: 'SHEIN_FEED_URL_' },
};

export const STORE_IDS = Object.keys(STORES) as StoreId[];

export const REGION_CODES: RegionCode[] = ['il', 'eu', 'us', 'uk', 'fr', 'de', 'it', 'es', 'ru'];

export function isStoreId(v: unknown): v is StoreId {
  return typeof v === 'string' && v in STORES;
}

type Env = Record<string, string | undefined>;

/** The feed link configured for a store in a region, or null when the store is off there. */
export function storeFeedUrl(store: StoreId, region: string, env: Env = process.env): string | null {
  const raw = env[`${STORES[store].envPrefix}${region.toUpperCase()}`]?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Every store and region pair that has a feed, for the nightly import. */
export function configuredFeeds(env: Env = process.env): Array<{ store: StoreId; region: RegionCode; url: string }> {
  const out: Array<{ store: StoreId; region: RegionCode; url: string }> = [];
  for (const store of STORE_IDS) {
    for (const region of REGION_CODES) {
      const url = storeFeedUrl(store, region, env);
      if (url) out.push({ store, region, url });
    }
  }
  return out;
}

export function storesIn(region: string, env: Env = process.env): StoreId[] {
  return STORE_IDS.filter((s) => storeFeedUrl(s, region, env));
}
