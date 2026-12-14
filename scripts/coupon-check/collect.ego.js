// Round 1: every product the affiliate portal lists with a code for Israel -> $DIR/portal.json, and the codes worth trying -> $DIR/queue.json
const fs = await import('node:fs');
const DIR = `${process.env.HOME}/.cache/shopli/coupons`;
fs.mkdirSync(DIR, { recursive: true });
const task = await createTaskSpace('shopli-coupons-collect');
const page = task.page('p1');
await page.goto('https://portals.aliexpress.com/affiportals/web/link_generator.htm', { timeout: 45000 });
const items = new Map();
for (const type of [1, 2]) {
  for (let n = 1; n <= 40; n++) {
    const rows = await page.evaluate(async ([type, n]) => {
      const u = `/material/productRecommend.do?requireCouponCode=y&freeShipping=&shipTo=IL&currency=ILS&language=en&pageSize=12&pageNum=${n}&type=${type}`;
      const j = await fetch(u, { signal: AbortSignal.timeout(9000) }).then((r) => r.json()).catch(() => null);
      return j?.data?.results || [];
    }, [type, n]);
    if (!rows.length) break;
    for (const p of rows) items.set(String(p.affCommission.itemId), p);
  }
}
if (!items.size) throw new Error('The portal returned nothing: is this browser signed in to portals.aliexpress.com?');
fs.writeFileSync(`${DIR}/portal.json`, JSON.stringify([...items.values()]));

const num = (s) => Number(String(s).replace(/[^\d.]/g, ''));
const soon = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
const best = new Map();
for (const [id, p] of items) {
  const c = p.itemBestCode;
  if (!c?.codeId) continue;
  const price = num(p.itemPriceDiscountMin), off = num(c.codeValue), min = num(c.codeMinimumSpending), sold = Number(p.sales30Day) || 0;
  const usable = c.endTime.slice(0, 10) >= soon && Number(c.codeQuantity) >= 50 && Number(p.commentScore) >= 4.4 && sold >= 10 && price >= min * 1.05 && off / price >= 0.05 && off >= 5;
  if (!usable) continue;
  const score = (off / price) * Math.min(sold, 500) ** 0.25;
  if (!best.has(c.codeId) || best.get(c.codeId).score < score) best.set(c.codeId, { id, code: c.codeId, off, score });
}
const queue = [...best.values()].sort((a, b) => b.off - a.off).slice(0, 90).map((b) => [b.id, b.code]);
fs.writeFileSync(`${DIR}/queue.json`, JSON.stringify(queue));
fs.rmSync(`${DIR}/checks.jsonl`, { force: true });
console.log(`${items.size} products with a code, ${queue.length} codes to try`);
await task.finish({ keep: [] });
