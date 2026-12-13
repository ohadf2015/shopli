# Shopli TikTok

One Hebrew video a day: three AliExpress products whose price today is at least 10% under their own 14-day median, from Shopli's daily price records. The same three, numbered the same way, are listed at tryshopli.com/tiktok, which is the account's bio link; every buy link there goes through `/api/go` with `src=tiktok`, so sales show up per channel in the affiliate reports.

1. `/api/tiktok-picks` (site) chooses today's products on its first call and stores them (`lib/tiktok-picks.ts`), so the video and the page always match. Fewer than three qualifying drops means no video that day.
2. `make.mjs` downloads the photos (and the seller's clip when there is one), renders `~/.cache/shopli-social/out/<date>-drops/video.mp4` and `caption.txt` with `render.mjs`.
3. `post.mjs` uploads through TikTok Studio in Ego Browser. It posts only when the signed-in TikTok handle matches `~/.cache/shopli-social/handle`, as "Only me" until `~/.cache/shopli-social/post-public` exists.
4. `tiktok-trends.mjs` (daily) searches TikTok for shopping videos, keeps the ones posted in the last 7 days, and sends their captions and view counts to `/api/admin/tiktok-signals`. Captions whose product AliExpress sells become `tiktok` trend keywords, and the script runs `/api/cron/trend-pages` so their pages are built the same evening. TikTok topics skip the week of readings when their listings already report 1,000+ orders, and print no sales rate until we have readings.
5. `trend-video.mjs` (daily, one clip) takes a trend page that went live with a rising TikTok source and measures that video (length, cut times, six frames; the file is deleted after). `/api/admin/video-prompt` turns that into a 15-second prompt for the same structure, and Seedance 2.0 on Higgsfield renders it with the listing's photo as the only product reference. The clip is marked `ai-generated`; `post.mjs` won't post it unless TikTok's AI-generated label is switched on. `--prompt-only` stops before rendering.
6. `research.mjs` (Sundays) measures recent Hebrew AliExpress videos found through TikTok search (`trends.mjs`): views per day, length, cuts, first words. It keeps numbers, never footage. Output: `~/.cache/shopli-social/format-bank-he.json`.

Runs from launchd (`com.tryshopli.social`, 19:30) through `run.sh`; log in `~/.cache/shopli-social/run.log`.
