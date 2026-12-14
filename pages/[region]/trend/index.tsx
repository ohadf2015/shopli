import type { GetServerSideProps } from 'next';
import { TrendHub, type TrendLink } from '../../../components/TrendDossier';
import { isTrendRegion, pageFacts } from '../../../lib/trend-page';
import { getRegion, isValidRegion } from '../../../lib/regions';
import { starterCards, type StarterPick } from '../../../lib/starter-deals';
import type { ExploreCard } from '../../../lib/explore-strip';

interface Props {
  region: string;
  links: TrendLink[];
  risers: ExploreCard[];
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, res }) => {
  const region = String(params?.region || '');
  // Every shop region has a hub, so no region's Trend link ends in a 404. Only the
  // regions the trend radar scans have trend pages to list.
  if (!isValidRegion(region)) return { notFound: true };
  let links: TrendLink[] = [];
  if (isTrendRegion(region)) {
    const { liveTrendPages } = await import('../../../lib/trend-page-store');
    links = (await liveTrendPages(region).catch(() => [])).map((p) => {
      const facts = pageFacts(p.body);
      return {
        slug: p.slug,
        name: p.body.name,
        imageUrl: p.body.listings[0]?.imageUrl || '',
        ...(facts.min > 0 ? { price: { min: facts.min, max: facts.max } } : {}),
        perDay: facts.bestSeller?.perDay ?? null,
      };
    });
  }
  // While there are no trend pages, the hub shows what is rising today from our own
  // daily order records (the same picks the rest of the site reads), not an empty box.
  let risers: ExploreCard[] = [];
  if (!links.length) {
    try {
      const [{ getPickCandidates }, { rankPicks }] = await Promise.all([import('../../../lib/picks'), import('../../../lib/ranking')]);
      let picks = rankPicks(await getPickCandidates(region, { reason: 'surging' }), { limit: 8, reason: 'surging' });
      // No rising products today: today's picks of any kind are still somewhere to go.
      if (!picks.length) picks = rankPicks(await getPickCandidates(region), { limit: 8 });
      risers = starterCards(picks as unknown as StarterPick[], getRegion(region).lang || 'en', 8);
    } catch {}
  }
  res.setHeader('Cache-Control', links.length || risers.length ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=60, must-revalidate');
  return { props: { region, links, risers } };
};

export default function Page({ region, links, risers }: Props) {
  return <TrendHub region={region} links={links} risers={risers} />;
}
