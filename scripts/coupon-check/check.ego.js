// Round 2, rerun until it prints "all tried": enters each queued code at AliExpress checkout and records what came off.
// It presses "Buy now", "Enter" and "Apply" only. It never presses "Pay now", so nothing is ordered.
const fs = await import('node:fs');
const DIR = `${process.env.HOME}/.cache/shopli/coupons`;
const OUT = `${DIR}/checks.jsonl`;
const queue = JSON.parse(fs.readFileSync(`${DIR}/queue.json`, 'utf8'));
const past = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
const tried = new Set(past.filter((r) => !r.err || past.filter((x) => x.code === r.code).length > 1).map((r) => r.code));
const NAME = 'shopli-coupons-check';
const task = (await listTaskSpaces()).some((s) => s.name === NAME) ? await useTaskSpace(NAME) : await createTaskSpace(NAME);
const page = task.page('p1');
const started = Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Reads only the price summary; the address on the page is never read or stored.
const summary = () => page.evaluate(() => {
  const t = document.body.innerText;
  const i = t.lastIndexOf('Subtotal');
  return t.slice(i, i + 700).replace(/Promo codes are a[\s\S]*?restrictions\./, '').replace(/\n+/g, ' | ').split('Pay now')[0];
});
const total = (s) => { const m = s.match(/Total \| ₪([\d,.]+)/); return m ? Number(m[1].replace(/,/g, '')) : null; };

let left = 0;
for (const [id, code] of queue) {
  if (tried.has(code)) continue;
  if (Date.now() - started > 480000) { left++; continue; }
  const rec = { id, code, at: new Date().toISOString() };
  try {
    await page.goto(`https://he.aliexpress.com/item/${id}.html`, { timeout: 30000 });
    await page.waitForSelector("loc=role:button[name='Buy now']", { timeout: 12000 });
    Object.assign(rec, await page.evaluate(() => ({ price: (document.body.innerText.match(/₪[\d,.]+/) || [])[0], title: document.title.slice(0, 80) })));
    await page.click("loc=role:button[name='Buy now']");
    await page.waitForFunction(() => document.body && /confirm/.test(location.pathname) && /Promo codes/.test(document.body.innerText), undefined, { timeout: 14000 });
    const at = await page.evaluate(() => {
      const e = [...document.querySelectorAll('*')].filter((x) => !x.children.length && x.textContent.trim() === 'Enter').pop();
      if (!e) return null;
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    if (at) await page.mouse.click(at.x, at.y);
    await page.waitForSelector('loc=css:input[placeholder="Enter"]', { timeout: 8000 });
    await page.fill('loc=css:input[placeholder="Enter"]', code);
    rec.before = await summary();
    await page.click("loc=role:button[name='Apply']");
    for (let k = 0; k < 16; k++) { await sleep(500); rec.after = await summary(); if (rec.after !== rec.before) break; }
    await sleep(800);
    rec.after = await summary();
    const [b, a] = [total(rec.before), total(rec.after)];
    rec.off = a != null && b != null ? Number((b - a).toFixed(2)) : null;
    rec.msg = (rec.after.match(/Apply \| ([^|]{12,160})/) || [])[1] || null;
  } catch (e) { rec.err = String(e).slice(0, 110); }
  fs.appendFileSync(OUT, JSON.stringify(rec) + '\n');
  console.log(code, rec.price || '', rec.off > 0 ? `took off ${rec.off}` : (rec.msg || rec.err || 'no change').slice(0, 90));
}
console.log(left ? `${left} left, run again` : 'all tried');
if (!left) await task.finish({ keep: [] });
