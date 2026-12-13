# Shopli TikTok

One Hebrew video a day: three AliExpress products whose price today is at least 10% under their own 14-day median, from Shopli's daily price records. The same three, numbered the same way, are listed at tryshopli.com/tiktok, which is the account's bio link; every buy link there goes through `/api/go` with `src=tiktok`, so sales show up per channel in the affiliate reports.

1. `/api/tiktok-picks` (site) chooses today's products on its first call and stores them (`lib/tiktok-picks.ts`), so the video and the page always match. Fewer than three qualifying drops means no video that day.
2. `make.mjs` downloads the photos (and the seller's clip when there is one), renders `~/.cache/shopli-social/out/<date>-drops/video.mp4` and `caption.txt` with `render.mjs`.
3. `post.mjs` uploads through TikTok Studio in Ego Browser. It posts only when the signed-in TikTok handle matches `~/.cache/shopli-social/handle`, as "Only me" until `~/.cache/shopli-social/post-public` exists.
4. `research.mjs` (Sundays) measures recent Hebrew AliExpress videos found through TikTok search (`trends.mjs`): views per day, length, cuts, first words. It keeps numbers, never footage. Output: `~/.cache/shopli-social/format-bank-he.json`.

Runs from launchd (`com.tryshopli.social`, 19:30) through `run.sh`; log in `~/.cache/shopli-social/run.log`.
