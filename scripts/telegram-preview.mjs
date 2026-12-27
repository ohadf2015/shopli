#!/usr/bin/env node
/**
 * Print today's Telegram post without sending it.
 *
 * The cron endpoint has a ?dry=1 mode, but CRON_SECRET is a Vercel *Sensitive*
 * variable — `vercel env pull` returns it empty — so that mode cannot be
 * triggered by hand. Without this script the first time MarkdownV2 parsing
 * meets the real Telegram API would be a live post to a live channel.
 *
 * Reads the compiled output of `npm test` (tsconfig.test.json), so:
 *   npm test && node scripts/telegram-preview.mjs il
 *
 *   npm test && node scripts/telegram-preview.mjs es 3
 *
 * Needs no bot token and sends nothing. For il it chooses and words the posts
 * exactly as the daily job does, which takes DATABASE_URL and the AliExpress
 * keys. The others take their picks from the live site's public API when there
 * is no DATABASE_URL.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// .env.local, as written by `vercel env pull` — values are quoted, and a naive
// parser turns a working credential into an InvalidAppKey mystery.
try {
  for (const line of readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    process.env[m[1]] ||= v;
  }
} catch {
  // No .env.local is fine if the variables are already exported.
}

let getPicks, buildPickPost, getRegion, israelPosts;
try {
  ({ getPicks } = require('../.test-build/lib/picks.js'));
  ({ buildPickPost } = require('../.test-build/lib/telegram.js'));
  ({ israelPosts } = require('../.test-build/lib/channel-posts.js'));
  ({ getRegion } = require('../.test-build/lib/regions.js'));
} catch {
  console.error('Build the TS first:  npm test');
  process.exit(1);
}

const region = process.argv[2] || 'il';
const count = parseInt(process.argv[3], 10) || 4;

const print = (post) =>
  console.log(`[photo] ${post.photo}\n${post.quiz ? `[quiz] ${post.quiz.question}\n${post.quiz.options.map((o, i) => `${i === post.quiz.correct ? '(v)' : '( )'} ${o}`).join('\n')}\n[after a wrong answer] ${post.quiz.explanation}\n` : ''}${post.caption}\n${post.buttons.map((b) => `[${b.text}] ${b.url}`).join('\n')}\n`);

const publicPicks = async () => {
  const res = await fetch(`https://www.tryshopli.com/api/products/picks?region=${region}&limit=12`);
  if (!res.ok) throw new Error(`picks API answered ${res.status}`);
  return (await res.json()).picks;
};
const hasDb = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
let posts;
if (region === 'il') {
  posts = (await israelPosts(new Set(), Math.min(count, 4))).map((p) => p.post);
} else {
  const picks = (hasDb ? await getPicks(region, { limit: 12 }) : await publicPicks()).slice(0, count);
  posts = picks.map((p) => buildPickPost(region, p, {
    currencySymbol: getRegion(region).currencySymbol,
    buyLink: 'https://s.click.aliexpress.com/e/_preview',
  }));
}
if (!posts.length) console.log(`Nothing for ${region}; the cron would post nothing today.`);
posts.forEach(print);
