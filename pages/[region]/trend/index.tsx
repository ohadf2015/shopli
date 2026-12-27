import type { GetServerSideProps } from 'next';
import { TrendHub, type TrendLink } from '../../../components/TrendDossier';
import { isTrendRegion, pageFacts } from '../../../lib/trend-page';
import { getRegion, isValidRegion } from '../../../lib/regions';
import { themeTiles, type ThemeTile } from '../../../lib/trend-themes';
import type { HubFallback } from '../../../lib/starter-deals';
import type { HomeCard } from '../../../lib/home-markdown';
import { tagged } from '../../../lib/call-source';

interface Props {
  region: string;
  links: TrendLink[];
  early: boolean;
  themes: ThemeTile[];
  fallback: { mode: HubFallback; cards: HomeCard[] } | null;
}

export const getServerSideProps: GetServerSideProps<Props> = tagged('trend', async ({ params, res }) => {
  const region = String(params?.region || '');
  // Every shop region has a hub, so no region's Trend link ends in a 404. Only the
  // regions the trend radar scans have trend pages to list.
  if (!isValidRegion(region)) return { notFound: true };
  const themes = themeTiles(region, getRegion(region).lang);
  const { hubCache, loadHubFallback } = await import('../../../lib/starter-load');
  let links: TrendLink[] = [];
  let failed = false;
  const early = isTrendRegion(region) && (await import('../../../lib/early-store').then((m) => m.earlyListedRegions()).catch(() => new Set<string>())).has(region);
  if (isTrendRegion(region)) {
    try {
      const [{ listTrendPages }, { db }] = await Promise.all([import('../../../lib/trend-page-store'), import('../../../lib/trend-store')]);
      const sql = db();
      links = (sql ? await listTrendPages(sql, region, 'live') : []).map((p) => {
        const facts = pageFacts(p.body);
        return {
          slug: p.slug,
          name: p.body.name,
          imageUrl: p.body.listings[0]?.imageUrl || '',
          ...(facts.min > 0 ? { price: { min: facts.min, max: facts.max } } : {}),
          perDay: facts.bestSeller?.perDay ?? null,
        };
      });
    } catch (err) {
      failed = true;
      console.warn('trend hub pages read failed', region, String(err).slice(0, 300));
    }
  }
  if (links.length) {
    res.setHeader('Cache-Control', hubCache({ pages: links.length, failed, checked: true }));
    return { props: { region, links, early, themes, fallback: null } };
  }
  const { mode, cards, checked } = await loadHubFallback(region).catch(() => ({ mode: 'empty' as const, cards: [], checked: false }));
  res.setHeader('Cache-Control', hubCache({ pages: 0, failed, checked: checked && cards.length > 0 }));
  return { props: { region, links, early, themes, fallback: { mode, cards } } };
});

export default function Page({ region, links, early, themes, fallback }: Props) {
  return <TrendHub region={region} links={links} themes={themes} early={early} fallback={fallback} />;
}
