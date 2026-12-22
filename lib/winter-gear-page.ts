import type { ServerResponse } from 'http';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from './cache';
import { isWinterGearKind, isWinterGearRegion } from './winter-gear';

export async function winterGearProps(res: ServerResponse, region: string, kind: string) {
  if (!isWinterGearRegion(region) || !isWinterGearKind(kind)) return { notFound: true as const };
  const { winterGearKind } = await import('./winter-gear-build');
  const data = await winterGearKind(kind, region);
  const closest = data.listings.length ? null : await (await import('./closest')).loadClosest(kind, region);
  cacheIfNotEmpty(res, data.listings.length > 0, PRICE_PAGE_CACHE);
  return { props: JSON.parse(JSON.stringify({ region, data, closest })) };
}
