# Shopli price history extension

Chrome extension (Manifest V3) that shows the prices Shopli recorded for an AliExpress product over the last 14 days. It reads `/api/products/price-check` with `watch=0`, so page views never add products to the daily record or count as someone asking for them. Only the "Record this price daily" button does.

- `chrome/` is the extension. Load it unpacked from `chrome://extensions`.
- `chrome/history.js` holds the rules and has tests in `tests/extension.test.ts`. `chrome/panel.js` draws the panel.
- `store/listing.md` is the Chrome Web Store text.

Pack it for the stores (raise `version` in the manifest first):

    node extension/pack.mjs ~/.cache/shopli/extension

That writes one zip for Chrome and Edge and one for Firefox. Firefox needs an add-on id and a statement of what is sent, so its manifest is adjusted while packing: the number of the AliExpress product being viewed goes to Shopli, which Mozilla calls browsing activity. Check it with `npx web-ext lint --source-dir <unzipped folder>`.
