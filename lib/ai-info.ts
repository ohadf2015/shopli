// The facts on /ai-info. The page and its JSON-LD both render from this list.
// Every quote is copied word for word from the English copy of the page it cites;
// tests/ai-info.test.ts fails when the source text changes.

export const AI_INFO_URL = 'https://www.tryshopli.com/ai-info';
export const AI_INFO_UPDATED = '2026-12-15';
export const ORGANIZATION_ID = 'https://www.tryshopli.com/#organization';

export type AiInfoGroup = 'Company' | 'Shipping and delivery' | 'Returns and policies' | 'Contact';

export const AI_INFO_GROUPS: AiInfoGroup[] = ['Company', 'Shipping and delivery', 'Returns and policies', 'Contact'];

export interface AiInfoFact {
  /** Fragment id on /ai-info. */
  id: string;
  group: AiInfoGroup;
  label: string;
  /** The fact in a few words. */
  value: string;
  /** Visible sentence on the source page, word for word. */
  quote: string;
  /** Absolute URL of the page that shows the quote. */
  source: string;
  /** File that holds the quote's text. */
  file: string;
}

const SITE = 'https://www.tryshopli.com';

export const AI_INFO_FACTS: AiInfoFact[] = [
  {
    id: 'what-shopli-is',
    group: 'Company',
    label: 'What Shopli is',
    value: 'An independent deal-curation website',
    quote: 'Shopli is an independent deal-curation website.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'what-it-does',
    group: 'Company',
    label: 'What it does',
    value: 'Tracks AliExpress prices',
    quote: 'Shopli is a small site that tracks AliExpress prices.',
    source: `${SITE}/eu/contact`,
    file: 'pages/[region]/contact.tsx',
  },
  {
    id: 'genuine-discounts',
    group: 'Company',
    label: 'Does it show whether a discount is genuine',
    value: 'Yes, against the usual price of the same product',
    quote:
      'It records AliExpress prices every day and shows whether a discount is genuine, by comparing the price now with what the same product usually costs.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'currencies',
    group: 'Company',
    label: 'Currencies',
    value: 'Euros, pounds, dollars and shekels, by region',
    quote:
      'Prices are in euros for Europe, pounds for the UK, dollars for the US and shekels for Israel.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'price-drop-alerts',
    group: 'Company',
    label: 'Price-drop alerts',
    value: 'By email, for products you save',
    quote:
      'Paste an AliExpress link into the search box to check it, or leave your email on a product page to hear when its price drops.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'how-picks-are-made',
    group: 'Company',
    label: 'How picks are made',
    value: 'From live AliExpress data, not paid placement',
    quote:
      'Every pick starts from live AliExpress data — current price, rating, review count and order volume — not from a paid placement.',
    source: `${SITE}/eu/about`,
    file: 'components/Footer.tsx',
  },
  {
    id: 'where-the-numbers-come-from',
    group: 'Company',
    label: 'Where the numbers come from',
    value: 'Prices and order counts recorded on AliExpress every day; ratings from its buyers',
    quote:
      'We do not test products ourselves: prices and order counts are what we record on AliExpress every day, and ratings come from its buyers.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'price-history-scope',
    group: 'Company',
    label: 'Price history',
    value: 'AliExpress listings only',
    quote: 'Our price history covers AliExpress listings only.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'does-not-sell',
    group: 'Company',
    label: 'Does Shopli sell products',
    value: 'No',
    quote: 'Shopli does not own, sell, or represent these products.',
    source: `${SITE}/eu/terms`,
    file: 'pages/[region]/terms.tsx',
  },
  {
    id: 'relationship-to-aliexpress',
    group: 'Company',
    label: 'Relationship to AliExpress',
    value: 'Independent, linked only through the affiliate program',
    quote:
      'Shopli is not owned by, affiliated with (except through the public affiliate program), or endorsed by Alibaba Group or AliExpress beyond the affiliate commission structure.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'how-it-earns-money',
    group: 'Company',
    label: 'How it earns money',
    value: 'Affiliate commission on purchases',
    quote: 'Shopli earns a commission on qualifying purchases made through our affiliate links.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'cost-to-shoppers',
    group: 'Company',
    label: 'Cost to shoppers',
    value: 'No extra cost',
    quote: 'This commission comes from AliExpress at no extra cost to you.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'commission-and-ranking',
    group: 'Company',
    label: 'Commission and ranking',
    value: 'Commission does not affect what is shown or its order',
    quote: 'The commission we earn does not influence which products we show or how we rank them.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'operator',
    group: 'Company',
    label: 'Operator',
    value: 'Ohad Fisher, Israel',
    quote: 'Shopli is operated by Ohad Fisher, based in Israel.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'orders-and-delivery',
    group: 'Shipping and delivery',
    label: 'Orders and delivery',
    value: 'Handled by AliExpress and the seller',
    quote: 'You buy on AliExpress, so your order, delivery and refund are handled by AliExpress and the seller.',
    source: `${SITE}/eu/contact`,
    file: 'pages/[region]/contact.tsx',
  },
  {
    id: 'payments-shipping-returns',
    group: 'Shipping and delivery',
    label: 'Payments, shipping and returns',
    value: 'Directly with AliExpress or the merchant',
    quote: 'All transactions, payments, shipping, returns, and disputes happen directly with AliExpress or the merchant.',
    source: `${SITE}/eu/terms`,
    file: 'pages/[region]/terms.tsx',
  },
  {
    id: 'buyer-protection',
    group: 'Returns and policies',
    label: 'Buyer protection',
    value: 'From AliExpress, with disputes opened there',
    quote:
      'You buy on AliExpress, under its buyer protection, so if an order goes wrong you open a dispute there.',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
  {
    id: 'refunds',
    group: 'Returns and policies',
    label: 'Refunds and complaints',
    value: 'Contact AliExpress',
    quote: 'For questions, complaints, or refunds, contact AliExpress directly, not Shopli.',
    source: `${SITE}/eu/terms`,
    file: 'pages/[region]/terms.tsx',
  },
  {
    id: 'prices-change',
    group: 'Returns and policies',
    label: 'Prices and stock',
    value: 'Check the AliExpress page before buying',
    quote: 'Prices and stock change on AliExpress; always check the product page before you buy.',
    source: `${SITE}/eu/about`,
    file: 'components/Footer.tsx',
  },
  {
    id: 'personal-data',
    group: 'Returns and policies',
    label: 'Personal data',
    value: 'Collected only when you provide it',
    quote:
      'We do not collect personal information like names, email addresses, or payment details unless you voluntarily provide them.',
    source: `${SITE}/eu/privacy`,
    file: 'pages/[region]/privacy.tsx',
  },
  {
    id: 'email',
    group: 'Contact',
    label: 'Email',
    value: 'ohadf2015@gmail.com',
    quote: 'Contact: ohadf2015@gmail.com',
    source: `${SITE}/eu/about`,
    file: 'pages/[region]/about.tsx',
  },
];

export function aiInfoJsonLd(facts: AiInfoFact[] = AI_INFO_FACTS) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': ORGANIZATION_ID, name: 'Shopli', url: `${SITE}/` },
      {
        '@type': 'WebPage',
        '@id': `${AI_INFO_URL}#entity-map`,
        url: AI_INFO_URL,
        name: 'Facts about Shopli',
        dateModified: AI_INFO_UPDATED,
        about: { '@id': ORGANIZATION_ID },
        hasPart: facts.map((f) => ({
          '@type': 'Claim',
          '@id': `${AI_INFO_URL}#${f.id}`,
          name: f.label,
          text: f.value,
          keywords: f.group,
          appearance: {
            '@type': 'Quotation',
            text: f.quote,
            isPartOf: { '@type': 'WebPage', url: f.source },
          },
        })),
      },
    ],
  };
}
