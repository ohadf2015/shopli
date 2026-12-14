import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseWinterListings, isWinterGearKind, isWinterGearRegion, matchesWinterKind, WINTER_GEAR_KINDS, winterGearPath } from '../lib/winter-gear';
import { winterGearCopy, WINTER_GEAR_SOURCES, winterSourceHref } from '../lib/winter-gear-copy';
import { mergeFit, summarizeVoice } from '../lib/buyer-voice';
import { parseFeedback, parseFit } from '../lib/reviews';

// Titles as the affiliate API returned them on 2026-12-09.
const T = {
  vest: "Men's 20-Zone Heated Vest Electric Graphene Jacket USB Heating Sportswear for Camping - Warm Heated Coat for Cold Weather",
  vestFr: '9 Heated Vest Zones Electric Heated Jackets Men Women Sportswear Heated Coat Graphene Heat Coat USB Heating Jacket For Camping',
  motoJacket: "40 Areas Heated Jacket Winter Men's Women's Motorcycle Jacket USB Electric Heating Jacket Heated Vest Moto Thermal Clothing Coat",
  dogVest: 'Heated Dog Vest USB Warm Pet Jacket Winter Clothes for Small Dogs',
  coolingVest: 'Summer Cooling Vest with Fan USB Air Conditioned Jacket',
  // Shown on the live US page on 2026-12-09 until this rule.
  thermalUnderwear: "Mens Underwear 37° Heating Fiber Plus Velvet Seamless Vest Men's Winter Slim Warm Bottoming Shirt Men's Speed Thermal Underwear",
  diyKit: '3 Levels Electric Cloth Heater USB Heating Pads Outdoor Thermal Winter Heating Vest Pads Vest Heater for DIY Heated Clothing',
  eyeMask: 'USB Heated Eye Mask Electric Heating Pad for Eyes Steam Sleep Mask Timer',
  pad: '30*60cm Electric Heating Pads for Back Neck Shoulder Home Office Washable Winter Warm Blanket 4 Timer 9 Temperature Control',
  blanket: 'Electric Heated Throw Blanket 9 Heat Levels Auto Off Flannel Electric Blanket for Bed Sofa',
  carBlanket: '12V Car Heated Blanket Electric Travel Throw for Car Truck RV',
  seedMat: 'Seedling Heat Mat Waterproof Plant Heating Pad for Germination',
  handPair: 'Rechargeable Hand Warmers 2 Pack, Slim Pocket-Sized Design with 3 Heat Levels and USB-C Charging for Winter Commuting and Travel',
  hotWaterBag: 'Dot Pattern Electric Hot Water Bag 500W 220V Rechargeable Winter Hand Warmer Double Insert for Cold Weather Comfort',
  disposable: 'Disposable Hand Warmers 10 Pack Air Activated Heat Packs',
  balaclava: '1pc Winter Warm Balaclava Unisex Winter Skiing Masks,Outdoor Windproof Bicycle Windproof Warm Hats Winter Cold Masks and Scarves',
  fleeceMask: 'Unisex Warm Fleece Balaclava Winter Thermal Face Mask Neck Hooded Cap for Outdoor Sports Windproof Scarf Ski Head Cover Beanies',
  sheetMask: 'Salmon Collagen Jelly Cream Peel-Off Mask PDRN DNA Overnight Wrapping Facial Mask Elasticity Boosting Skin Glow Korean Skincare',
  halloween: 'Halloween Horror Balaclava Skull Face Mask Costume Cosplay',
  // Seen in the balaclava searches on 2026-12-09: a novelty print, a fashion fur scarf and an ear-loop mask.
  novelty: 'Old Man Ski Mask Funny Realistic Face Balaclava 3D Printed Full Face Winter With Neck Coverage',
  furScarf: 'Neo Mint 2026 Brand Runway Fashion Stripes Sable Faux Mink Fur Triangle Foulard Women Winter Luxury Fur Scarf Neck Warmers Wraps',
  earLoop: "Thick 3D Warmth Face Mask Cozy & Stylish Women's Face Mask - Windproof, Warmth with Ear Loops, Nylon, Hand-Washable",
  summerMask: 'Summer Ice Silk Balaclava UV Protection Face Mask Cooling',
};

test('heated vests match vests and jackets, not pet clothes or cooling vests', () => {
  for (const t of [T.vest, T.vestFr, T.motoJacket]) assert.equal(matchesWinterKind('heated-vests', t), true, t);
  for (const t of [T.dogVest, T.coolingVest, T.thermalUnderwear, T.diyKit, T.pad, T.handPair]) assert.equal(matchesWinterKind('heated-vests', t), false, t);
});

test('heated blankets match pads and throws, not car blankets or seedling mats', () => {
  for (const t of [T.pad, T.blanket]) assert.equal(matchesWinterKind('heated-blankets', t), true, t);
  for (const t of [T.carBlanket, T.seedMat, T.eyeMask, T.vest]) assert.equal(matchesWinterKind('heated-blankets', t), false, t);
});

test('hand warmers match rechargeable ones, not hot water bags or disposable packs', () => {
  assert.equal(matchesWinterKind('hand-warmers', T.handPair), true);
  for (const t of [T.hotWaterBag, T.disposable]) assert.equal(matchesWinterKind('hand-warmers', t), false, t);
});

test('balaclavas match winter face covers, not skincare masks, costumes or summer masks', () => {
  for (const t of [T.balaclava, T.fleeceMask]) assert.equal(matchesWinterKind('balaclavas', t), true, t);
  for (const t of [T.sheetMask, T.halloween, T.summerMask, T.novelty, T.furScarf, T.earLoop]) assert.equal(matchesWinterKind('balaclavas', t), false, t);
});

test('a page keeps listings of its kind with a sales record, best selling first, one copy each', () => {
  const found = [
    { id: '1', title: T.vest, volume: 9966, rating: 98 },
    { id: '2', title: T.vestFr, volume: 1375, rating: 98 },
    { id: '3', title: T.vestFr, volume: 1090, rating: 93.8 },
    { id: '4', title: T.motoJacket, volume: 40, rating: 98 },
    { id: '5', title: T.dogVest, volume: 5000, rating: 99 },
    { id: '6', title: T.vest, volume: 800, rating: 80 },
  ];
  assert.deepEqual(chooseWinterListings('heated-vests', found).map((p) => p.id), ['1', '2']);
});

test('paths, regions and kinds', () => {
  assert.equal(winterGearPath('il', 'heated-vests'), '/il/winter/heated-vests');
  assert.equal(isWinterGearRegion('uk'), true);
  assert.equal(isWinterGearRegion('fr'), false);
  assert.equal(isWinterGearKind('balaclavas'), true);
  assert.equal(isWinterGearKind('gloves'), false);
});

test('every kind has copy in English and Hebrew, and every fact names a known source', () => {
  for (const lang of ['en', 'he']) {
    const t = winterGearCopy(lang);
    for (const kind of WINTER_GEAR_KINDS) {
      const k = t.kinds[kind];
      assert.ok(k.name && k.title && k.description && k.h1 && k.intro, `${lang} ${kind}`);
      assert.ok(k.facts.length >= 2 && k.checks.length === 3 && k.faq.length >= 1, `${lang} ${kind}`);
      for (const f of k.facts) assert.ok(f.source in WINTER_GEAR_SOURCES, f.source);
    }
  }
  // Hebrew copy is Hebrew: no sentence of English slipped in.
  for (const kind of WINTER_GEAR_KINDS) assert.match(winterGearCopy('he').kinds[kind].intro, /[֐-׿]/);
});

test('blankets carry a voltage note for each region', () => {
  assert.match(winterGearCopy('en').regionNote('heated-blankets', 'us')!.text, /110V/);
  assert.match(winterGearCopy('he').regionNote('heated-blankets', 'il')!.text, /230/);
  assert.equal(winterGearCopy('en').regionNote('hand-warmers', 'us'), null);
});

test('a review source links to the listing on Shopli, others to their page', () => {
  assert.equal(winterSourceHref('padReviews', 'uk'), '/uk/product/1005009880928888');
  assert.match(winterSourceHref('lfb', 'uk'), /^https:\/\/london-fire\.gov\.uk\//);
});

// Shape of the review endpoint's tags and fit block, as read on 2026-12-09.
const RAW = {
  data: {
    evaViewList: [{ evaluationIdStr: '1', buyerEval: 100, buyerTranslationFeedback: 'Warm and thin enough to wear as a base layer', buyerCountry: 'US' }],
    impressionDTOList: [
      { content: 'runs small', emotion: -1, id: '33049266', num: 119 },
      { content: 'works well', emotion: 1, id: '24764383', num: 105 },
      { content: 'fast delivery', emotion: 1, id: '24764400', num: 60 },
      { content: 'warm', emotion: 1, id: '33049253', num: 93 },
    ],
    reviewStructuredLabelDTOList: [
      {
        count: 1320,
        categoryReviewLabelDTOList: [{ labelName: 'Fit', labelValueOptions: [
          { countPercentage: '16%', displayOption: 1 },
          { countPercentage: '67%', displayOption: 2 },
          { countPercentage: '17%', displayOption: 3 },
        ] }],
      },
      { count: 1253, categoryReviewLabelDTOList: [{ labelName: 'Value for money', labelValueOptions: [] }] },
    ],
    productEvaluationStatistic: { evarageStar: 4.5, fiveStarNum: 2753, fourStarNum: 424, threeStarNum: 200, twoStarNum: 62, oneStarNum: 163 },
    totalNum: 3557,
  },
};

test('the review parser reads buyer tags and the fit split', () => {
  const r = parseFeedback('3256807371542195', RAW)!;
  assert.deepEqual(r.tags!.map((t) => [t.text, t.count, t.positive]), [['runs small', 119, false], ['works well', 105, true], ['fast delivery', 60, true], ['warm', 93, true]]);
  assert.deepEqual(r.fit, { small: 16, ok: 67, large: 17, count: 1320 });
  assert.equal(parseFit([{ count: 5, categoryReviewLabelDTOList: [{ labelName: 'התאמה' }] }]), null);
});

test('buyer voice adds tags across listings, leaves out delivery tags and counts a pooled listing once', () => {
  const r = parseFeedback('a', RAW)!;
  const other = { tags: [{ id: '9', text: 'Warm.', count: 7, positive: true }, { id: '10', text: 'thin', count: 4, positive: false }], fit: null };
  const v = summarizeVoice([r, r, other, {}]);
  assert.deepEqual(v.praise, [{ key: 'works well', count: 105 }, { key: 'warm', count: 100 }]);
  assert.deepEqual(v.complaints, [{ key: 'runs small', count: 119 }, { key: 'thin', count: 4 }]);
  assert.equal(v.listings, 3);
  assert.deepEqual(v.fit, { small: 16, ok: 67, large: 17, count: 1320 });
});

test('in Hebrew only translated tags are shown', () => {
  const r = parseFeedback('a', RAW)!;
  const v = summarizeVoice([r, { tags: [{ id: '11', text: 'smells of plastic', count: 50, positive: false }] }], { names: winterGearCopy('he').tagNames });
  assert.deepEqual(v.praise.map((x) => x.key), ['עובד טוב', 'חם']);
  assert.deepEqual(v.complaints.map((x) => x.key), ['המידה קטנה']);
});

test('fit splits are weighted by how many buyers rated them', () => {
  assert.deepEqual(mergeFit([{ small: 20, ok: 60, large: 20, count: 100 }, { small: 0, ok: 100, large: 0, count: 300 }, null]), { small: 5, ok: 90, large: 5, count: 400 });
  assert.equal(mergeFit([null, undefined]), null);
});
