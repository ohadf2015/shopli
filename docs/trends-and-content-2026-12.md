# Earlier trends and better content (2026-12-08)

## What the numbers say
- Orders come from ChatGPT sending people to a product page. Buyers often buy a sibling item in the same category.
- Bing citations went to data and how-to pages: how-to-temu-israel (9), aliexpress-black-friday-real-deals-2026 (8). Category pages and mood boards got none.
- Google: 173 impressions in 28 days on ~8k URLs. 79 of 85 inspected URLs are indexed, ranking around 50-90. That is a page-quality problem, not crawling. Pages with numbers nobody else has are the way up.

## Trend sources, in order
1. Done: AliExpress hot products (daily), own order-count snapshots (median daily rate), Google Trends interest + rising queries (7 countries).
2. ChatGPT landings. Products ChatGPT already sends people to (utm_source=chatgpt.com on /product/) are what assistants recommend this week. Watch them and their siblings first. Data is in our own click log and Growth Radar.
3. Google Trends "Trending now" RSS per country (public feed). Keep only terms that pass the product filter already in lib/trend-signals.ts and that return 3 gated AliExpress listings.
4. YouTube Data API, mostPopular per region (official, free key). Product names in trending video titles show up weeks before search (e.g. Rhode lip balm, already top in /il risers).
5. AliExpress featuredpromo products (code exists in lib/aliexpress.ts, not wired to the trend crons).
6. Wikipedia pageviews API for brand/product names that the other sources surface: a cheap confirmation, not a source by itself.
7. Search Console and Bing queries with rising impressions (Growth Radar), per region.
Skipped: Amazon Movers & Shakers and TikTok Creative Center (no API, terms forbid scraping), Reddit (API needs an approved app; high ban risk for affiliate links).

## Content worth making (data first)
1. "Fake discount" report after 12.12: our own price readings for ~2,000 listings across the sale. The Black Friday version is our second most cited page.
2. Weekly "what people are buying" per region from the median daily rates: top risers, biggest price drops, one chart. /weekly exists, so this upgrades it.
3. "X vs Y" pages for the sibling swaps buyers actually make (Baseus vs Vention power bank, HY300 projector listings), with both price histories.
4. Trend dossiers: the trend-articles cron writes up to 2 a day; each needs a chart of the rising rate and the sibling list, or it is thin.
5. Seller videos on riser pages where the listing has one (field exists), not generated art.
Held: product page template until 2026-12-20, the nine regional guides until 2027-01-10, /winter until 2027-01-15.
