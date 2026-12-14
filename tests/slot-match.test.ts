import test from 'node:test';
import assert from 'node:assert/strict';
import { dropPriceOutliers, inCategory, keepFitting, pickDistinct, slotMatches } from '../lib/slot-match';
import { MOOD_BOARDS, slotRules } from '../lib/moodboards';

const slot = (slug: string, caption: string) => {
  const item = MOOD_BOARDS[slug].items.find((i) => i.caption.en === caption);
  assert.ok(item, `${slug}: no slot ${caption}`);
  return item!;
};

test('titles seen on live boards land only in the slot they belong to', () => {
  const nori = slot('sushi-night', 'Nori Seaweed Sheets (50pk)');
  assert.equal(slotMatches('DIY Seaweed Nori Punch Cutter Rice Ball Molds Smile Face', nori), false);
  assert.equal(slotMatches('6 in 1 Sushi Maker Box Onigiri Mold Triangle Sushi Mold', nori), false);
  assert.equal(slotMatches('Roasted Seaweed Nori Sheets for Sushi 50 Sheets', nori), true);

  const paddle = slot('sushi-night', 'Rice Paddle (Shamoji)');
  assert.equal(slotMatches('Nonstick Rice Spoon Kitchen Supplies Rice Cooker Rice Shovel', paddle), true);
  assert.equal(slotMatches('1PC-Rosewood Spoon Rest Holder Storage Rack Rice Spoon Spatula', paddle), false);

  const wig = slot('jack-sparrow', 'Dreadlock Wig with Beads');
  assert.equal(slotMatches('Pirate Hat Faux Leather Brown Vintage Captain Hat Cosplay', wig), false);
  assert.equal(slotMatches('Captain Pirate Cosplay Wig Long Dreadlocks with Beads', wig), true);

  const boots = slot('jack-sparrow', 'Pirate Boots');
  assert.equal(slotMatches('Medieval Men Arm Cosplay Gauntlet Bracer Viking Knight', boots), false);
  assert.equal(slotMatches('Faux Leather Pirate Boots Costume Shoe Covers', boots), true);

  const earbuds = slot('wireless-audio', 'TWS Noise-Cancelling Earbuds');
  assert.equal(slotMatches('Hard Shell Earbuds Case Carrying Box', earbuds), false);
});

test('loose matches seen live on Nov 28 stay out', () => {
  const nori = slot('sushi-night', 'Nori Seaweed Sheets (50pk)');
  assert.equal(slotMatches('48 PCS Sea Vegetables Algae Fish Food Nori Seaweed', nori), false);
  assert.equal(slotMatches('VASTOCEAN 2 In 1 Seaweed Strong Magnetic Feeding Clip', nori), false);
  assert.equal(slotMatches('14cm Rainbow Plum Blossom Ceramic Dish Cat Feeding Bowl', slot('sushi-night', 'Soy Sauce Dishes (2-4pk)')), false);
  assert.equal(slotMatches('New Automatic Flower Watering Device Garden Adjustable Speed Dripping', slot('study-corner', 'Small Desk Plant')), false);
  const bank = slot('digital-nomad', '20000mAh Power Bank');
  assert.equal(slotMatches('Baseus 70W Fast Charger Type C USB Charger Support QC PD PPS 65W Portable Charger', bank), false);
  assert.equal(slotMatches('Baseus Power Bank 20000mAh PD 22.5W Fast Charging', bank), true);
  assert.equal(slotMatches('Gym Wire Rope Fitness Cable Pulley Machine System Heavy Duty Steel Rope', slot('home-gym-pro', 'Battle Ropes (10m)')), false);
  assert.equal(slotMatches('Personalized Golden Halloween Masks Plastic Elastic Rope Animal Mask', slot('wonder-woman', 'Lasso of Truth')), false);
});

test('matching is at the start of a word, not inside one', () => {
  assert.equal(slotMatches('Chat Box Holder', { match: ['hat'] }), false);
  assert.equal(slotMatches('Sun Hat UV Protection', { match: ['hat'] }), true);
  assert.equal(slotMatches('Pull-Up Bar Doorway', { match: ['pull-up'] }), true);
});

test('a product shows in the first slot that wants it and nowhere after', () => {
  const p = (id: string) => ({ id });
  const out = pickDistinct([[p('a'), p('b')], [p('a'), p('c'), p('d')], [p('b')]], 2);
  assert.deepEqual(out.map((l) => l.map((x) => x.id)), [['a', 'b'], ['c', 'd'], []]);
});

test('every mood board slot has a match rule in lower case', () => {
  for (const b of Object.values(MOOD_BOARDS)) {
    for (const item of b.items) {
      assert.ok(item.match.length > 0, `${b.slug}: ${item.caption.en} has no match`);
      for (const n of [...item.match, ...(item.not || [])]) assert.equal(n, n.toLowerCase(), `${b.slug}: ${n}`);
    }
  }
});

const rule = (slug: string, caption: string) => {
  const r = slotRules(MOOD_BOARDS[slug]).find((i) => i.caption.en === caption);
  assert.ok(r, `${slug}: no slot ${caption}`);
  return r!;
};

test('a slot keeps listings filed in a fitting AliExpress department', () => {
  // Departments read from live product pages on Nov 28.
  const bank = rule('digital-nomad', '20000mAh Power Bank');
  assert.equal(inCategory('Phones & Telecommunications Accessories', bank.cats), true);
  assert.equal(inCategory('Home Appliances', bank.cats), false); // camping fan with a power bank inside

  const roller = rule('home-gym-pro', 'Foam Roller');
  assert.equal(inCategory('Sports & Entertainment', roller.cats), true);
  assert.equal(inCategory('Beauty & Health', roller.cats), false); // foot massager

  const sushi = rule('sushi-night', 'Sushi Maker / Mold');
  assert.equal(inCategory('Home & Garden', sushi.cats), true);
  assert.equal(inCategory('Pet Products', sushi.cats), false);

  const hat = rule('jack-sparrow', 'Tricorn Hat');
  assert.equal(inCategory('Novelty & Special Use', hat.cats), true);
  assert.equal(inCategory("Women's Clothing", hat.cats), true);
  assert.equal(inCategory('Home & Garden', hat.cats), false);
});

test('a listing with no department is let through', () => {
  assert.equal(inCategory('', ['sports']), true);
  assert.equal(inCategory(undefined, ['sports']), true);
  assert.equal(inCategory('Home Appliances', undefined), true);
});

test('a department list never empties a slot the words already filled', () => {
  const list = [{ id: '1', category: 'Home Appliances' }, { id: '2', category: 'Consumer Electronics' }];
  assert.deepEqual(keepFitting(list, ['phones']).map((p) => p.id), ['1', '2']);
  assert.deepEqual(keepFitting(list, ['consumer']).map((p) => p.id), ['2']);
});

test('every mood board names its departments in lower case', () => {
  for (const [slug, board] of Object.entries(MOOD_BOARDS)) {
    assert.ok(board.cats.length > 0, `${slug} has no departments`);
    for (const r of slotRules(board)) {
      for (const c of r.cats || []) assert.equal(c, c.toLowerCase(), `${slug}: ${c}`);
    }
  }
});

test('a factory machine priced far above the board leaves its slot', () => {
  const nori = slot('sushi-night', 'Nori Seaweed Sheets (50pk)');
  assert.equal(slotMatches('Customize Good Quality Continue Oil Fryer Machine for Seaweed or Nori Sheets Processing', nori), false);

  const p = (id: string, price: number) => ({ id, price });
  const board = [
    [p('mold1', 7.27), p('mold2', 3.74), p('mold3', 6.25)],
    [p('mat1', 3.7), p('mat2', 6.51)],
    [p('fryer', 4355.21)],
    [p('spoon1', 4.57), p('spoon2', 3.15), p('spoon3', 4.31)],
  ];
  const out = dropPriceOutliers(board);
  assert.deepEqual(out[2], []);
  assert.equal(out[0].length, 3);
  assert.equal(out[1].length, 2);

  // A real centrepiece stays: a 200 rack on a board of 5 accessories is 40 times, under the board limit.
  const gym = [[p('rack', 200)], [p('band', 5), p('band2', 6), p('band3', 4)], [p('grip', 5)]];
  assert.equal(dropPriceOutliers(gym)[0].length, 1);

  // Inside a slot with a few listings, one priced ten times the rest goes.
  const slotOutlier = [[p('a', 5), p('b', 6), p('c', 7), p('d', 900)]];
  assert.deepEqual(dropPriceOutliers(slotOutlier)[0].map((x) => x.id), ['a', 'b', 'c']);
});
