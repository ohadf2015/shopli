# Visibility, engagement and buy intent (2026-12-05)

## Why Google sends almost nothing (checked 2027-01-01)
Search Console history starts 27 July 2026. The best stretch was 30 July to 20 August: about 110 impressions a day and 18 of the 24 clicks Google has ever sent. Four things happened since.
- **21 August:** impressions fell from 89 to 12 in one day, as the August spam update finished. Every page type fell together. No manual action was ever sent.
- **3 to 31 October:** the Vercel project was paused through its API, so every page answered 503 for four weeks. Google dropped from 10,359 to 5,512 indexed pages and filed 4,523 as "Server error (5xx)". The pages sampled there were last crawled in October. The fix validation has run since 29 November.
- **15 and 19 December:** our own rules hid all but about 170 product pages from Google, and indexed pages fell to 3,377. Product pages had earned 19 of the 24 clicks. The rules took German, French, Spanish, Italian and Russian product pages for copies of the English one, which stopped being true on 22 December when they got their own text. The page with the most Google clicks, a Russian foot cream page, was one crawl away from being dropped.
- **Since then** Google reads about 84 pages a day, and 59 of 200 sampled sitemap addresses were pages it is told to skip.

Changed on 1 January 2027:
- A product page is open to Google once per page language, with a week of our own prices and either three people asking or 2,000 orders. The products that earned Google clicks have between 2,300 and 37,800 orders.
- `/sitemap.xml` lists only what Google may index. `/sitemap.xml?all=1` has every page, for IndexNow, `/sitemap.md` and agents.

What shows whether it worked, in Search Console: "Server error (5xx)" going down, "Excluded by noindex" no longer growing with product pages, then product page impressions. Expect weeks, because Google sets the crawl rate.

What still helps, in order:
1. Keep the site up. A pause or an outage of more than a few days costs months.
2. Earn links and mentions: the Links report showed none on 14 December. Directories, answers that cite our own price history, a citable monthly price-drop dataset.

Commands used: Search Console Crawl stats, Pages and Links reports; `growth-radar get_search_performance projectSlug=shopli days=90`; `growth-radar get_site_issues projectSlug=shopli`; `npx vercel logs requests --environment production --since 24h --json --query 'httpStatus:500'` (also run for 502, 503 and 504).

## What the data says
- Assistant visits are the channel: 109 pages got them in 28 days, 50 of those clicked out to AliExpress (Growth Radar).
- Orders come mostly from ChatGPT shopping cards landing on product pages, not from cited text answers.
- Probe questions: not cited yet. Traffic is far too small for A/B tests.

## Biggest gap: product pages are barely linked
The live audit followed 68 hub pages (region homes, trending, weekly, blog, compare, deals, linked collections): they link 644 product URLs, the sitemap lists 6,428. Trending now links its cards to our pages (PR #213). Since 2026-12-06 every product page links to eight similar product pages, drawn from the roughly 5,000 pages per region we hold a fresh copy of.

The sitemap also stamps about 4,500 of those product URLs with today's date, which makes lastmod easy for Google to ignore.

## Getting products picked up by ChatGPT and other assistants
How visitors reach us today (Growth Radar, 28 days to 2026-12-06): 213 visitors arrived with ChatGPT's tag, almost all on a product page. Bing reports 17 grounded answers, on two guides. Our own probe questions found no citation, so the visits come from shopping cards and product lookups, not from quoted answers.

What the 2026 studies say about how a card gets its page (all vendor research, sample sizes in the sources):
- Most cards still come from crawled product pages, not merchant feeds: 87% crawl against 13% feed in June 2026, with the feed share rising each month (Profound, 812,190 cards, https://tryprofound.com/blog/chatgpt-shopping-end-to-end-breakdown). Feeds are closed to us (see below), so crawled pages are our only route and it is shrinking.
- The crawl route reads ChatGPT's own search index and Google's commercial index, not Bing (same source). 83% of carousel products were also in Google's top 40 product results (Peec AI, March 2026, via Search Engine Land).
- Position in those results decides most of it: a page ranked first is cited 58% of the time, a page ranked tenth 14% (AirOps, 16,851 queries, https://www.airops.com/research/the-fan-out-effect-what-happens-between-a-query-and-a-citation).
- A cited title is closer in wording to the question than an uncited one, and readable URL slugs are cited more often (Ahrefs, 1.4M prompts, https://ahrefs.com/blog/why-chatgpt-cites-pages/).
- Top cards have more reviews: a median of 787 against 352 for cards ranked fourth or lower (Profound).
- Structured data helps a little (38.5% cited with JSON-LD, 32.0% without). On product pages, fewer headings and a list or table do better than many headings (AirOps).
- Freshness barely matters for product pages (AirOps). It matters for guides.
- Reddit is about a third of the pages cited next to shopping cards (Profound).

What that means here:
1. Be findable in the index. A product page linked from nowhere ranks for nothing, and before 2026-12-06 a product page linked to one other product. Each product page now links to eight others.
2. Keep the page fast for the tagged link ChatGPT sends. Those links missed the page cache until 2026-12-06 (3.1 s to first byte, now about 0.3 s).
3. Titles are the seller's keyword strings. Shorter titles that name the product type first would match questions better. This waits for the title work already planned for after 2026-12-20.
4. We do not mark up AliExpress ratings as our own, and should not start. The buyer-review digest on the page is the honest version of that signal.
5. OAI-SearchBot must not be blocked (https://developers.openai.com/api/docs/bots). Checked 2026-12-05: 7 crawlers get 200 on 8 product pages.
6. Not open to affiliates or unlikely: the OpenAI merchant feed, Google Merchant Center, Perplexity merchant program, Copilot merchant feeds.

## Other channels, ranked
1. Our own price history first on every product page. Google treats copied merchant text with nothing added as thin affiliation, and translated feeds as scaled content (https://developers.google.com/search/docs/essentials/spam-policies).
2. Product snippet markup stays valid (https://developers.google.com/search/docs/appearance/structured-data/product-snippet).
3. Bing Webmaster AI Performance report for grounding queries; IndexNow when a price changes (https://www.indexnow.org/faq).
4. Monthly open price-change dataset with Dataset markup (https://developers.google.com/search/docs/appearance/structured-data/dataset). Check AliExpress API terms on redistribution first.
5. Embeddable price-history badge.
6. YouTube Shorts (links in them are not clickable), Pinterest (read current rules), Telegram, Reddit (high ban risk).
7. Skip for now: TikTok off-platform links, browser extension (large, risky), ChatGPT app (ad-like apps are rejected), Discover.

## Engagement and virality
At 3 to 13 visitors a day, voting, referral games, web push and live counters will not work. Worth doing: price verdict and price alert near the buy button (both exist), cheaper and similar items on the product page (both exist since 2026-12-06), verified drops only on Telegram.

## Held until the product page grading ends (2026-12-20)
- Translate verdict, alerts and labels for de, fr, ru, es, it.
- The "bigger discount" chip in Find similar still ranks on the seller's discount.
- Hreflang only to regions the sitemap lists.
- Expired sale banners used as main image; very long titles.

## OpenAI product feed: can we join? (checked 2026-12-05)
Not ruled out in writing, but in practice unlikely.
- The program is for merchants (https://chatgpt.com/merchants). Affiliates are not mentioned.
- Every feed row needs the seller's name, and marketplace offers need a marketplace setup (https://developers.openai.com/commerce/specs/feed).
- The Merchant Feed Terms make the applicant warrant rights to the content and accurate prices, and indemnify OpenAI (https://openai.com/policies/merchant-feed-terms-of-service/).
- Shopping and the standard feed are US only for now.

Enquiry to send through help.openai.com:
"We run a price-comparison site based in Israel. We don't sell anything; each page links buyers to the original marketplace listing through an affiliate link. Can a publisher like this submit a product feed naming the actual seller and marketplace? If so, which countries can we target besides the US?"
