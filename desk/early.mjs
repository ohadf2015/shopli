#!/usr/bin/env node
// Finds product types that are only starting to appear, and measures the ones already being watched.
// The model proposes and describes; this script opens every source it cites and counts the week's YouTube clips,
// and the site checks the listings, keeps the readings and decides the stage.
// usage: node desk/early.mjs [--dry] [--no-new] [--beats N] [--from BEAT]
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ask, list, obj, quota, site, str } from './lib.mjs';

const arg = (n) => process.argv.includes(n);
const DRY = arg('--dry');
const FROM = arg('--from') ? Number(process.argv[process.argv.indexOf('--from') + 1]) : null;
const MAX_WATCHED = 60;
const MAX_SOURCE_AGE_DAYS = 150;
const LANGS = { en: 'English', he: 'Hebrew', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian' };

const BEATS = [
  'kitchen tools, food prep and drinks at home',
  'beauty devices, hair tools, skincare accessories and self-care at home',
  'desk gear, phone and laptop accessories, small electronics and smart home',
  'toys, fidgets, hobby and craft kits, collectibles and party things',
  'pets, babies, travel accessories, car accessories and outdoor gear',
  'things already spreading in China, Korea or Japan (Douyin, Xiaohongshu, Coupang, Japanese variety shops) and barely known in Europe or the United States',
  'recent trade fairs and crowdfunding: product types whose first cheap versions are just reaching marketplaces',
  'clothing accessories, bags, jewellery and small fashion items',
];

const SOURCES = list(obj({ url: str, says: str }));
const languages = obj(Object.fromEntries(Object.keys(LANGS).map((l) => [l, str])));
const SCHEMA = obj({ finds: list(obj({ term: str, names: languages, what: languages, sources: SOURCES })) });

const prompt = (beat, known, today) => `Today is ${today}. Use web search to find product types that are ONLY STARTING to get attention: first articles, first videos, searches just beginning to rise. Beat: ${beat}.
Find up to 8. Each must be a physical product type under about 60 US dollars that generic makers sell on marketplaces such as AliExpress, safe and legal to sell everywhere (no medicine, weapons, vaping, adult items, or copies of a brand). Not a brand or a model. Skip anything that has been common for a year.
Already known, do not repeat: ${known.join(', ')}.
For each give:
- term: two to four lower-case plain English words a shopper would type (letters only, no brand), the way marketplace listing titles word it.
- sources: two to four page addresses on different sites, published in the last four months, that you opened and that name this product. Never invent an address. Each with "says": the words that page itself uses for the product type, copied exactly, in the page's own language (two or more words, or four or more characters in Chinese, Japanese or Korean). Not a brand or model name.
- names: the product type as shoppers say it in ${Object.values(LANGS).join(', ')}; one to four words, singular, no brand. Hebrew in Hebrew letters only.
- what: one or two plain sentences per language (60 to 220 characters) saying what it does and why people are starting to want it. Written natively in each language, not translated word for word. No digits, no brand or shop names, no promises, nothing about safety or risk, no exclamation marks, no slogans, no "game changer" talk.
If you cannot find two real sources for something, leave it out. Fewer good finds beat eight weak ones.`;

const stem = (w) => w.toLowerCase().replace(/(es|s)$/, '');
export function names(text, term) {
  const have = new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).map(stem));
  return term.split(/\s+/).every((w) => have.has(stem(w)));
}

export function publishedOn(html) {
  const m = /(?:article:published_time|datePublished|date_published)"?\s*(?:content=|:)\s*"(\d{4}-\d{2}-\d{2})/i.exec(html) || /"(\d{4}-\d{2}-\d{2})[^"]*"\s+(?:property|name)="article:published_time"/i.exec(html);
  return m ? m[1] : null;
}

/** The page's own wording for the product: an exact quote that is specific, and in English shares a word with the term. */
export function quoted(text, says, term) {
  const flat = (t) => t.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const q = flat(says || '');
  if (!q || !flat(text).includes(q)) return false;
  if (/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u.test(q)) return q.replace(/\s/g, '').length >= 4;
  const have = q.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return have.length >= 2 && (/[^\p{ASCII}]/u.test(q) || term.split(/\s+/).some((w) => have.map(stem).includes(stem(w))));
}

/** The page when it loads, names the product and is recent; otherwise why it does not count. */
async function openSource({ url, says }, term) {
  try {
    const u = new URL(url);
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/140 Safari/537.36' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return { url, why: `answers ${r.status}` };
    const html = await r.text();
    const text = html.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
    const date = publishedOn(html);
    if (!names(text, term) && !quoted(text, says, term)) return { url, why: `never says "${says || term}"` };
    if (date && Date.now() - Date.parse(date) > MAX_SOURCE_AGE_DAYS * 86400000) return { url, why: `published ${date}, too old` };
    return { url: u.href, site: u.hostname.replace(/^www\./, ''), date };
  } catch { return { url, why: 'does not load' }; }
}

const SECOND = obj({ finds: list(obj({ term: str, sources: SOURCES })) });
const sitesOf = (sources) => new Set(sources.map((s) => s.site)).size;

async function openAll(urls, term) {
  const read = await Promise.all(urls.map((u) => openSource(u, term)));
  return { good: read.filter((s) => s.site), bad: read.filter((s) => s.why) };
}

/** One more search for the finds short of two real sources, told which pages failed and why. */
async function secondLook(finds) {
  const short = finds.filter((f) => sitesOf(f.sources) < 2);
  if (!short.length) return;
  const { finds: again } = ask(`Today is ${new Date().toISOString().slice(0, 10)}. Use web search. Each product type below still needs pages from at least two different sites, published in the last four months, about this product type. For each, give up to five new addresses you opened and read, each with "says": the words that page uses for the product type, copied exactly in the page's own language, not a brand or model name. Return an empty list for any that has no such pages: that means it is not real yet. Never invent an address.
${short.map((f) => `- ${f.term}. Pages that did not count: ${f.bad.map((b) => `${b.url} (${b.why})`).join('; ') || 'none given'}. Already good: ${f.sources.map((s) => s.url).join(', ') || 'none'}.`).join('\n')}`, SECOND);
  for (const f of short) {
    const urls = again.find((a) => a.term.trim().toLowerCase() === f.term)?.sources ?? [];
    f.sources.push(...(await openAll(urls, f.term)).good.filter((s) => !f.sources.some((o) => o.url === s.url)));
  }
}

/** This week's YouTube clips for the term, or null when YouTube did not answer (never "no clips"). */
function weekClips(term) {
  try {
    const out = execFileSync('yt-dlp', ['--no-update', '-q', '--no-warnings', '--flat-playlist', '--playlist-end', '40', '--extractor-args', 'youtubetab:approximate_date',
      '--print', '%(upload_date)s\t%(view_count)s\t%(id)s\t%(title)s', `https://www.youtube.com/results?search_query=${encodeURIComponent(term)}&sp=EgIIAw%253D%253D`], { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
    return out.split('\n').map((l) => l.split('\t')).filter((c) => /^\d{8}$/.test(c[0]) && /^\d+$/.test(c[1]))
      .map(([d, v, id, title]) => ({ uploaded: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, views: Number(v), url: `https://www.youtube.com/watch?v=${id}`, title }));
  } catch (e) {
    console.error(`  youtube "${term}": ${String(e.stderr || e.message).trim().split('\n').pop().slice(0, 160)}`);
    return null;
  }
}

async function post(find) {
  const clips = weekClips(find.term);
  if (!clips) return { term: find.term, status: 'skipped', problems: ['youtube did not answer'] };
  try {
    return await site(`/api/admin/early${DRY ? '?dry=1' : ''}`, { ...find, clips });
  } catch (e) {
    return { term: find.term, status: 'failed', problems: [String(e.message).slice(0, 200)] };
  }
}

const say = (r) => console.log(`${r.status.padEnd(9)} ${r.term}${r.stage ? ` (${r.stage})` : ''}${r.problems?.length ? `: ${r.problems.join('; ')}` : ''}`);

async function main() {
  const { finds } = await site('/api/admin/early');
  const results = [];
  for (const f of finds) { const r = await post({ term: f.term }); say(r); results.push(r); }

  const left = quota().gemini ?? 0;
  const asked = arg('--beats') ? Number(process.argv[process.argv.indexOf('--beats') + 1]) : left >= 60 ? 4 : left >= 30 ? 2 : 0;
  const beats = arg('--no-new') || finds.length >= MAX_WATCHED ? 0 : asked;
  console.log(`agy gemini ${left}% left, ${finds.length} watched, ${beats} beats`);
  const known = new Set(finds.map((f) => f.term));
  const day = Math.floor(Date.now() / 86400000);
  for (let i = 0; i < beats; i++) {
    const beat = BEATS[((FROM ?? day * 4) + i) % BEATS.length];
    console.log(`-- ${beat}`);
    let proposed;
    try { proposed = ask(prompt(beat, [...known], new Date().toISOString().slice(0, 10)), SCHEMA).finds; } catch (e) { console.error(e.message); continue; }
    const fresh = [];
    for (const p of proposed) {
      const term = p.term.trim().toLowerCase();
      if (known.has(term)) continue;
      known.add(term);
      const { good, bad } = await openAll(p.sources, term);
      for (const b of bad) console.log(`  ${term}: ${b.url} ${b.why}`);
      fresh.push({ ...p, term, sources: good, bad });
    }
    try { await secondLook(fresh); } catch (e) { console.error(e.message); }
    for (const { bad, ...find } of fresh) {
      const r = await post(find);
      say(r); results.push(r);
    }
  }
  const failed = results.filter((r) => r.status === 'failed' || r.status === 'skipped').length;
  if (results.length && failed === results.length) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
