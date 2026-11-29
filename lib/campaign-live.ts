import { getFeaturedPromos, getPromoProducts, type PromoProduct } from './aliexpress';
import {
  activeCampaigns,
  curatePool,
  nextCampaign,
  parseCampaigns,
  secondsToNextBoundary,
  POOL_MIN,
  type PoolKind,
} from './campaigns';

export interface SalePool {
  kind: PoolKind;
  products: PromoProduct[];
}

export interface SaleView {
  name: string;
  startMs: number;
  endMs: number;
  pools: SalePool[];
}

export interface SalesPageData {
  active: SaleView[];
  next: { name: string; startMs: number } | null;
  /** Seconds until a sale starts or ends, so the CDN never holds the page past it. */
  boundarySeconds: number | null;
}

const PAGES_PER_POOL = 2;

export async function loadSalesPage(region: string, nowMs: number): Promise<SalesPageData> {
  const campaigns = parseCampaigns(await getFeaturedPromos().catch(() => []), nowMs);
  const live = activeCampaigns(campaigns, nowMs);
  const upcoming = nextCampaign(campaigns, nowMs);

  const active = await Promise.all(
    live.map(async (c) => {
      const raw = await Promise.all(
        c.pools.map(async (pool) => {
          const pages = await Promise.all(
            Array.from({ length: PAGES_PER_POOL }, (_, i) =>
              getPromoProducts(pool.promoName, region, 50, i + 1).catch(() => [] as PromoProduct[]))
          );
          return { kind: pool.kind, items: pages.flat() };
        })
      );
      const seen = new Set<string>();
      const pools = raw
        .map(({ kind, items }) => ({ kind, products: curatePool(items, seen) }))
        .filter((p) => p.products.length >= POOL_MIN);
      return { name: c.name, startMs: c.startMs, endMs: c.endMs, pools };
    })
  );

  return {
    active: active.filter((c) => c.pools.length > 0),
    next: upcoming ? { name: upcoming.name, startMs: upcoming.startMs } : null,
    boundarySeconds: secondsToNextBoundary(campaigns, nowMs),
  };
}
