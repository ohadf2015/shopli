import { GetServerSideProps } from 'next';
import { cacheIfNotEmpty } from '../../lib/cache';
import { getPicks } from '../../lib/picks';
import { tagged } from '../../lib/call-source';
import { buildPinterestFeed, pinterestRegion } from '../../lib/pinterest-feed';

/** The RSS feed a Pinterest board publishes from: /pinterest/<region>.xml, built from the day's picks. */
export const getServerSideProps: GetServerSideProps = tagged('feed', async ({ params, res }) => {
  const region = pinterestRegion(params?.feed);
  if (!region) return { notFound: true };

  const picks = await getPicks(region, { limit: 25, maxPerCategory: 3 }).catch(() => []);
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  cacheIfNotEmpty(res, picks.length > 0, 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.write(buildPinterestFeed(region, picks));
  res.end();
  return { props: {} };
});

export default function PinterestFeed() {
  return null;
}
