import { capped } from './api-cache';
import { loadMall, mallPool } from './mall-load';
import type { RegionCode } from './regions';

/** The product that sells most in one of the mall's shops today. */
export interface MallTable {
  shop: string;
  id: string;
  name: string;
  price: number;
  image: string;
  day: number;
}

/** The page shows without them when the shelves take longer than this to fill. */
const WAIT_MS = 5000;

export async function mallTables(region: RegionCode): Promise<MallTable[]> {
  const load = async () => {
    const [{ shops, items }, pool] = await Promise.all([loadMall(region), mallPool(region)]);
    const photo = new Map(pool.map((p) => [p.productId, p.imageUrl]));
    return shops.flatMap(({ id: shop }) => {
      const best = items.filter((d) => d.shop === shop && photo.has(d.id)).sort((a, b) => b.day - a.day)[0];
      return best ? [{ shop, id: best.id, name: best.name, price: best.price, image: photo.get(best.id)!, day: best.day }] : [];
    });
  };
  return capped(load().catch(() => []), [], WAIT_MS);
}
