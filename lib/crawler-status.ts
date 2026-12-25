import type { IncomingMessage, ServerResponse } from 'node:http';
import { waitUntil } from '@vercel/functions';
import { isCrawler, isPrefetch, reportCrawler } from './crawler-report';

/** Middleware reports a crawler before the page exists, so the page reports the status it was answered with. */
export function reportCrawlerStatus(req: IncomingMessage, res: ServerResponse, url: string): void {
  const header = (name: string) => [req.headers[name]].flat()[0];
  if (!isCrawler(header('user-agent')) || isPrefetch(header)) return;
  waitUntil(new Promise<void>((done) => {
    res.once('finish', () => void reportCrawler(header, url.split('?')[0], res.statusCode).then(done));
    res.once('close', () => { if (!res.writableFinished) done(); });
  }));
}
