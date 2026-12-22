import type { ServerResponse } from 'http';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from './cache';
import { isDeskRobotKind, isDeskRobotRegion } from './desk-robots';

export async function deskRobotHubProps(res: ServerResponse, region: string) {
  if (!isDeskRobotRegion(region)) return { notFound: true as const };
  const { deskRobotHub } = await import('./desk-robot-build');
  const kinds = await deskRobotHub(region);
  const { loadClosest } = await import('./closest');
  const closest = await Promise.all(kinds.map((k) => (k.listings.length ? null : loadClosest(k.kind, region, 2))));
  cacheIfNotEmpty(res, kinds.every((k) => k.listings.length > 0), PRICE_PAGE_CACHE);
  return { props: JSON.parse(JSON.stringify({ region, kinds, closest })) };
}

export async function deskRobotKindProps(res: ServerResponse, region: string, kind: string) {
  if (!isDeskRobotRegion(region) || !isDeskRobotKind(kind)) return { notFound: true as const };
  const { deskRobotKind } = await import('./desk-robot-build');
  const data = await deskRobotKind(kind, region);
  const closest = data.listings.length ? null : await (await import('./closest')).loadClosest(kind, region);
  cacheIfNotEmpty(res, data.listings.length > 0, PRICE_PAGE_CACHE);
  return { props: JSON.parse(JSON.stringify({ region, data, closest })) };
}
