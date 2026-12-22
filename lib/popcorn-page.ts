import type { ServerResponse } from 'http';
import { popcornPick } from './popcorn';
import { popcornPath } from './popcorn-path';
import { cacheIfNotEmpty, offersChecked, PRICE_PAGE_CACHE } from './cache';
import { isValidRegion } from './regions';

export async function popcornProps(res: ServerResponse, region: string) {
  const pick = await popcornPick(region).catch(() => null);
  const closest = pick ? null : await (await import('./closest')).loadClosest('popcorn', region);
  cacheIfNotEmpty(res, !!pick?.reviews && offersChecked([pick.set]), PRICE_PAGE_CACHE);
  return { props: { region, pick: JSON.parse(JSON.stringify(pick)), closest } };
}

export async function regionPopcornProps(res: ServerResponse, region: string, sub: '' | '/ideas') {
  if (!isValidRegion(region)) return { notFound: true as const };
  if (region === 'il') return { redirect: { destination: popcornPath('il', sub), permanent: true } };
  return popcornProps(res, region);
}
