import type { GetServerSideProps } from 'next';
import EarlyBoard from '../../components/EarlyBoard';
import type { EarlyLang } from '../../lib/early';
import type { EarlyCard } from '../../lib/early-view';
import { getRegion } from '../../lib/regions';
import { isTrendRegion } from '../../lib/trend-page';
import { tagged } from '../../lib/call-source';

interface Props { region: string; cards: EarlyCard[]; indexed: boolean }

export const getServerSideProps: GetServerSideProps<Props> = tagged('early', async ({ params, res }) => {
  const region = String(params?.region || '');
  if (!isTrendRegion(region)) return { notFound: true };
  const [{ listFinds, MIN_INDEXED }, { earlyCards }, { liveTrendPages }, { db }] = await Promise.all([
    import('../../lib/early-store'), import('../../lib/early-view'), import('../../lib/trend-page-store'), import('../../lib/trend-store'),
  ]);
  const sql = db();
  const [finds, pages] = sql ? await Promise.all([listFinds(sql), liveTrendPages(region, sql)]) : [[], []];
  const cards = earlyCards(finds, region, getRegion(region).lang as EarlyLang, new Map(pages.map((p) => [p.topic, p.slug])));
  // Nothing to show yet: the trend hub is the closest page that has something.
  if (!cards.length) return { redirect: { destination: `/${region}/trend`, permanent: false } };
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=43200');
  return { props: { region, cards, indexed: cards.length >= MIN_INDEXED } };
});

export default function Page(props: Props) {
  return <EarlyBoard {...props} />;
}
