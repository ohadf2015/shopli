# Coupon check

`/il/coupons`, the daily Telegram coupon and the `get_coupon_codes` tool show only codes that AliExpress checkout accepted with an address in Israel. The affiliate API gives codes without their country, and many are refused, so each one is entered by hand here.

Needs a browser signed in to `portals.aliexpress.com` and to an AliExpress account with an address in Israel. Nothing is ever ordered.

```bash
ego-browser nodejs < scripts/coupon-check/collect.ego.js
ego-browser nodejs < scripts/coupon-check/check.ego.js   # repeat until it prints "all tried"
node scripts/coupon-check/build.mjs                      # asks for Hebrew names of new products
```

Commit `lib/coupon-checks.json` and `names.json`. A code stops showing a day before it ends, and 14 days after its last check, so run this weekly.
