import type { NextApiRequest, NextApiResponse } from 'next';

/** Shopli itself, and the AliExpress item pages the browser extension runs on: its requests carry that page's origin. */
const ALLOWED = /^https:\/\/((www\.)?tryshopli\.com|([a-z0-9-]+\.)*aliexpress\.(com|us))$/;

export const mayReadPrices = (origin: unknown): origin is string => typeof origin === 'string' && ALLOWED.test(origin);

export function allowOwnOrigins(req: NextApiRequest, res: NextApiResponse): void {
  res.setHeader('Vary', 'Origin');
  if (mayReadPrices(req.headers.origin)) res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
}
