import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landingPhrases, listingsNaming, looksLikeProduct, parseTrendingRss, trendingTerm } from '../lib/trending-now';

const RSS = `<rss><channel><title>Daily Search Trends</title>
<item><title>i&apos;m a celeb</title><ht:approx_traffic>2,000+</ht:approx_traffic></item>
<item><title>gta6 pc</title><ht:approx_traffic>200+</ht:approx_traffic><ht:news_item><ht:news_item_title>GTA 6 on PC</ht:news_item_title></ht:news_item></item>
</channel></rss>`;

test('the feed yields item titles and traffic, never the channel or news titles', () => {
  assert.deepEqual(parseTrendingRss(RSS), [{ term: "i'm a celeb", traffic: 2000 }, { term: 'gta6 pc', traffic: 200 }]);
});

test('news and people need listings that name them, which fuzzy search does not give', () => {
  const fuzzy = [{ title: 'Seahawks Fan Hat' }, { title: 'Football Schedule Magnet' }, { title: 'Sports Cap Unisex' }];
  for (const term of ['seahawks schedule', 'emmy rossum', 'chris murphy', 'rebecca mir']) {
    assert.ok(looksLikeProduct(term, new Set()), term);
    assert.equal(listingsNaming(term, fuzzy), 0, term);
  }
  const named = [{ title: 'Labubu Plush Keychain' }, { title: 'Original LABUBU blind box' }, { title: 'Labubu Macaron Doll' }, { title: 'Pop Mart figure' }];
  assert.equal(listingsNaming('labubu', named), 3);
  assert.equal(looksLikeProduct('labubu', new Set(['labubu'])), false);
});

test('one-word feed entries are dropped: listings carry names like g20 and meta', () => {
  for (const term of ['g20', 'meta', 'nvda', 'senegal']) assert.equal(trendingTerm(term, new Set()), false, term);
  assert.equal(trendingTerm('gta6 pc', new Set()), true);
});

test('landing phrases need two products and cover each cluster once', () => {
  const phrases = landingPhrases([
    { id: '1', title: 'Deep Wave 13x6 Lace Front Human Hair Wigs' },
    { id: '2', title: '613 Lace Front Wig Human Hair Body Wave' },
    { id: '3', title: '9 Zones Heated Vest Men Women' },
    { id: '4', title: 'USB Heated Vest 27 Areas' },
    { id: '5', title: '30*60cm Electric Heating Pad' },
  ]);
  assert.deepEqual(phrases, ['heated vest', 'human hair']);
});
