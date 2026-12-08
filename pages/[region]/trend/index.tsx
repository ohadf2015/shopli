import type { GetServerSideProps } from 'next';
import { TrendHub, type TrendLink } from '../../../components/TrendDossier';
import { isTrendRegion } from '../../../lib/trend-page';

export const getServerSideProps: GetServerSideProps<{ region: string; links: TrendLink[] }> = async ({ params, res }) => {
  const region = String(params?.region || '');
  if (!isTrendRegion(region)) return { notFound: true };
  const { liveTrendPages } = await import('../../../lib/trend-page-store');
  const links = (await liveTrendPages(region)).map((p) => ({ slug: p.slug, name: p.body.name, imageUrl: p.body.listings[0]?.imageUrl || '' }));
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return { props: { region, links } };
};

export default function Page({ region, links }: { region: string; links: TrendLink[] }) {
  return <TrendHub region={region} links={links} />;
}
