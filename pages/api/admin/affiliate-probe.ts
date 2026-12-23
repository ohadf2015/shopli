import type { NextApiRequest, NextApiResponse } from 'next';
import { callAffiliateApi } from '../../../lib/aliexpress';
import { authorized } from '../../../lib/admin-auth';
import { tagged } from '../../../lib/call-source';

/** Product reads only: nothing here can issue links or read orders. */
const METHODS = /^aliexpress\.affiliate\.product(\.[a-z]+)*\.(get|query)$|^aliexpress\.affiliate\.(productdetail\.get|product\.smartmatch|promotion\.info\.get)$/;

/** AliExpress's untouched answer to one product call, for checking our prices against the source. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const { method, ...rest } = req.query;
  if (typeof method !== 'string' || !METHODS.test(method)) return res.status(400).json({ error: 'product read methods only' });
  const params = Object.fromEntries(Object.entries(rest).filter((e): e is [string, string] => typeof e[1] === 'string'));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await callAffiliateApi(method, params));
}

export default tagged('admin', handler);
