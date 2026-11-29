# Growth and discovery plan (Nov 2026)

## Where we start

- About 47 visitors a week (Growth Radar tracker, week of 22-28 Nov 2026, up 62% on the week before).
- 3 Google clicks and 509 impressions in 90 days. Most impressions are Hebrew beauty and shaving queries (באלם לשפתיים, מסכות פנים, מכונות גילוח) ranking past position 50.
- 12 AI-assistant citations in the last 28 days, which is more than Google sends.
- Field LCP on mobile is about 0.9 s.

At this traffic, anything that has to learn from visitors will be learning from almost nothing for months. So the order is: traffic first, cheap client-side personalisation second, and learning that switches itself on as data arrives.

## What the research says

**What keeps people coming back**
- Price-drop and back-in-stock alerts have the strongest published numbers. Omnisend reports back-in-stock emails converting at 6.72% with a 58.8% open rate. Shopli already has price alerts, so the job is to put them in front of more visitors, not to build something new. ([Omnisend](https://www.omnisend.com/blog/email-marketing-benchmarks/))
- A quick "who is it for" flow works well for gifts. Etsy's Gift Mode asks who the gift is for, the occasion and their interests. Etsy never published results, but it gave the reason: 71% of shoppers say gifts make them anxious. ([TechCrunch](https://techcrunch.com/2024/01/24/etsy-launches-gift-mode-a-new-ai-powered-feature-that-generates-200-gift-guides/))
- "More like this / less like this" controls help, but only alongside variety. Pinterest found that showing more of the same lifts engagement at first and then turns negative, and added a diversity layer because of it. ([Social Media Today](https://www.socialmediatoday.com/news/on-pinterest-content-diversification-is-the-key-to-engagement/816906/))
- Assisted shopping converts. Amazon says Rufus users are over 60% more likely to buy (Amazon's own claim), and Sensor Tower measured 2.74x. ([Amazon](https://www.aboutamazon.com/md/news/retail/amazon-rufus-ai-assistant-personalized-shopping-features), [Sensor Tower](https://sensortower.com/blog/scroll-to-sold-what-amazon-rufus-tells-us-about-shopper-intent))
- Avoid Temu-style tactics: spin-to-win wheels, fake countdowns, misdirection. Gamification is the top US complaint in Temu reviews, and nobody has shown that it helps retention. Fun is fine when it's honest: a daily pick, the price-guess game with no prize pressure. ([Erdem 2026](https://avesis.bilecik.edu.tr/yayin/fe820801-1e59-4eed-ae3e-f7cba59a9cbf/dark-patterns-in-e-commerce-platforms-an-international-analysis-of-temu-com))

**Recommendations without accounts**
- Session-based, item-to-item recommendations (recently viewed, then similar to the last item viewed) are the standard cold-start approach and need no login. ([arXiv 1511.06939](https://arxiv.org/pdf/1511.06939))
- The published lift figures all come from big retailers, for example Target's +10% CTR from a real-time model. There are none for small sites, so we don't promise a number. ([arXiv 2411.09152](https://www.arxiv.org/pdf/2411.09152))
- Bandits (Thompson sampling) for ordering rails beat fixed orderings in published tests, and Myntra uses them with a diversity constraint. ([Myntra](https://arxiv.org/html/2309.14046v1))

**Where the traffic comes from**
- Google: AI Overviews now show on about 96% of "best X for Y" shopping searches, and click-through falls from about 15% to 8% when one is present. Being cited is reachable even without ranking: on gift queries, only 11% of the sources an overview cites rank in the top 100. ([eMarketer](https://www.emarketer.com/content/google-ai-overviews-more-common-product-searches-complicating-discovery), [Pew via Euronews](https://www.euronews.com/next/2025/08/03/google-ai-summary-feature-deals-blow-link-clicks-and-website-traffic), [Salt](https://salt.agency/?p=18878780))
- Google rewards evidence of real checking and punishes generic lists. Shopli's own data (order counts, review digests, 60-day price history, "skip these" sections) is the moat; every guide uses it. ([Google](https://developers.google.com/search/blog/2021/12/product-reviews-update-and-your-site))
- Pinterest: 41% of users start gift planning by October, and searches for "budget-friendly gifts for boyfriend" rose 2,600%. The weeks after Christmas ("Q5") are cheap to reach. ([Pinterest playbook](https://business.pinterest.com/pdf/holiday-playbook-2025), [Retail Dive](https://www.retaildive.com/news/pinterest-taps-search-shopper-data-holiday-retail-gift-guides/805149/))
- Reddit shows up in almost every product-review search. Use it for honest answers, never link drops.

**Calendar, Dec 2026 to Feb 2027**

| Date | Event | Note |
|---|---|---|
| 4-12 Dec | Hanukkah | Shipping to Israel takes about 7-10 days, so orders placed now land mid-holiday |
| ~12 Dec | AliExpress 12.12 | Not announced yet |
| 25 Dec | Christmas | No official AliExpress cut-off; Choice takes 5-14 days |
| 1 Jan | New Year | |
| 22-23 Jan | Tu BiShvat | |
| 6 Feb | Chinese New Year | Sellers slow from mid-January |
| 14 Feb | Valentine's Day | Order by mid-January |

## What shipped

- **PR #161**:
  - Stocking stuffers guide (us, uk, eu) and Valentine's 2027 guide (all regions, he + en). Every pick was checked against live results in each target region.
  - Homepage strip of seasonal guides.
  - Hanukkah, Christmas and Valentine's windows in the trend calendar.
  - Honest Hanukkah timing in the existing gift guide.
  - Fix for the `localCurrency` bug that showed "€4" as "$1" on USD regions.
- **PR #164**: discovery and learning.
  - Recently viewed and "because you viewed" rails on the homepage, plus a "not for me" button.
  - A beacon counts views and clicks. It only accepts products in the region's catalog, derives each product's attributes on the server, and caps how many events one visitor can send.
  - Homepage order learns from those counts per region and country, by category, price band, discount band and device, with smoothing and a limit of ×0.75 to ×1.4. With no data the order is the same as before.
  - The learned numbers show in /admin.
- **PR #165**: motion and speed.
  - View transitions between pages and staggered card reveals below the fold.
  - Hover and press feedback.
  - Product pages prefetch when a visitor presses on a link (conservative prefetch).
  - Every animation turns off with reduced motion.
- **PR #166**: /il homepage cache fix.
  - /il was cached for 30 s because one slow price lookup marked the whole page unchecked. Now only the cards that miss the deadline are dropped, and the page caches for 10 minutes.

## Decisions made

- **No second Hanukkah guide.** The existing under-₪100 guide already targets מתנות לחנוכה, and a new post would compete with it. Orders placed now also arrive mid-holiday. That guide's timing line now says so honestly.
- **No co-view tables, bandit-ordered rails or streaks yet.** There isn't enough traffic to train them. The learning ranker uses smoothed CTR, which stays neutral with no data and starts to count once clicks arrive.
- **No search volumes.** The keyword tool (OpenSEO) is out of credits, so the query lists in the guides follow known patterns, not measured volume.

## Next

- Gift finder: who, budget and interest, linking into guides and collections. Start it noindexed. Only individual recipient pages with their own written copy should be indexable.
- New Year and Tu BiShvat guides in early January, and refreshed order-by notes for Valentine's on 5 January.
- Pinterest boards from the guides' hero images, posted from a Shopli brand account only.
