# Trend engine

Shopli writes buying guides on its own about products that are just starting to trend, and learns from what visitors buy which topics to write next.

## The loop

1. **Spot** (`/api/cron/google-trends`, three runs a day, one country each). Each run reads the rising searches under one broad term (toy, gift, gadget, viral, tiktok, aesthetic, kids). A rising phrase that AliExpress sells is added to the scan list for 30 days (`trend_keywords`). Then every keyword is read against an anchor, and one that jumps after flat days is marked `starting` (`trend_signals`).
2. **Rank** (`lib/trend-radar.ts`). Per region, each topic scores on: search starting or rising, listings selling faster this week than last (`product_volume_snapshots`), and a buyer boost from our own buy clicks and orders over 28 days (`affiliate_clicks`, `affiliate_orders`, plus clicks out of each engine guide). A topic with no visitor history is neutral, so a new trend is not held back. See it at `GET /api/admin/trend-radar` (header `x-admin-token`).
3. **Write** (`/api/cron/trend-articles`, daily 06:20 UTC). For the best unwritten topic per region, up to two a run: the top listings by orders that pass the featured gate, their star counts and up to 20 written reviews each. The model (`TREND_ARTICLE_MODEL`, default `anthropic/claude-sonnet-5.5` on the Vercel AI Gateway) gets only those facts.
4. **Check** (`checkDraft` in `lib/trend-article.ts`). A draft is rejected when it states a number we did not measure, makes a claim we cannot check (guaranteed, non-toxic, "we tested"), names another shop, contains a link, quotes words no buyer wrote, is in the wrong language, or is thin (under three sections, three FAQ answers or three compared listings). Prices, star histograms and "N of M reviews" counts are filled in from the facts, never from the model.
5. **Publish**. A passing draft goes live at `/{region}/blog/{slug}` in the normal guide layout, and joins the blog index, sitemap, llms.txt and llms-full.txt. Set `TREND_ARTICLES_AUTOPUBLISH=0` to hold passing drafts instead.
6. **Refresh and learn**. A published guide is re-measured and redrafted after 30 days, most-clicked first; a failed redraft leaves the live one as it was. Clicks out of a guide raise its topic's buyer boost.

## Admin

- `GET /api/admin/trend-articles`: every guide with status, failed checks and buy clicks in 28 days.
- `POST /api/admin/trend-articles` with `{"slug","region","action"}`: `publish`, `hold` or `retire`.
- `GET /api/cron/trend-articles?dry=1` (admin token): draft and check without saving.
