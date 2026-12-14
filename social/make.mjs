#!/usr/bin/env node
// Builds today's Shopli TikTok video from the products /api/tiktok-picks chose (the same ones tryshopli.com/tiktok lists),
// into ~/.cache/shopli-social/out/<date>-drops/. No video on a day with fewer than 3 real drops.
// usage: node social/make.mjs [--picks picks.json] [--music file.mp3]
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { OUT_ROOT } from './paths.mjs';
import { render } from './render.mjs';

const SITE = process.env.SHOPLI_URL || 'https://www.tryshopli.com';
const ddmm = iso => { const [, m, d] = iso.split('-'); return `${+d}.${+m}`; };
const ils = n => `₪${n < 100 ? n.toFixed(2) : Math.round(n)}`;
const SHOT = 2.4, HOOK = 2.4, OUTRO = 2.8;

function timeline(scenes) {
  let t = 0;
  for (const s of scenes) { s.t0 = t; t += s.kind === 'hook' ? HOOK : s.kind === 'outro' ? OUTRO : SHOT; s.t1 = t; }
  return t;
}

async function download(url, file) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!r.ok) return null;
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    return file;
  } catch { return null; }
}

export function dropsSpec({ picks, windowDays }, day) {
  const top = Math.max(...picks.map(p => p.dropPct));
  const scenes = [
    { kind: 'hook', kicker: `${picks.length} מוצרים מאליאקספרס שירדו היום במחיר`, big: `עד ${top}%`, line: 'מתחת למחיר הרגיל שלהם, לפי מחירים שרשמנו כל יום', img: picks[0].img, clip: picks[0].clip },
    ...picks.map(p => ({ kind: 'card', rank: `#${p.position}`, title: p.title, big: ils(p.price), sub: `במקום ${ils(p.usualPrice)} בדרך כלל, ${p.perDay} הזמנות ביום`, img: p.img, clip: p.clip })),
    { kind: 'outro', big: 'tryshopli.com/tiktok', line: 'הקישורים בביו, לפי מספר המוצר', fine: `מחיר רגיל: חציון ${windowDays} הימים האחרונים. נבדק ב-${ddmm(day)}, המחיר יכול להשתנות. קישורי שותפים.` },
  ];
  const caption = [
    `${picks.length} מוצרים מאליאקספרס שהמחיר שלהם היום נמוך מהרגיל (${ddmm(day)}):`,
    ...picks.map(p => `${p.position}. ${p.title}: ${ils(p.price)} במקום ${ils(p.usualPrice)}, ${p.dropPct}% פחות`),
    `"בדרך כלל" הוא החציון של המחירים שרשמנו ב-${windowDays} הימים האחרונים. כל המחירים מתחת לסף הפטור ממע"מ.`,
    'הקישורים בלינק בביו, לפי מספר המוצר.',
    'קישורי שותפים: שופלי מקבלת עמלה על חלק מהקניות.',
    '#אליאקספרס #עליאקספרס #מבצעים #קניותברשת',
  ].join('\n');
  return { kind: 'drops', lang: 'he', dir: 'rtl', fps: 30, scenes, duration: timeline(scenes), caption, data: { day, ids: picks.map(p => p.productId) } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const flag = k => { const i = args.indexOf(k); return i < 0 ? null : resolve(args.splice(i, 2)[1]); };
  const music = flag('--music'), picksFile = flag('--picks');
  const day = new Date().toISOString().slice(0, 10);
  let data;
  if (picksFile) data = JSON.parse(readFileSync(picksFile, 'utf8'));
  else {
    const r = await fetch(`${SITE}/api/tiktok-picks`, { signal: AbortSignal.timeout(60000) });
    data = await r.json();
    if (!r.ok) throw new Error(`tiktok-picks ${r.status}: ${JSON.stringify(data)}`);
  }
  if ((data.picks || []).length < 3) { console.log(JSON.stringify({ skipped: 'fewer than 3 real drops today', picks: data.picks?.length || 0 })); process.exit(0); }
  const dir = join(OUT_ROOT, 'out', `${day}-drops`);
  mkdirSync(dir, { recursive: true });
  for (const p of data.picks) {
    p.img = await download(p.imageUrl, join(dir, `p${p.position}.jpg`));
    p.clip = p.videoUrl ? await download(p.videoUrl, join(dir, `p${p.position}.mp4`)) : null;
    if (!p.img && !p.clip) throw new Error(`no photo for ${p.productId}`);
  }
  const spec = dropsSpec(data, day);
  const lib = join(OUT_ROOT, 'music');
  const tracks = existsSync(lib) ? readdirSync(lib).filter(f => f.endsWith('.mp3')) : [];
  spec.music = music || (tracks.length ? join(lib, tracks[Math.floor(Date.now() / 864e5) % tracks.length]) : null);
  writeFileSync(join(dir, 'spec.json'), JSON.stringify(spec, null, 2));
  writeFileSync(join(dir, 'caption.txt'), spec.caption);
  await render(spec, join(dir, 'video.mp4'));
  console.log(JSON.stringify({ dir, seconds: spec.duration, music: !!spec.music, clips: data.picks.filter(p => p.clip).length }));
}
