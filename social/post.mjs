#!/usr/bin/env node
// Uploads the newest rendered video through TikTok Studio in Ego Browser, only when the signed-in account is Shopli's.
// Posts as "Only me" until ~/.cache/shopli-social/post-public exists.
// usage: node social/post.mjs [video-dir]
// The expected handle lives in <cache>/handle (one line, no @). Ego has one TikTok session for every channel, so
// a run signed in as another account stops instead of posting there.
// exit 0 posted, 3 not signed in or no handle file, 4 upload page changed, 5 signed in as another account
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT_ROOT } from './paths.mjs';

const outDir = join(OUT_ROOT, 'out');
const dir = process.argv[2] || join(outDir, readdirSync(outDir).filter(d => existsSync(join(outDir, d, 'video.mp4')) && !existsSync(join(outDir, d, 'posted.json'))).sort().at(-1) || '');
if (!existsSync(join(dir, 'video.mp4'))) { console.error('nothing new to post'); process.exit(0); }
const isPublic = existsSync(join(OUT_ROOT, 'post-public'));
const needsAiLabel = existsSync(join(dir, 'ai-generated'));
const caption = readFileSync(join(dir, 'caption.txt'), 'utf8');
const shot = join(dir, 'post.png');
const handleFile = join(OUT_ROOT, 'handle');
const handle = existsSync(handleFile) ? readFileSync(handleFile, 'utf8').trim().replace(/^@/, '').toLowerCase() : '';
if (!handle) { console.log(JSON.stringify({ dir, status: 3, reason: `no ${handleFile}` })); process.exit(3); }

const script = `
const task = await createTaskSpace(${JSON.stringify(`shopli-tiktok-post-${Date.now()}`)});
const page = task.page("p1");
await page.cdp("Page.addScriptToEvaluateOnNewDocument",{source:"try{Notification.requestPermission=()=>Promise.resolve('denied');Object.defineProperty(Notification,'permission',{get:()=>'denied'});navigator.geolocation.getCurrentPosition=(s,e)=>e&&e({code:1});}catch(e){}"});
const out = (o) => console.log("POST_JSON " + JSON.stringify(o));
const snap = async () => { await page.waitForLoadState().catch(() => {}); await page.screenshot({ path: ${JSON.stringify(shot)} }).catch(() => {}); };
await page.goto("https://www.tiktok.com/foryou");
await page.waitForFunction(() => document.querySelector('[data-e2e=nav-profile] a, a[data-e2e=nav-profile]') || document.querySelector('a[href^="/@"]'), undefined, { timeout: 30000 }).catch(() => {});
const me = await page.evaluate(() => { const a = document.querySelector('a[data-e2e=nav-profile], [data-e2e=nav-profile] a'); const h = a && a.getAttribute('href'); return h && h.startsWith('/@') ? h.slice(2).split(/[?/]/)[0].toLowerCase() : null; });
const wrong = me && me !== ${JSON.stringify(handle)};
if (!wrong) await page.goto("https://www.tiktok.com/tiktokstudio/upload");
await page.waitForFunction(() => document.querySelector('input[type=file]') || /log in|התחבר/i.test(location.href + document.body.innerText.slice(0, 400)), undefined, { timeout: 30000 }).catch(() => {});
if (wrong) {
  await snap(); out({ status: 5, signedInAs: me }); await task.finish({ keep: [] });
} else if (!(await page.evaluate(() => !!document.querySelector('input[type=file]')))) {
  await snap(); out({ status: 3 }); await task.finish({ keep: [] });
} else if (!me) {
  await snap(); out({ status: 4, reason: "signed-in account not readable" }); await task.finish({ keep: [] });
} else {
  await page.setInputFiles("input[type=file]", [${JSON.stringify(join(dir, 'video.mp4'))}]);
  await page.waitForSelector('[contenteditable=true]', { timeout: 120000 });
  await page.click('[contenteditable=true]');
  await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.press("Backspace");
  await page.keyboard.insertText(${JSON.stringify(caption)});
  const setVisibility = await page.evaluate((pub) => {
    const want = pub ? /^(everyone|כולם|public)/i : /^(only me|רק אני|private)/i;
    const opt = [...document.querySelectorAll('[role=option],[role=radio],label,div')].find(e => e.children.length < 3 && want.test(e.textContent.trim()));
    if (!opt) return false; opt.click(); return true;
  }, ${isPublic});
  // Post only when the visibility control shows the wanted value; TikTok defaults to Everyone.
  const shown = await page.evaluate((pub) => {
    const want = pub ? /^(everyone|כולם|public)/i : /^(only me|רק אני|private)/i;
    return [...document.querySelectorAll('[role=combobox],button,[aria-haspopup]')].some(e => e.offsetParent && want.test(e.textContent.trim()));
  }, ${isPublic});
  await page.evaluate(() => { const more = [...document.querySelectorAll('button,div[role=button],span')].find(e => e.children.length < 2 && /^(show more|more options|אפשרויות נוספות|הצג עוד)$/i.test(e.textContent.trim())); if (more) more.click(); });
  const aiLabel = await page.evaluate(() => {
    const row = [...document.querySelectorAll('div,label')].find(e => /AI-generated content|תוכן שנוצר באמצעות AI/i.test(e.textContent) && e.querySelector('[role=switch],input[type=checkbox]'));
    const sw = row && row.querySelector('[role=switch],input[type=checkbox]');
    if (!sw) return false; if (sw.getAttribute('aria-checked') !== 'true' && !sw.checked) sw.click(); return true;
  });
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => /^(post|פרסום|פרסם)$/i.test(b.textContent.trim()) && !b.disabled), undefined, { timeout: 300000 });
  await snap();
  if (!setVisibility || !shown) { out({ status: 4, reason: setVisibility ? "visibility not confirmed" : "visibility control not found" }); }
  else if (${needsAiLabel} && !aiLabel) { out({ status: 4, reason: "AI-generated label not found; an AI clip is not posted without it" }); }
  else {
    await page.evaluate(() => [...document.querySelectorAll('button')].find(b => /^(post|פרסום|פרסם)$/i.test(b.textContent.trim())).click());
    await page.waitForURL(/tiktokstudio\\/content|manage/, { timeout: 120000 }).catch(() => {});
    out({ status: 0, url: await page.url(), aiLabel, public: ${isPublic} });
  }
  await task.finish({ keep: [] });
}
`;
const r = spawnSync('ego-browser', ['nodejs'], { input: script, encoding: 'utf8', maxBuffer: 16 << 20, timeout: 900000 });
const line = `${r.stdout}\n${r.stderr}`.split('\n').find(l => l.startsWith('POST_JSON '));
if (!line) { console.error(`ego run failed:\n${r.stdout}\n${r.stderr}`.slice(-1500)); process.exit(4); }
const res = JSON.parse(line.slice(10));
if (res.status === 0) writeFileSync(join(dir, 'posted.json'), JSON.stringify({ ...res, at: new Date().toISOString() }, null, 2));
console.log(JSON.stringify({ dir, ...res, screenshot: shot }));
process.exit(res.status);
