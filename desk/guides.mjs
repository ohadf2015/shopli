#!/usr/bin/env node
// Writes the site's next buying guides from the facts it measured. The site picks the topic and runs the publishing gate;
// one model writes, another family reads it against the facts, and every gate problem goes back to the writer.
// usage: node desk/guides.mjs [--dry] [--max N] [--redo slug]
import { ask, CRITIC, list, obj, quota, site, str } from './lib.mjs';

const DRY = process.argv.includes('--dry');
const MAX = process.argv.includes('--max') ? Number(process.argv[process.argv.indexOf('--max') + 1]) : 2;
const REDO = process.argv.includes('--redo') ? process.argv[process.argv.indexOf('--redo') + 1] : '';
const TRIES = 3;

const theme = list(obj({ text: str, reviewIds: list(str) }));
const DRAFT = obj({
  slug: str, title: str, metaDesc: str, intro: str,
  sections: list(obj({ heading: str, body: str })),
  faq: list(obj({ q: str, a: str })),
  keywords: list(str), specLabels: list(str),
  picks: list(obj({ productId: str, label: str, badge: str, verdict: str, specs: list(str), praise: theme, complaints: theme, quote: obj({ reviewId: str, text: str }) }, ['productId', 'label', 'badge', 'verdict', 'specs', 'praise', 'complaints'])),
});
const NOTES = obj({ problems: list(str) });

const STYLE = `How it should read:
- Like a friend who looked at the listings and the reviews and tells you which one to get and what to watch for. Concrete: name the listing, the price, the complaint.
- The title says what the shopper gets, under 75 characters. The meta description is 90 to 160 characters. The intro is at least 260 characters and gives the pick in its first sentence.
- No "X is not Y, it is Z", no rhetorical questions, no slogans, no groups of three for rhythm, no closing paragraph that sums everything up, no dashes as pauses.
- If the reviews disagree or are few, say so. Use last month's prices when they show a shopper should wait or buy.
- A buyer quote is copied character by character from one sample review, in its own language, or left out.
- Every number must be in the facts exactly. Do no arithmetic of your own.
- Specs come from the listing titles only. Write "not stated" in the article's language when a title does not say.`;

const write = (job, extra = '') => ask(`${job.system}\n\n${STYLE}\n\nDo not use any tools or the web. Facts:\n${job.user}${extra}`, DRAFT);
const revise = (job, draft, problems) => write(job, `\n\nYour previous draft:\n${JSON.stringify(draft)}\n\nFix every one of these problems and keep the rest:\n- ${problems.join('\n- ')}`);

const critique = (job, draft) => ask(`You edit buying guides. Compare this draft with the facts it was written from. List only real problems, each naming the exact words and the fix: a claim the facts do not support, a theme its cited reviews do not raise, a pick the numbers argue against, a missing safety note, advice to use something that heats or charges while asleep or unattended, a number given the wrong unit or period, a sentence that reads like AI or like a translation in the article's language. At most 8. Return an empty list when it is good. Do not use any tools.\n\nFacts:\n${job.user}\n\nDraft:\n${JSON.stringify(draft)}`, NOTES, (quota().claude ?? 0) >= 40 ? CRITIC : 'gemini-4-carbon-high').problems;

const send = (job, draft, opts = {}) => site(`/api/admin/trend-desk${opts.dry ? '?dry=1' : ''}`, { topic: job.topic, facts: job.facts, slug: job.slug, draft, last: opts.last });

/** A draft that passes the gate, or the last one with its problems. */
async function passing(job, draft) {
  let problems = [];
  for (let i = 0; i < TRIES; i++) {
    problems = (await send(job, draft, { dry: true })).problems;
    if (!problems.length) return { draft, problems };
    console.log(`  gate: ${problems.join('; ')}`);
    if (i < TRIES - 1) draft = revise(job, draft, problems);
  }
  return { draft, problems };
}

if ((quota().gemini ?? 0) < 15) { console.log('agy signed out or under 15% left, nothing written'); process.exit(0); }
for (let n = 0; n < (REDO ? 1 : MAX); n++) {
  const { job } = await site(`/api/admin/trend-desk${REDO ? `?slug=${REDO}` : ''}`);
  if (!job) { console.log('no guide due'); break; }
  console.log(`${job.region} "${job.topic}"${job.slug ? ` refresh ${job.slug}` : ''}: ${job.why.join(', ')}`);
  let best = await passing(job, write(job));
  if (!best.problems.length) {
    const notes = critique(job, best.draft);
    console.log(`  editor: ${notes.length ? notes.join(' | ') : 'no notes'}`);
    if (notes.length) {
      const edited = await passing(job, revise(job, best.draft, notes));
      if (!edited.problems.length) best = edited;
    }
  }
  if (DRY) { console.log(JSON.stringify(best, null, 1)); break; }
  const out = await send(job, best.draft, { last: true });
  console.log(`  ${out.status} ${out.url || out.problems.join('; ')}`);
}
