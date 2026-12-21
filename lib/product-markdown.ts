import { SITE_URL } from './seo';
import type { AgentProduct } from './agent';
import type { PricePoint } from './verdict';
import { buildPdpFaq } from './pdp-faq';
import { faqAnswer } from './pdp-faq-item';
import { getRegion } from './regions';
import type { ProductReviews } from './reviews';

/** The product page as Markdown, for assistants that read text rather than render HTML. */
export function productMarkdown(
  region: string,
  p: AgentProduct,
  history: PricePoint[],
  reviews: ProductReviews | null = null,
  now: Date = new Date()
): string {
  const money = (n: number | null | undefined) => (n == null ? 'n/a' : `${n.toFixed(2)} ${p.currency}`);
  const v = p.verdict;
  const lines = [
    `# ${p.title}`,
    '',
    `- Checked: ${now.toISOString().slice(0, 10)}`,
    `- Price today: ${money(p.price)}${p.sellerListPrice ? ` (seller's crossed-out price: ${money(p.sellerListPrice)})` : ''}`,
  ];
  if (p.promoCode) lines.push(`- Promo code accepted at checkout: \`${p.promoCode.code}\` (${p.promoCode.terms}, until ${p.promoCode.endsOn})`);
  if (v) {
    lines.push(`- Shopli verdict: **${v.label}**. ${v.reason}`);
    if (v.usualPrice != null) lines.push(`- Usual price: ${money(v.usualPrice)}; lowest seen ${money(v.lowestSeen)}, highest ${money(v.highestSeen)} over ${v.daysTracked} days`);
    if (v.ordersPerDay != null) lines.push(`- Orders per day lately: ${v.ordersPerDay}`);
  }
  if (reviews && reviews.ratingCount > 0) lines.push(`- Buyer rating on AliExpress: ${reviews.averageStars.toFixed(1)} of 5 from ${reviews.ratingCount} ratings`);
  if (p.rating != null) lines.push(`- Positive buyer feedback: ${p.rating}%`);
  lines.push(`- Total orders: ${p.totalOrders}`, `- Shop: ${p.shop || 'n/a'}`);
  if (p.category) lines.push(`- Category: ${p.category}`);
  lines.push(`- Region: ${region} (prices in ${p.currency}, for buyers in ${new Intl.DisplayNames(['en'], { type: 'region' }).of(p.priceCountry)}; other countries can differ)`, '');
  if (p.buyUrl) lines.push(`[Buy on AliExpress](${p.buyUrl})`, '');
  lines.push(`[Price chart and buyer reviews on Shopli](${p.url})`, '');
  const faq = buildPdpFaq({ product: { title: p.title, price: p.price, currency: p.currency, categoryPath: p.category || '' }, reviews, history, lang: getRegion(region).lang || 'en', region, priceIsCurrent: true });
  if (faq.length) {
    lines.push('## Questions about this item', '');
    for (const item of faq) lines.push(`### ${item.q}`, '', faqAnswer(item), '');
  }
  if (history.length) {
    lines.push('## Daily price record', '', '| Day | Price | Total orders |', '| --- | --- | --- |');
    for (const h of [...history].reverse().slice(0, 30)) lines.push(`| ${h.day} | ${money(h.price)} | ${h.volume ?? 'n/a'} |`);
    lines.push('');
  }
  if (reviews && reviews.ratingCount > 0) {
    const h = reviews.histogram;
    lines.push(
      '## What buyers say',
      '',
      `Star ratings as AliExpress reports them (its review feed can leave out some low ratings): 5★ ${h[5]}, 4★ ${h[4]}, 3★ ${h[3]}, 2★ ${h[2]}, 1★ ${h[1]}.`,
      ''
    );
    for (const r of reviews.reviews.filter((r) => r.text.trim()).slice(0, 5)) {
      const text = r.text.replace(/\s+/g, ' ').trim();
      lines.push(`> ${'★'.repeat(r.stars)} ${text.length > 400 ? `${text.slice(0, 397)}…` : text} (buyer in ${r.country || 'n/a'}, ${r.date})`, '');
    }
    lines.push('Reviews are written by AliExpress buyers and shown with attribution; Shopli does not edit them.', '');
  }
  lines.push(
    '---',
    `Shopli records AliExpress prices and order counts every day and judges a price against the product's own history, not the seller's discount label. Shopli is an AliExpress affiliate and earns a commission on purchases through its links. More: ${SITE_URL}/llms.txt`
  );
  return lines.join('\n') + '\n';
}
