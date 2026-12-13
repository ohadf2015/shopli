#!/usr/bin/env node
// Finds products starting to sell on TikTok: recent shopping videos gaining views fast, from signed-out TikTok
// searches in Ego Browser. Sends them to /api/admin/tiktok-signals, which keeps the ones AliExpress sells, then
// asks the site to build their trend pages right away. Keeps the URLs and numbers, never the footage.
// usage: node social/tiktok-trends.mjs [--dry] [--no-pages]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT_ROOT } from './paths.mjs';
import { searchTikTok } from './trends.mjs';

const SITE = process.env.SHOPLI_URL || 'https://www.tryshopli.com';
const DRY = process.argv.includes('--dry');
const PAGES = !process.argv.includes('--no-pages');
export const QUERIES = [
  'tiktok made me buy it', 'amazon finds', 'aliexpress finds', 'viral gadget', 'must have gadgets', 'home gadgets',
  'kitchen gadgets', 'beauty gadget', 'car gadgets', 'מוצרים מאליאקספרס', 'gadgets aliexpress', 'cosas de aliexpress',
];
const MAX_AGE_SEC = 7 * 86400;

const token = () => execFileSync('security', ['find-generic-password', '-s', 'Shopli - ADMIN_TOKEN (Vercel prod)', '-w'], { encoding: 'utf8' }).trim();

function meta(url) {
  try {
    const e = JSON.parse(execFileSync('yt-dlp', ['--no-update', '-q', '-J', '--skip-download', url], { encoding: 'utf8', maxBuffer: 32 << 20, timeout: 60000 }));
    return e.timestamp && e.view_count ? { url, caption: e.description || e.title || '', views: e.view_count, postedAt: e.timestamp, duration: e.duration, thumb: e.thumbnail } : null;
  } catch (err) {
    console.error(`  skip ${url}: ${String(err.stderr || err.message).split('\n')[0]}`);
    return null;
  }
}

const now = Date.now() / 1000;
const urls = [...new Set(Object.values(searchTikTok(QUERIES, 12)).flat())];
console.error(`${urls.length} videos from ${QUERIES.length} searches`);
const videos = [];
for (const u of urls) {
  const m = meta(u);
  if (m && now - m.postedAt <= MAX_AGE_SEC) videos.push(m);
}
console.error(`${videos.length} posted in the last 7 days`);
// The cover picture shows the product when the caption only says "this belongs in every kitchen".
const coverDir = join(OUT_ROOT, 'tiktok-signals', 'covers');
mkdirSync(coverDir, { recursive: true });
for (const v of videos) {
  const thumb = v.thumb; delete v.thumb;
  if (!thumb || v.views / Math.max((now - v.postedAt) / 86400, 0.5) < 5000) continue;
  try {
    const f = join(coverDir, 'c.jpg');
    writeFileSync(f, Buffer.from(await (await fetch(thumb, { signal: AbortSignal.timeout(20000) })).arrayBuffer()));
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '60', '-Z', '360', f, '--out', f], { stdio: 'ignore' });
    v.cover = readFileSync(f).toString('base64');
  } catch { /* the caption alone still goes */ }
}
const day = new Date().toISOString().slice(0, 10);
mkdirSync(join(OUT_ROOT, 'tiktok-signals'), { recursive: true });
writeFileSync(join(OUT_ROOT, 'tiktok-signals', `${day}.json`), JSON.stringify(videos.map(({ cover, ...v }) => v), null, 1));

const headers = { 'x-admin-token': token(), 'Content-Type': 'application/json' };
const r = await fetch(`${SITE}/api/admin/tiktok-signals${DRY ? '?dry=1' : ''}`, { method: 'POST', headers, body: JSON.stringify({ videos }), signal: AbortSignal.timeout(150000) });
const out = await r.json().catch(() => ({}));
if (!r.ok) { console.error(`tiktok-signals ${r.status}: ${JSON.stringify(out).slice(0, 300)}`); process.exit(1); }
console.log(JSON.stringify({ signals: { received: out.received, rising: out.rising, kept: out.kept, rejected: out.rejected } }));

if (PAGES && !DRY && out.kept?.length) {
  const p = await fetch(`${SITE}/api/cron/trend-pages`, { headers, signal: AbortSignal.timeout(300000) });
  const pages = await p.json().catch(() => ({}));
  const live = (pages.results || []).filter((x) => x.now === 'live' && x.was !== 'live');
  console.log(JSON.stringify({ trendPages: p.status, wentLive: live.map((x) => `${x.region}/${x.slug}`), tried: (pages.results || []).length }));
}
