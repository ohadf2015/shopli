#!/usr/bin/env node
// One 15-second clip a day for a trend page that just went live: the rising TikTok video that put its product on
// the radar gives the structure (frames and cut timing go to /api/admin/video-prompt, which writes the prompt),
// and Seedance 2.0 on Higgsfield renders it from a product photo. AliExpress photos are refused (ai-image-guard.mjs),
// so a page is filmed only when its listing has a photo from somewhere else.
// The source video is measured, never reused, and deleted once measured. Output: out/<date>-trend-<region>-<slug>/.
// usage: node social/trend-video.mjs [--region il] [--slug x] [--prompt-only]
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertAiImageAllowed } from './ai-image-guard.mjs';
import { OUT_ROOT } from './paths.mjs';

const SITE = process.env.SHOPLI_URL || 'https://www.tryshopli.com';
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const PROMPT_ONLY = args.includes('--prompt-only');
const FRAMES = 6;
/** Longer sources are compilations, not one format to follow. */
const MAX_SOURCE_SEC = 60;
/** Higgsfield credits below which no clip is rendered, so other work keeps its budget. */
const MIN_CREDITS = 300;

const run = (cmd, a, o = {}) => {
  try { return execFileSync(cmd, a, { encoding: 'utf8', maxBuffer: 64 << 20, ...o }); }
  catch (e) { throw new Error(`${cmd} failed: ${e.stderr || e.stdout || e.message}`.slice(0, 1500)); }
};
// A clip costs about 67 credits; until the Shopli TikTok handle is set, post.mjs could never post it.
if (!existsSync(join(OUT_ROOT, 'handle'))) { console.log(JSON.stringify({ status: 'skipped', reason: `no ${join(OUT_ROOT, 'handle')}: no account to post to` })); process.exit(0); }
const headers = { 'x-admin-token': run('security', ['find-generic-password', '-s', 'Shopli - ADMIN_TOKEN (Vercel prod)', '-w']).trim(), 'Content-Type': 'application/json' };
const outDir = join(OUT_ROOT, 'out');
mkdirSync(outDir, { recursive: true });
const done = new Set(readdirSync(outDir).filter((d) => d.includes('-trend-')).map((d) => d.replace(/^\d{4}-\d{2}-\d{2}-trend-/, '')));

const monitor = await (await fetch(`${SITE}/api/admin/trend-monitor`, { headers, signal: AbortSignal.timeout(60000) })).json();
const sourceFor = new Map(monitor.rising.map((r) => [r.keyword, r.url]));
const candidates = monitor.live
  .filter((p) => (!opt('--region') || p.region === opt('--region')) && (!opt('--slug') || p.slug === opt('--slug')))
  .filter((p) => sourceFor.has(p.topic) && !done.has(`${p.region}-${p.slug}`))
  .sort((a, b) => (b.region === 'il') - (a.region === 'il') || b.liveOn.localeCompare(a.liveOn));
const sourceSec = (url) => { try { return JSON.parse(run('yt-dlp', ['--no-update', '-q', '-J', '--skip-download', url])).duration || 0; } catch { return 0; } };
const page = candidates.find((p) => { const d = sourceSec(sourceFor.get(p.topic)); return d > 0 && d <= MAX_SOURCE_SEC; });
if (!page) { console.log(JSON.stringify({ status: 'skipped', reason: `no live trend page with a rising TikTok source under ${MAX_SOURCE_SEC}s left to film` })); process.exit(0); }

const html = await (await fetch(`${SITE}/${page.region}/trend/${page.slug}`, { signal: AbortSignal.timeout(60000) })).text();
const props = JSON.parse(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1] || '{}')?.props?.pageProps;
const body = props?.body;
const top = body?.listings?.find((l) => l.id === body.topPickId) || body?.listings?.[0];
if (!top?.imageUrl) { console.log(JSON.stringify({ status: 'skipped', reason: `no listing photo on ${page.region}/${page.slug}` })); process.exit(0); }
try { assertAiImageAllowed(top.imageUrl); } catch (e) { console.error(e.message); process.exit(1); }

const day = new Date().toISOString().slice(0, 10);
const dir = join(outDir, `${day}-trend-${page.region}-${page.slug}`);
const tmp = join(dir, 'source-tmp');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

// Measure the source: length, cut times, evenly spaced frames. Then delete it.
const src = sourceFor.get(page.topic);
run('yt-dlp', ['--no-update', '-q', '-o', join(tmp, 'v.%(ext)s'), src]);
const v = join(tmp, readdirSync(tmp).find((f) => f.startsWith('v.')) || 'v.mp4');
const duration = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v]).trim()) || 0;
if (!duration) { rmSync(dir, { recursive: true, force: true }); console.error(`could not read ${src}`); process.exit(1); }
const sc = spawnSync('ffmpeg', ['-hide_banner', '-i', v, '-vf', "select='gt(scene,0.3)',showinfo", '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 }).stderr;
const cuts = [...String(sc).matchAll(/pts_time:([\d.]+)/g)].map((m) => +(+m[1]).toFixed(1));
const frames = [];
for (let i = 0; i < FRAMES; i++) {
  const f = join(tmp, `f${i}.jpg`);
  run('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(((i + 0.5) * duration) / FRAMES), '-i', v, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', f]);
  if (existsSync(f)) frames.push(readFileSync(f).toString('base64'));
}
rmSync(tmp, { recursive: true, force: true });

const pr = await fetch(`${SITE}/api/admin/video-prompt`, {
  method: 'POST', headers, signal: AbortSignal.timeout(100000),
  body: JSON.stringify({ frames, shape: { duration, cuts, hook: '' }, product: { title: top.title, region: page.region } }),
});
const prompt = await pr.json().catch(() => ({}));
if (!pr.ok || !prompt.prompt) { console.error(`video-prompt ${pr.status}: ${JSON.stringify(prompt).slice(0, 300)}`); process.exit(1); }
const link = `${SITE.replace(/^https?:\/\//, '')}/${page.region}/trend/${page.slug}`;
writeFileSync(join(dir, 'prompt.json'), JSON.stringify({ page: `${page.region}/${page.slug}`, source: src, duration, cuts, product: top.title, ...prompt }, null, 2));
if (PROMPT_ONLY) { console.log(JSON.stringify({ status: 'prompt', dir, chars: prompt.prompt.length })); process.exit(0); }

const credits = JSON.parse(run('higgsfield', ['account', 'status', '--json'])).credits;
if (!(credits >= MIN_CREDITS)) { console.log(JSON.stringify({ status: 'skipped', reason: `Higgsfield credits ${credits} under ${MIN_CREDITS}` })); process.exit(0); }
const img = join(dir, 'product.jpg');
writeFileSync(img, Buffer.from(await (await fetch(top.imageUrl, { signal: AbortSignal.timeout(30000) })).arrayBuffer()));
const job = run('higgsfield', ['generate', 'create', 'seedance_2_0', '--prompt', prompt.prompt, '--image', img,
  '--duration', '15', '--resolution', '720p', '--aspect_ratio', '9:16', '--wait', '--wait-timeout', '20m', '--json'], { timeout: 25 * 60000 });
const url = /https:\/\/[^"\s]+\.mp4/.exec(job)?.[0];
if (!url) { console.error(`no video in the Higgsfield answer: ${job.slice(0, 400)}`); process.exit(1); }
writeFileSync(join(dir, 'video.mp4'), Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(120000) })).arrayBuffer()));
writeFileSync(join(dir, 'ai-generated'), 'Seedance 2.0 via Higgsfield\n');
const he = page.region === 'il';
writeFileSync(join(dir, 'caption.txt'), he
  ? `${body.name}: ההשוואה המלאה של המחירים ב-${link}\nהסרטון נוצר בבינה מלאכותית לפי תמונת המוצר.\n#אליאקספרס #מציאות`
  : `${body.name}: prices compared at ${link}\nAI-generated video based on the product photo.\n#aliexpress #tiktokmademebuyit`);
console.log(JSON.stringify({ status: 'rendered', dir, page: `${page.region}/${page.slug}`, credits }));
