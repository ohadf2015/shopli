# AliExpress API calls

Every affiliate API call goes through `callApiLive` in `lib/aliexpress.ts` and is counted in `ali_api_calls` (`lib/ali-limiter.ts`). Background jobs stop once the day's calls, under all labels together, reach `ALIEXPRESS_DAILY_CALLS` (120,000 by default, UTC day). Page views and buy clicks are counted, never blocked.

## Who makes the calls

```sql
SELECT method, source, bot, sum(calls) AS calls, sum(refused) AS refused FROM ali_api_calls WHERE day = current_date GROUP BY 1,2,3 ORDER BY calls DESC;
```

- `method`: the API method without `aliexpress.affiliate.`.
- `source`: the page, handler or job that asked, from the list in `lib/call-source.ts`. A new page or handler that can reach AliExpress wraps its data function in `tagged()`; a test fails without it. `other` is an untagged call, `unknown` a row from before labels.
- `bot`: the request came from a crawler, by the same check `/api/go` uses. Assistants acting for a person are not crawlers.

Worth knowing when reading it:

- `cron:prewarm` is the calls our own pages made while the prewarm job was requesting them.
- `blog` pages are rebuilt in the background without a request, so a crawler or prewarm visit behind one shows as `bot = false`.
- Lookups that start within a few milliseconds of each other share one call, counted under the request that started it.
- `cron:affiliate-orders` covers the daily and the hourly order sync.
- A call that times out gets no answer and is not counted.

## Going back to one row per day

Code from before the labels cannot write to the table with its new key, and then reads the day as 0 calls. Reverting that change needs this right after the deploy:

```sql
BEGIN;
CREATE TEMP TABLE per_day ON COMMIT DROP AS SELECT day, sum(calls)::int AS calls, sum(refused)::int AS refused FROM ali_api_calls GROUP BY day;
TRUNCATE ali_api_calls;
ALTER TABLE ali_api_calls DROP CONSTRAINT ali_api_calls_pkey, DROP COLUMN method, DROP COLUMN source, DROP COLUMN bot, ADD PRIMARY KEY (day);
INSERT INTO ali_api_calls (day, calls, refused) SELECT day, calls, refused FROM per_day;
COMMIT;
```
