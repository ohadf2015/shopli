import type { ServerResponse } from 'http';
import { cacheIfNotEmpty, offersChecked, PRICE_PAGE_CACHE } from './cache';
import { getRegion, isValidRegion } from './regions';
import type { ThemeData } from './trend-theme-build';
import { isThemeRegion, themeOpen, themeTiles, themeWords, type ThemeTile, type ThemeWords, type TrendTheme } from './trend-themes';

export interface ThemeProps { kind: 'theme'; region: string; words: ThemeWords; data: ThemeData; others: ThemeTile[] }

/** Props of a trend theme page. One that has ended, or is not written in this region's language, sends visitors to the hub. */
export async function trendThemeProps(res: ServerResponse, region: string, theme: TrendTheme) {
  if (!isValidRegion(region)) return { notFound: true as const };
  if (!isThemeRegion(region) || !themeOpen(theme)) return { redirect: { destination: `/${region}/trend`, permanent: false } };
  const { buildTheme } = await import('./trend-theme-build');
  const data = await buildTheme(theme, region);
  const cards = data.sections.flatMap((s) => s.products);
  cacheIfNotEmpty(res, cards.length > 0 && offersChecked(cards), PRICE_PAGE_CACHE);
  const { lang } = getRegion(region);
  const props: ThemeProps = { kind: 'theme', region, words: themeWords(theme, region, lang), data, others: themeTiles(region, lang, theme.slug) };
  return { props };
}
