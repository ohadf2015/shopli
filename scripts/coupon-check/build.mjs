#!/usr/bin/env node
// Round 3: accepted codes -> lib/coupon-checks.json. New products need a Hebrew name and a kind in names.json first.
import { readFileSync, writeFileSync } from 'node:fs';

const DIR = process.env.COUPONS_DIR || `${process.env.HOME}/.cache/shopli/coupons`;
const here = (p) => new URL(p, import.meta.url);
const portal = new Map(JSON.parse(readFileSync(`${DIR}/portal.json`, 'utf8')).map((p) => [String(p.affCommission.itemId), p]));
const names = JSON.parse(readFileSync(here('./names.json'), 'utf8'));
const num = (s) => Number(String(s).replace(/[^\d.]/g, ''));

const out = new Map();
const unnamed = [];
for (const line of readFileSync(`${DIR}/checks.jsonl`, 'utf8').trim().split('\n')) {
  const r = JSON.parse(line);
  const p = portal.get(r.id);
  if (!(r.off >= 3) || !p || p.itemBestCode?.codeId !== r.code) continue;
  const price = num(r.price);
  if (r.off / price < 0.05 || (r.off < 5 && r.off / price < 0.15)) continue;
  if (names[r.id] === null) continue; // left out on purpose: health claims
  if (!names[r.id]) { unnamed.push(`${r.id}  ${p.itemTitle}`); continue; }
  const [title, kind] = names[r.id];
  out.set(r.code, {
    code: r.code, country: 'IL', productId: r.id, title, titleEn: p.itemTitle.slice(0, 110), kind,
    imageUrl: p.itemMainPic.replace(/^\/\//, 'https://').replace(/^http:/, 'https:'),
    price, off: r.off, currency: 'ILS', minSpend: num(p.itemBestCode.codeMinimumSpending),
    stars: Number(p.commentScore) || 0, sold30: Number(p.sales30Day) || 0,
    endsAt: p.itemBestCode.endTime, checkedOn: r.at.slice(0, 10),
  });
}
if (unnamed.length) {
  console.error(`Add a Hebrew name and kind to names.json for:\n${unnamed.join('\n')}`);
  process.exit(1);
}
const list = [...out.values()].sort((a, b) => a.code.localeCompare(b.code));
writeFileSync(here('../../lib/coupon-checks.json'), `${JSON.stringify(list, null, 1)}\n`);
console.log(`${list.length} accepted codes written`);
