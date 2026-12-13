// Finds what Israelis watch about AliExpress on TikTok right now: Hebrew searches in Ego Browser (works signed out),
// returning video URLs for research.mjs to measure.
import { spawnSync } from 'node:child_process';

export const QUERIES = ['אליאקספרס', 'מוצרים מאליאקספרס', 'עלי אקספרס שווה', 'מציאות מאליאקספרס', 'גאדג\'טים מאליאקספרס'];

export function searchTikTok(queries = QUERIES, perQuery = 12) {
  const script = `
const task = await createTaskSpace(${JSON.stringify(`shopli-trends-search-${Date.now()}`)});
const page = task.page("p1");
await page.cdp("Page.addScriptToEvaluateOnNewDocument",{source:"try{Notification.requestPermission=()=>Promise.resolve('denied');Object.defineProperty(Notification,'permission',{get:()=>'denied'});navigator.geolocation.getCurrentPosition=(s,e)=>e&&e({code:1});}catch(e){}"});
const out = {};
for (const q of ${JSON.stringify(queries)}) {
  await page.goto("https://www.tiktok.com/search/video?q=" + encodeURIComponent(q));
  await page.waitForFunction(() => document.querySelectorAll('a[href*="/video/"]').length > 3, undefined, { timeout: 20000 }).catch(() => {});
  out[q] = await page.evaluate(n => [...new Set([...document.querySelectorAll('a[href*="/video/"]')].map(a => a.href.split('?')[0]))].slice(0, n), ${perQuery});
}
await task.finish({ keep: [] });
console.log("TRENDS_JSON " + JSON.stringify(out));
`;
  const r = spawnSync('ego-browser', ['nodejs'], { input: script, encoding: 'utf8', maxBuffer: 16 << 20, timeout: 300000 });
  const res = `${r.stdout}\n${r.stderr}`;
  const line = res.split('\n').find(l => l.startsWith('TRENDS_JSON '));
  if (!line) throw new Error(`ego search returned no result: ${res.slice(-800)}`);
  return JSON.parse(line.slice(12));
}
