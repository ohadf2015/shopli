import type { GetServerSideProps } from 'next';
import TrendDossier, { trendPath, type TrendLink } from '../../../components/TrendDossier';
import { isTrendRegion } from '../../../lib/trend-page';
import type { TrendPageBody, TrendPageStatus } from '../../../lib/trend-page';

interface Props { region: string; slug: string; status: TrendPageStatus; body: TrendPageBody; others: TrendLink[] }

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, res }) => {
  const region = String(params?.region || '');
  const slug = String(params?.slug || '');
  if (!isTrendRegion(region)) return { notFound: true };
  const { getTrendPage, liveTrendPages } = await import('../../../lib/trend-page-store');
  const page = await getTrendPage(slug, region);
  if (!page) return { notFound: true };
  // A page that came down sends visitors to the hub; it may come back, so not permanently.
  if (page.status === 'retired') return { redirect: { destination: trendPath(region), permanent: false } };
  const others = (await liveTrendPages(region))
    .filter((p) => p.slug !== slug)
    .slice(0, 8)
    .map((p) => ({ slug: p.slug, name: p.body.name, imageUrl: p.body.listings[0]?.imageUrl || '' }));
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return { props: JSON.parse(JSON.stringify({ region, slug, status: page.status, body: page.body, others })) };
};

export default function Page(props: Props) {
  return <TrendDossier {...props} />;
}
