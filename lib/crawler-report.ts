const GROWTH_RADAR_KEY = 'grw_aad97f8781412c1b33eb0f82b15275cf';
// Broad on purpose: Growth Radar keeps only known crawlers and agents.
const CRAWLER = /bot|crawl|spider|fetch|user\/|agent|claude|indexer|notebooklm/i;

type Header = (name: string) => string | null | undefined;

export const isCrawler = (header: Header): boolean => CRAWLER.test(header('user-agent') ?? '');

/** Next fetches the data of linked pages in the background; that is not a page the crawler read. */
export const isDataRequest = (header: Header): boolean => !!header('x-nextjs-data');

/** Tells Growth Radar a crawler asked for a page. A second report of the same fetch adds the status to the first. */
export async function reportCrawler(header: Header, path: string, status?: number): Promise<void> {
  await fetch('https://growthradar.app/api/bot-hit', {
    method: 'POST',
    body: JSON.stringify({
      key: GROWTH_RADAR_KEY,
      path,
      status,
      ua: header('user-agent'),
      ip: header('x-real-ip') ?? header('x-forwarded-for')?.split(',')[0],
      host: header('host'),
      signature: header('signature'),
      signature_input: header('signature-input'),
      signature_agent: header('signature-agent'),
    }),
    signal: AbortSignal.timeout(3000),
  }).catch(() => {});
}
