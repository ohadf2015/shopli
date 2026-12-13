#!/usr/bin/env node
// Renders a video spec (see make.mjs) to a 1080x1920 mp4: HTML with seek(t), one screenshot per frame, ffmpeg.
// A scene shows its product photo, or the seller's clip when make.mjs downloaded one.
// usage: node social/render.mjs spec.json out.mp4
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const LOGO = readFileSync(resolve(HERE, '../public/logo.svg'), 'utf8');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const media = s => s.clip
  ? `<video src="${pathToFileURL(s.clip).href}" muted playsinline preload="auto"></video>`
  : s.img ? `<img src="${pathToFileURL(s.img).href}">` : '';

function sceneHtml(s, i) {
  if (s.kind === 'hook') return `
  <section class="sc hook" data-i="${i}">
    <div class="kicker up">${esc(s.kicker)}</div>
    <div class="poster big">${media(s)}</div>
    <div class="huge up">${esc(s.big)}</div>
    <div class="line up">${esc(s.line)}</div>
  </section>`;
  if (s.kind === 'card') return `
  <section class="sc card" data-i="${i}">
    <div class="rank">${esc(s.rank)}</div>
    <div class="poster">${media(s)}</div>
    <div class="title up">${esc(s.title)}</div>
    <div class="price up"><span>${esc(s.big)}</span></div>
    <div class="meta up">${esc(s.sub)}</div>
  </section>`;
  return `
  <section class="sc outro" data-i="${i}">
    <div class="mark">${LOGO}</div>
    <div class="huge up">${esc(s.big)}</div>
    <div class="line up">${esc(s.line)}</div>
    <div class="fine up">${esc(s.fine)}</div>
  </section>`;
}

function html(spec) {
  return `<!doctype html><html lang="${spec.lang}" dir="${spec.dir}"><head><meta charset="utf-8"><style>
@font-face{font-family:R;src:url("file:///System/Library/Fonts/SFHebrewRounded.ttf")}
*{box-sizing:border-box;margin:0}
html,body{width:1080px;height:1920px;overflow:hidden;background:#141414;font-family:R,system-ui,sans-serif;color:#fff}
.sc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;padding:170px 60px 260px;opacity:0;text-align:center}
.poster{width:880px;height:880px;border-radius:56px;overflow:hidden;box-shadow:0 40px 90px rgb(0 0 0/.5);flex:none;background:#fff}
.poster.big{width:940px;height:940px}
.poster img,.poster video{width:100%;height:100%;object-fit:cover;transform-origin:50% 55%}
.kicker{font-size:72px;font-weight:800;text-wrap:balance;line-height:1.15;max-width:940px}
.huge{font-size:180px;font-weight:800;line-height:1;color:#141414;letter-spacing:-2px}
.hook .huge{background:#F97316;padding:10px 50px 20px;border-radius:40px;margin-top:-120px;box-shadow:0 20px 50px rgb(0 0 0/.35)}
.line{font-size:56px;text-wrap:balance;font-weight:600;opacity:.92;max-width:920px;line-height:1.2}
.rank{position:absolute;top:110px;inset-inline-start:80px;font-size:96px;font-weight:800;color:#F97316}
.title{font-size:84px;font-weight:800;line-height:1.1;text-wrap:balance;max-width:960px}
.price span{display:inline-block;font-size:140px;font-weight:800;background:#F97316;color:#141414;border-radius:36px;padding:0 44px 14px;line-height:1.1}
.meta{font-size:54px;opacity:.9;text-wrap:balance;max-width:940px}
.mark svg{width:300px;height:300px}
.outro .huge{font-size:104px;color:#fff}
.fine{font-size:40px;text-wrap:balance;opacity:.75;max-width:920px;line-height:1.3}
</style></head><body>${spec.scenes.map(sceneHtml).join('')}
<script>
const S=${JSON.stringify(spec.scenes.map(s => [s.t0, s.t1]))};
const ease=x=>1-Math.pow(1-Math.min(Math.max(x,0),1),3);
const seeked=v=>new Promise(r=>{v.addEventListener('seeked',r,{once:true});setTimeout(r,2000);});
window.seek=async t=>{const waits=[];document.querySelectorAll('.sc').forEach((el,i)=>{const[a,b]=S[i];const on=t>=a&&t<b;el.style.opacity=on?1:0;if(!on)return;const l=t-a,d=b-a;
 const m=el.querySelector('.poster img,.poster video');if(m)m.style.transform='scale('+(1.12-0.05*ease(l/0.35)-0.05*(l/d))+')';
 const v=el.querySelector('video');if(v&&v.duration){v.currentTime=Math.min(l,v.duration-0.05);waits.push(seeked(v));}
 el.querySelectorAll('.up').forEach((u,k)=>{const p=i===0&&k<2?1:ease((l-0.08*k)/0.3);u.style.transform='translateY('+(40*(1-p))+'px)';u.style.opacity=p;});
 const pr=el.querySelector('.price span');if(pr)pr.style.transform='scale('+(0.85+0.15*ease((l-0.15)/0.25))+')';});
 await Promise.all(waits);};
</script></body></html>`;
}

export async function render(spec, out) {
  const page = join(dirname(out), 'frame.html');
  writeFileSync(page, html(spec));
  const fps = spec.fps || 30, total = Math.round(spec.duration * fps);
  const args = ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-'];
  if (spec.music) args.push('-i', spec.music);
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps));
  if (spec.music) args.push('-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '160k',
    '-af', `afade=t=out:st=${(spec.duration - 1).toFixed(2)}:d=1`, '-shortest');
  args.push('-movflags', '+faststart', out);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'pipe'] });
  let ffErr = ''; ff.stderr.on('data', d => { ffErr += d; });
  const done = new Promise((res, rej) => ff.on('close', c => c ? rej(new Error(`ffmpeg exit ${c}: ${ffErr}`)) : res()));

  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.goto(pathToFileURL(page).href);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth)
      && [...document.querySelectorAll('video')].every(v => v.readyState >= 2), undefined, { timeout: 30000 });
    for (let f = 0; f < total; f++) {
      await p.evaluate(t => window.seek(t), f / fps);
      const buf = await p.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    }
  } finally { await browser.close(); ff.stdin.end(); }
  await done;
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [specPath, out] = process.argv.slice(2);
  await render(JSON.parse(readFileSync(specPath, 'utf8')), resolve(out));
  console.log(out);
}
