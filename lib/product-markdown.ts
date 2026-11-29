import { SITE_URL } from './seo';
import type { AgentProduct } from './agent';
import type { PricePoint } from './verdict';

/** The product page as Markdown, for assistants that read text rather than render HTML. */
export function productMarkdown(region: string, p: AgentProduct, history: PricePoint[]): string {
  const money = (n: number | null | undefined) => (n == null ? 'n/a' : `${n.toFixed(2)} ${p.currency}`);
  const v = p.verdict;
  const lines = [
    `# ${p.title}`,
    '',
    `- Price today: ${money(p.price)}${p.sellerListPrice ? ` (seller's crossed-out price: ${money(p.sellerListPrice)})` : ''}`,
  ];
  if (v) {
    lines.push(`- Shopli verdict: **${v.label}**. ${v.reason}`);
    if (v.usualPrice != null) lines.push(`- Usual price: ${money(v.usualPrice)}; lowest seen ${money(v.lowestSeen)}, highest ${money(v.highestSeen)} over ${v.daysTracked} days`);
    if (v.ordersPerDay != null) lines.push(`- Orders per day lately: ${v.ordersPerDay}`);
  }
  if (p.rating != null) lines.push(`- Positive buyer feedback: ${p.rating}%`);
  lines.push(`- Total orders: ${p.totalOrders}`, `- Shop: ${p.shop || 'n/a'}`, `- Region: ${region} (prices in ${p.currency})`, '');
  if (p.buyUrl) lines.push(`[Buy on AliExpress](${p.buyUrl})`, '');
  lines.push(`[Price chart and buyer reviews on Shopli](${p.url})`, '');
  if (history.length) {
    lines.push('## Daily price record', '', '| Day | Price | Total orders |', '| --- | --- | --- |');
    for (const h of [...history].reverse().slice(0, 30)) lines.push(`| ${h.day} | ${money(h.price)} | ${h.volume} |`);
    lines.push('');
  }
  lines.push(
    '---',
    `Shopli records AliExpress prices and order counts every day and judges a price against the product's own history, not the seller's discount label. Shopli is an AliExpress affiliate and earns a commission on purchases through its links. More: ${SITE_URL}/llms.txt`
  );
  return lines.join('\n') + '\n';
}
