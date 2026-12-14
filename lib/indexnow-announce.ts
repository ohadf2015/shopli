import { submitIndexNow } from './indexnow';

/** Tells IndexNow (Bing, Yandex and the engines that share it) about pages the moment they go live, instead of at the next daily push. */
export async function announce(sql: any, urls: string[]): Promise<void> {
  const status = await submitIndexNow(urls).catch((e) => {
    console.warn('[indexnow] indexnow', String(e).slice(0, 120));
    return 0;
  });
  console.log('[indexnow] indexnow', status, urls.join(' '));
  if (status !== 200 && status !== 202) return;
  await sql`CREATE TABLE IF NOT EXISTS indexnow_sent (url TEXT PRIMARY KEY, sent_on DATE NOT NULL DEFAULT CURRENT_DATE)`;
  for (const url of urls) await sql`INSERT INTO indexnow_sent (url) VALUES (${url}) ON CONFLICT (url) DO UPDATE SET sent_on = CURRENT_DATE`;
}
