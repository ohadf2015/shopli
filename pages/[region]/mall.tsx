import type { GetServerSideProps } from 'next';
import MallPageView, { type MallPageProps } from '../../components/MallPageView';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from '../../lib/cache';
import { tagged } from '../../lib/call-source';
import { isMallPageRegion } from '../../lib/mall-page';
import type { RegionCode } from '../../lib/regions';

export default function MallPage(props: MallPageProps) {
  return <MallPageView {...props} />;
}

export const getServerSideProps: GetServerSideProps<MallPageProps> = tagged('mall', async ({ params, res }) => {
  const region = String(params?.region ?? '');
  if (!isMallPageRegion(region)) return { notFound: true };
  const { mallTables } = await import('../../lib/mall-tables');
  const tables = await mallTables(region as RegionCode);
  cacheIfNotEmpty(res, tables.length > 0, PRICE_PAGE_CACHE);
  return { props: { region: region as RegionCode, tables } };
});
