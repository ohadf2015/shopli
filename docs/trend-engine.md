# Trend engine

Shopli writes buying guides on its own about products that are just starting to trend, and learns from what visitors buy which topics to write next.

## The loop

1. **Spot** (`/api/cron/google-trends` and `/api/cron/trend-sources`, daily). Both read Google's public "Trending now" RSS feed (`https://trends.google.com/trending/rss?geo=XX`) for each country with a feed, with no cookie and no explore API call. A feed term that contains a scan-list keyword gives that keyword a reading in `trend_signals`; a keyword that appears after two or more days without it is marked `starting`. A feed term that the model reads as a product search (not a person, film, game or news story), and that AliExpress has at least three listings naming, is added to that country's scan list (`trend_keywords`). Stored feed terms are asked again each day and dropped when they fail. Assistant landings add product types (below). A keyword ranks only in the regions it was added for, and one taken off the list stops ranking on its old readings. The RSS feed names fewer products than the old rising-searches lists, so sales speed from `product_volume_snapshots` carries more of the ranking.
2. **Rank** (`lib/trend-radar.ts`). Per region, each topic scores on: search starting or rising, listings selling faster this week than last (`product_volume_snapshots`), and a buyer boost from our own buy clicks and orders over 28 days (`affiliate_clicks`, `affiliate_orders`, plus clicks out of each engine guide). A topic with no visitor history is neutral, so a new trend is not held back. See it at `GET /api/admin/trend-radar` (header `x-admin-token`).
3. **Write** (`/api/cron/trend-articles`, daily 06:20 UTC). For the best unwritten topic per region, up to two a run: the top listings by orders that pass the featured gate, their star counts and up to 20 written reviews each. The model (`TREND_ARTICLE_MODEL`, default `anthropic/claude-sonnet-5.5` on the Vercel AI Gateway) gets only those facts.
4. **Check** (`checkDraft` in `lib/trend-article.ts`). A draft is rejected when it states a number we did not measure, makes a claim we cannot check (guaranteed, non-toxic, "we tested"), names another shop, contains a link, quotes words no buyer wrote, is in the wrong language, or is thin (under three sections, three FAQ answers or three compared listings). Prices, star histograms and "N of M reviews" counts are filled in from the facts, never from the model.
5. **Publish**. A passing draft goes live at `/{region}/blog/{slug}` in the normal guide layout, and joins the blog index, sitemap, llms.txt and llms-full.txt. Set `TREND_ARTICLES_AUTOPUBLISH=0` to hold passing drafts instead.
6. **Refresh and learn**. A published guide is re-measured and redrafted after 30 days, most-clicked first; a failed redraft leaves the live one as it was. Clicks out of a guide raise its topic's buyer boost.

## Admin

- `GET /api/admin/trend-articles`: every guide with status, failed checks and buy clicks in 28 days.
- `POST /api/admin/trend-articles` with `{"slug","region","action"}`: `publish`, `hold` or `retire`.
- `GET /api/cron/trend-articles?dry=1` (admin token): draft and check without saving.

## Trend pages

One page per product type that is selling faster or being searched for right now, at `/{region}/trend/{slug}`, with a hub at `/{region}/trend`. It is the popcorn pens page generalised: built from our own recorded data. No model writes the page text; a model is only used to name the product type in languages other than English.

**What a page says today** is worked out on each render (`lib/trend-view.ts`), not when the listings were searched: each listing gets the newest price in our record and the product page's verdict on it (`lib/verdict.ts`). The pick is the best rated listing with enough orders whose price is good, else fair, else too new to judge, and only then one that costs more than usual. A record under `MIN_READINGS` days reads "too new to judge", a price older than `STALE_AFTER_DAYS` is not judged, and when the record can't be read the page drops its verdicts and is cached for a minute only. "Before you order" adds the EU duty or the Israeli parcel rule, and warns when two sellers share a model name.

**Regions**: us, uk, de, il, fr, es, it and eu. Visitors from countries without their own region (Sweden, Australia, Hungary) land on `/eu`. No Google feed covers it, so its topics come from landings, TikTok and our own sales readings, under the keyword geo `EU`.

**Where topics come from**, best first:

- assistant landings: `/api/cron/trend-sources` has the model name the product type of 120 landed listings in one call (15 places per region first, the most visited fill the rest). A type needs two landed products and three listings naming it, and goes only to the regions its landings came to, up to six per region. Each run replaces the previous set. TikTok takes over a keyword landings found, never the reverse;
- radar topics marked `write`;
- radar topics marked `watch`.

Topics a hand-written guide covers, and topics that already have a page, are skipped.

**Daily sources that feed the radar and the sweep**:

- `/api/cron/hot-products` reads the country-wide hot list, the featured promo pools (Hot Product, Best Seller, weekly deals, New Arrival) and the hot list inside the few busiest featured categories, rotated by day (`lib/hot-sweep.ts`);
- the "Trending now" RSS feed (above);
- YouTube's most popular videos per country, only with `TREND_YOUTUBE=1` and `YOUTUBE_API_KEY` set (`lib/youtube-trends.ts`). Off by default, since the key is a new secret.

**Is a feed working?** Each run of the Google feed and the TikTok search is noted in `trend_source_runs` (`lib/source-runs.ts`): when it ran, how much it read, how much became readings, and why it failed. The daily email judges those runs, not finds. Google's feed lists 10 searches a country, nearly all sport, people and news, so days without a match are normal. TikTok is read on the owner's Mac at 19:30 (`social/run.sh`), so the site only hears from it when the Mac is on.

**Model calls**: every AI Gateway call tries several models in turn, since the free tier answers 5 requests a minute per model. An answer that misses any item counts as no answer. When no model answers, `trend-sources` keeps the stored keywords, logs `[TREND-SOURCES] FAILED` and returns 502; after two days without landing keywords the daily email says so.

**Daily rate**: `medianDailyRate` (`lib/daily-rate.ts`) is never negative. AliExpress's order count falls for many listings, and falls stay in the median: leaving them out would print sales for a listing whose count is going down.

**Daily readings**: `/api/cron/watched-snapshot` reads every watched product once a day, 20 to a call, up to 6,000 a run: assistant landings first, then the ones tried longest ago. It is scheduled three times, ten minutes apart, and `watched_products.tried_on` is the cursor: a later run takes only what the earlier ones did not reach, and calls nothing when they reached everything. The run's log line `watched-snapshot` says how many are `left`.

**Is the listing the product?** A search sorted by orders returns accessories first, and their titles name the product too. `lib/topic-match.ts` holds a rule per topic: what the English title must say, what gives an accessory away, and two more searches that find the product itself. `lib/topic-check.ts` keeps the listings that pass. A topic without a rule is sieved by `plainlyNames`, then a model is asked about each title; when no model answers, the page is left as it is. Guides read their listings the same way. After changing a rule, raise `MATCH_VERSION`: every page is then read again, live ones first.

**Quality gates** (`gateProblems` in `lib/trend-page.ts`). A page goes live only when all hold:

- at least 3 listings (up to 8) that are the product and pass the featured gate;
- a top pick with at least 10 written reviews, at most 10% one- and two-star ratings, priced no more than twice the median;
- at least one listing with 7 days of our own readings;
- at least 5 units a day across the measured listings;
- a product-type name in the page's language and script;
- every buy link goes through `/api/go`;
- every listing has a price and a photo;
- it shares at most half its listings with another live page.

**Cadence** (`/api/cron/trend-pages`, every two hours; new topics at 05:40, 13:40 and 21:40 UTC). New pages start held and `noindex`. Held pages are rechecked daily and go live when they pass, if the region has room: at most 2 new live pages per region per day and 10 per rolling week. A held page that has not passed in 30 days is retired. One whose topic is in neither `SEEDS` nor the region's keywords stays held and is not re-read, and when the keyword list cannot be read every held page waits. Live pages do not depend on the list. Live pages are rechecked weekly and stay up: a page shows the right listings that were found, however few, or keeps its old ones when there were none, and the gates it fails are listed in the admin view. Only a topic that names no product is retired, and its URL redirects to the hub. When AliExpress refuses the search or the lookup, the page is left as it is and tried on the next run. A page retired with no listings at all is checked again like a held one until 30 days after it was made. The sitemap lists live pages only, and the hub once a region has three. The hub link on `/{region}/trending` shows once there is a live page.

**Admin**

- `GET /api/admin/trend-pages`: every page with status and failed gates.
- `POST /api/admin/trend-pages` with `{"slug","region","action"}`: `hold` or `retire`. There is no manual `live`; only the gates make a page live.
- `GET /api/cron/trend-pages?dry=1` (admin token): build and check without saving.

**Env**: no new required secret. Optional `YOUTUBE_API_KEY` + `TREND_YOUTUBE=1`.

## The desk: Antigravity on the owner's Mac

`desk/run.sh` runs from launchd (`com.ohad.agy.shopli-desk`) and uses the owner's Antigravity licence (`agy`, headless).
The site keeps the facts, the gates and the publishing; the Mac only asks the model and posts what it answers, so a
sleeping Mac stops new content and breaks nothing. `agy` gets no tool approval, because it reads web pages nobody vetted.

- `desk/early.mjs` finds product types that are only starting to appear, for `/{region}/early`. The model proposes; the
  script opens each source and checks that it names the product, and counts the week's YouTube clips; the site requires
  two sites, three AliExpress listings naming it and under `MAX_ORDERS_AT_FIND` orders (`lib/early.ts`). Stages come from
  the daily readings, never from the model. A kept find joins the daily keyword scan and the sales watch, so it can earn
  a trend page and a guide.
- `desk/guides.mjs` writes guides. `GET /api/admin/trend-desk` hands out the next topic with its facts, a second model
  family edits the draft, and `POST` runs the same gate as `checkDraft` before publishing. At most `MAX_GUIDES_PER_DAY`.
  The AI Gateway writer in `runEngine` steps in only after three days without a new guide.

Take a find down: `DELETE /api/admin/early?term=...`. Take a guide down: `POST /api/admin/trend-articles` with `retire`.

## Themes

Pages about a trend with several kinds of product (a series, a holiday) are written by hand: see `docs/trend-themes.md`.
