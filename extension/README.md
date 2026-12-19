# Shopli price history extension

Chrome extension (Manifest V3) that shows the prices Shopli recorded for an AliExpress product over the last 14 days. It reads `/api/products/price-check` with `watch=0`, so page views never add products to the daily record or count as someone asking for them. Only the "Record this price daily" button does.

- `chrome/` is the extension. Load it unpacked from `chrome://extensions`.
- `chrome/history.js` holds the rules and has tests in `tests/extension.test.ts`. `chrome/panel.js` draws the panel.
- `store/listing.md` is the Chrome Web Store text.

Pack it for the store (raise `version` in the manifest first):

    cd extension/chrome && zip -rX ~/.cache/shopli/extension/shopli-price-history-1.0.0.zip . -x '.*'
