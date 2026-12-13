#!/usr/bin/env node
// Measures what is working for Hebrew AliExpress-finds videos right now: views per day, length, cut rhythm, hook line.
// Keeps the numbers and the words, never the footage.
// usage: node social/research.mjs [--days 30] [--max-sec 40] [--top 8]   (videos come from Hebrew TikTok searches, trends.mjs)
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT_ROOT } from './paths.mjs';
import { searchTikTok } from './trends.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : Number(args.splice(i, 2)[1]); };
const DAYS = opt('--days', 21), MAX_SEC = opt('--max-sec', 35), TOP = opt('--top', 8);
const SEARCH = true;
const handles = [];

const run = (cmd, a, o = {}) => {
  try { return execFileSync(cmd, a, { encoding: 'utf8', maxBuffer: 64 << 20, ...o }); }
  catch (e) { throw new Error(`${cmd} failed: ${e.stderr || e.stdout || e.message}`.slice(0, 2000)); }
};

const now = Date.now() / 1000;
const pool = [];
for (const h of handles) {
  let list;
  try { list = JSON.parse(run('yt-dlp', ['--no-update', '-q', '--flat-playlist', '-J', '--playlist-end', '40', `https://www.tiktok.com/@${h}`])); }
  catch (e) { console.error(`@${h}: ${e.message.split('\n')[0]}`); continue; }
  for (const e of list.entries || []) {
    if (!e?.timestamp || !e.view_count) continue;
    const ageDays = Math.max((now - e.timestamp) / 86400, 0.5);
    if (ageDays > DAYS || (e.duration && e.duration > MAX_SEC)) continue;
    pool.push({ handle: h, url: e.url || `https://www.tiktok.com/@${h}/video/${e.id}`, id: e.id, views: e.view_count, likes: e.like_count ?? 0,
      duration: e.duration, ageDays: +ageDays.toFixed(1), viewsPerDay: Math.round(e.view_count / ageDays), caption: e.title || '' });
  }
}
if (SEARCH) {
  const urls = [...new Set(Object.values(searchTikTok()).flat())];
  console.error(`${urls.length} videos from TikTok search`);
  for (const url of urls) {
    let e;
    try { e = JSON.parse(run('yt-dlp', ['--no-update', '-q', '-J', '--skip-download', url])); } catch (err) { console.error(`  skip ${url}: ${err.message.split('\n')[0]}`); continue; }
    if (!e.timestamp || !e.view_count) continue;
    const ageDays = Math.max((now - e.timestamp) / 86400, 0.5);
    if (ageDays > DAYS || (e.duration && e.duration > MAX_SEC)) continue;
    pool.push({ handle: e.uploader || e.channel, url, id: e.id, views: e.view_count, likes: e.like_count ?? 0,
      duration: e.duration, ageDays: +ageDays.toFixed(1), viewsPerDay: Math.round(e.view_count / ageDays), caption: e.description || e.title || '' });
  }
}
pool.sort((a, b) => b.viewsPerDay - a.viewsPerDay);
const picks = pool.slice(0, TOP);
console.error(`${pool.length} recent short videos; measuring top ${picks.length}`);

const tmp = join(OUT_ROOT, 'research-tmp');
const bank = [];
for (const p of picks) {
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  try {
    run('yt-dlp', ['--no-update', '-q', '-o', join(tmp, 'v.%(ext)s'), p.url]);
    const v = join(tmp, 'v.mp4');
    if (!existsSync(v)) throw new Error('no mp4');
    const sc = spawnSync('ffmpeg', ['-hide_banner', '-i', v, '-vf', "select='gt(scene,0.3)',showinfo", '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 << 20 }).stderr;
    const cuts = [...String(sc).matchAll(/pts_time:([\d.]+)/g)].map(m => +(+m[1]).toFixed(2));
    run('ffmpeg', ['-loglevel', 'error', '-y', '-i', v, '-ac', '1', '-ar', '16000', join(tmp, 'a.wav')]);
    const tr = JSON.parse(run('uv', ['run', '-q', '--with', 'mlx-whisper', 'python', '-c',
      `import mlx_whisper,json;r=mlx_whisper.transcribe('${join(tmp, 'a.wav')}',path_or_hf_repo='mlx-community/whisper-large-v3-turbo');print(json.dumps([[round(s['start'],1),s['text'].strip()] for s in r['segments']]))`]).trim().split('\n').pop());
    const dur = p.duration || cuts.at(-1) || 0;
    bank.push({ ...p, cuts: cuts.length, secPerShot: +(dur / (cuts.length + 1)).toFixed(1),
      hook: tr.filter(([t]) => t < 3).map(([, s]) => s).join(' ') || '(no speech in first 3s)', transcript: tr });
    console.error(`  ${p.viewsPerDay}/day @${p.handle} ${dur}s, ${cuts.length} cuts`);
  } catch (e) { console.error(`  skip ${p.url}: ${e.message.split('\n')[0]}`); }
}
rmSync(tmp, { recursive: true, force: true });

const out = join(OUT_ROOT, SEARCH ? 'format-bank-he.json' : 'format-bank.json');
writeFileSync(out, JSON.stringify({ measuredAt: new Date().toISOString(), days: DAYS, maxSec: MAX_SEC, videos: bank }, null, 2));
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
if (bank.length) console.log(JSON.stringify({ saved: out, videos: bank.length, medianSec: med(bank.map(b => b.duration)), medianSecPerShot: med(bank.map(b => b.secPerShot)) }));
else { console.error('no videos measured'); process.exit(1); }
