import { SITE_URL, SITE_NAME, SITE_TAGLINE } from './seo';
import { getAllCollections } from './collections';
import { blogPosts, shownPost, type BlogPost } from './blog';
import { comparisonServes, comparisons } from './comparisons';

const en = (obj: any): string => obj?.en || Object.values(obj || {})[0] || '';

/**
 * llms-full.txt: the text of every guide, comparison and collection in one
 * Markdown file, built from the same data as /llms.txt and the pages so it
 * cannot drift from them. English only; the other locales are translations.
 */
/** `extra`: guides the trend engine published, read by the page before building. */
export function buildLlmsFullTxt(extra: BlogPost[] = []): string {
  const out: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_TAGLINE}. ${SITE_NAME} ranks live AliExpress listings by current price, rating and order volume. This file holds the full text of its buying guides, comparisons and collections. The page index is at ${SITE_URL}/llms.txt.`,
    '',
  ];

  out.push('## Buying guides', '');
  for (const p of [...blogPosts.filter((p) => (p.category as string) !== 'draft'), ...extra].map(shownPost)) {
    out.push(`### ${en(p.title)}`, '', `URL: ${SITE_URL}/${p.regions?.[0] || 'eu'}/blog/${p.slug}`, '', en(p.intro), '');
    for (const s of p.sections) out.push(`#### ${en(s.heading)}`, '', en(s.body), '');
    if (p.comparison) {
      out.push(`#### Compared listings (measured ${p.comparison.measuredOn})`, '');
      for (const c of p.comparison.picks) {
        const r = c.reviews;
        out.push(
          `- ${en(c.badge)}: ${SITE_URL}/${p.regions?.[0] || 'eu'}/product/${c.productId}, ${en(c.price)}${r ? `, ${r.avgStars.toFixed(1)} stars from ${r.ratingCount} ratings${r.histogram ? ` (1-5 stars: ${r.histogram.join('/')})` : ''}; ${r.positive} of ${r.sampled} recent written reviews gave 4-5 stars.` : ''}`,
          ...c.specs.map((v, i) => `  - ${en(p.comparison!.specLabels[i])}: ${en(v)}`),
          ...(r?.praise ?? []).map((x) => `  - Liked: ${en(x)}`),
          ...(r?.complaints ?? []).map((x) => `  - Complaint: ${en(x)}`),
          `  - Verdict: ${en(c.verdict)}`
        );
      }
      out.push('');
    }
    if (p.faq.length) {
      out.push('#### FAQ', '');
      for (const f of p.faq) out.push(`**${en(f.q)}**`, '', en(f.a), '');
    }
    if (p.sources?.length) out.push('#### Sources', '', ...p.sources.map((s, i) => `${i + 1}. ${s.title} (${s.publisher}): ${s.url}`), '');
  }

  out.push('## Comparisons', '');
  for (const c of comparisons.filter((x) => comparisonServes(x, 'eu'))) {
    out.push(`### ${en(c.title)}`, '', `URL: ${SITE_URL}/eu/compare/${c.slug}`, '', en(c.intro), '');
    for (const side of [c.product1, c.product2]) {
      out.push(`#### ${side.name}`, '');
      out.push(...side.pros.map((x) => `- Pro: ${x}`), ...side.cons.map((x) => `- Con: ${x}`), '');
    }
    out.push('#### Verdict', '', en(c.verdict), '');
    for (const f of c.faq) out.push(`**${en(f.q)}**`, '', en(f.a), '');
  }

  out.push('## Collections', '');
  for (const c of getAllCollections()) {
    out.push(`### ${en(c.name)}`, '', `URL: ${SITE_URL}/eu/collection/${c.slug}`, '', en(c.desc), '');
  }

  return out.join('\n');
}
