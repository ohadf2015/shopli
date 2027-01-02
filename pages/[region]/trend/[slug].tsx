import type { GetServerSideProps } from 'next';
import TrendDossier, { trendPath, type TrendLink } from '../../../components/TrendDossier';
import TrendThemeView from '../../../components/TrendThemeView';
import { tagged } from '../../../lib/call-source';
import { isTrendRegion, nextPages } from '../../../lib/trend-page';
import type { TrendPageStatus } from '../../../lib/trend-page';
import type { TrendView } from '../../../lib/trend-view';
import { trendThemeProps, type ThemeProps } from '../../../lib/trend-theme-page';
import { themeBySlug } from '../../../lib/trend-themes';

interface PageProps { kind: 'page'; region: string; slug: string; status: TrendPageStatus; view: TrendView; others: TrendLink[] }
type Props = PageProps | ThemeProps;

export const getServerSideProps: GetServerSideProps<Props> = tagged('trend', async ({ params, res }) => {
  const region = String(params?.region || '');
  const slug = String(params?.slug || '');
  const theme = themeBySlug(slug);
  if (theme) return trendThemeProps(res, region, theme);
  if (!isTrendRegion(region)) return { notFound: true };
  const { getTrendPage, liveTrendPages, readTrendView } = await import('../../../lib/trend-page-store');
  const page = await getTrendPage(slug, region);
  if (!page) return { notFound: true };
  // A page that came down sends visitors to the hub; it may come back, so not permanently.
  if (page.status === 'retired') return { redirect: { destination: trendPath(region), permanent: false } };
  const [live, view] = await Promise.all([liveTrendPages(region), readTrendView(page.body, region)]);
  const others = nextPages(live, slug)
    .map((p) => ({ slug: p.slug, name: p.body.name, imageUrl: p.body.listings[0]?.imageUrl || '' }));
  // Without our price record the page says nothing about the prices, so it is asked for again soon.
  res.setHeader('Cache-Control', view.checks ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=60, stale-while-revalidate=1800');
  return { props: JSON.parse(JSON.stringify({ kind: 'page', region, slug, status: page.status, view, others })) };
});

export default function Page(props: Props) {
  return props.kind === 'theme' ? <TrendThemeView {...props} /> : <TrendDossier {...props} />;
}
