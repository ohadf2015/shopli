# Visibility, engagement and buy intent (2026-12-05)

## What the data says
- Assistant visits are the channel: 109 pages got them in 28 days, 50 of those clicked out to AliExpress (Growth Radar).
- Orders come mostly from ChatGPT shopping cards landing on product pages, not from cited text answers.
- Probe questions: not cited yet. Traffic is far too small for A/B tests.

## Biggest gap: product pages are barely linked
The live audit followed 68 hub pages (region homes, trending, weekly, blog, compare, deals, linked collections): they link 644 product URLs, the sitemap lists 6,428. Trending now links its cards to our pages (PR #213). Server-rendered related links on product pages wait for 2026-12-20.

The sitemap also stamps about 4,500 of those product URLs with today's date, which makes lastmod easy for Google to ignore.

## Getting products picked up by ChatGPT and other assistants
- OpenAI ranks shopping offers on availability, price, quality and whether the merchant is maker or primary seller (https://help.openai.com/en/articles/11128490-shopping-in-chatgpt). We are not the seller, so keep price and availability markup current.
- OAI-SearchBot must not be blocked (https://developers.openai.com/api/docs/bots). Checked: 7 crawlers get 200 on 8 product pages.
- The merchant feed (https://chatgpt.com/merchants) is written for merchants; affiliates are not mentioned either way.
- Not open to affiliates or unlikely: Google Merchant Center, Perplexity merchant program, Copilot merchant feeds.

## Other channels, ranked
1. Our own price history first on every product page. Google treats copied merchant text with nothing added as thin affiliation, and translated feeds as scaled content (https://developers.google.com/search/docs/essentials/spam-policies).
2. Product snippet markup stays valid (https://developers.google.com/search/docs/appearance/structured-data/product-snippet).
3. Bing Webmaster AI Performance report for grounding queries; IndexNow when a price changes (https://www.indexnow.org/faq).
4. Monthly open price-change dataset with Dataset markup (https://developers.google.com/search/docs/appearance/structured-data/dataset). Check AliExpress API terms on redistribution first.
5. Embeddable price-history badge.
6. YouTube Shorts (links in them are not clickable), Pinterest (read current rules), Telegram, Reddit (high ban risk).
7. Skip for now: TikTok off-platform links, browser extension (large, risky), ChatGPT app (ad-like apps are rejected), Discover.

## Engagement and virality
At 3 to 13 visitors a day, voting, referral games, web push and live counters will not work. Worth doing: price verdict and price alert near the buy button (both exist), cheaper or similar items on the product page, verified drops only on Telegram.

## Held until the product page grading ends (2026-12-20)
- Server-rendered related products on product pages (they link to nothing today).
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
