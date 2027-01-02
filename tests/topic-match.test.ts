import test from 'node:test';
import assert from 'node:assert/strict';
import { dropPartPrices, isTopicProduct, MATCH_VERSION, plainlyNames, TOPIC_RULES } from '../lib/topic-match';
import { keepTopicProducts, readNumbers, topicQuestion } from '../lib/topic-check';
import { trendSlug } from '../lib/trend-page';

const is = (topic: string, title: string, region = 'eu') => isTopicProduct(trendSlug(topic), topic, region, title);

/** Titles that trend pages recommended first while they were about something else. */
const WRONG: Array<[string, string]> = [
  ['drone', 'Universal Strobe Light for Motorcycle USB Car Warning Lamp LED Anti-Collision Bike Drone Night Flying Mini Flashing Signal Light'],
  ['drone', '5 Pairs XT60 Connector XT60 Male Female Bullet Connectors Power Plugs for RC Lipo Battery Motor XT60 Drone Connectors'],
  ['gas stove', '3D Printer Nozzle Cleaning Kit Stainless Steel Nozzle Cleaning Needles Cleaner 3D Printer Nozzle Cleaner for Car Wiper Gas Stove'],
  ['digital camera', 'Slr Digital Mirrorless Camera Cleaning Set Laptop Screen Keyboard Air Blowing Suitable For Canon Nikon Lens Cloth Cleaning'],
  ['coffee grinder', 'Coffee Catcher Ring Anti-fly Powder Ring Grinder Catcher Ring 51mm 53mm 58mm Coffee Handle Cloth Powder Dosing Ring'],
  ['lace front wig', '4 Pcs Wig Accessory Lace Front Wig Glue, Lace Bond Melting Spray, Wig Adhesive, Adhesive Remover, Natural and Gentle Formula'],
  ['smart plug', 'Hagibis AR Smart Glasses Cable USB C Charging Data & Power Supply Cable 4K60Hz Wedge Plug for XREAL One/Air RayNeo Air VITURE'],
  ['humidifier', 'Medical Silent Mesh Nebulizer Handheld Asthma Inhaler Atomizer Children Health Care Mini Portable Nebulizer Humidifier'],
  ['cat toy', 'Cute Cat Relax Button Keycap, Kawaii Cat 4-Key Keyboard Fidget Toy for Friends Gift, Portable Fidget Keychain Fashion Bag Charm'],
  ['candle', '10ml Lavender Essential Oils Pure Natural for Diffuser humidifier Aromatherapy Jasmine Vanilla Aroma Oil DIY Candle Soap'],
  ['eye massager', "O'CHEAL Anti Wrinkle Anti Dark Circle Eye Cream Roller Massager Moisturizing Eye Bags Anti Aging Hyaluronic Acid Eye Skin Care"],
  ['mini photo printer', '5/10 Rolls Mini Self-Adhesive Printer Sticker Paper for Photo Checklist Notes Refill Pocket Photo Printing Label 57*25MM'],
  ['photo frame', 'YITAPE Clear Double Sided Adhesive Pads Waterproof No Trace Transparent Mounting Tape Dots for Poster Photo Frame Car Decor'],
  ['hair trimmer', 'Wholesale Eyebrow Razor Set for Women And Men with Protective Cover - Safe Facial Hair Trimmer for Face Grooming Makeup Tools'],
  ['faucet water filter', '3pcs Brass Water Saving Faucet Tap Aerator Replaceable Filter Mixed Nozzle 24mm Thread Bathroom Faucet Bubbler Bathroom Parts'],
  ['pajamas', 'Hot Pajama Plush Keychain Cartoon Usagi Hachiware Usachi Doll Pendant Toy Soft Plush Doll Gift'],
  ['portable heater', 'TP 1 8KW All-in-One Diesel Air Parking Heater 12V/24V Portable Diesel Heater LCD Display Remote Control'],
  ['diamond painting', 'Multicolor Resin Jelly Rhinestones Kit for Bedazzling Flatback Gems with B7000 Jewelry Glue for Diamond Painting Art,DIY Crafts'],
  ['usb c cable', 'Baseus 45W Mini Power Bank 10000mAh Built-In USB-C Cable Pocket-Sized Smaller Fast Charge Portable For iPhone 18 17'],
];

const RIGHT: Array<[string, string]> = [
  ['drone', '4K Professional Foldable Drone with Dual Camera GPS Quadcopter Obstacle Avoidance Brushless Motor'],
  ['gas stove', 'Camping Gas Stove Portable Folding Outdoor Backpacking Stove Tourist Equipment For Cooking Hiking Picnic 3500W'],
  ['coffee grinder', 'Wancle Electric Burr Coffee Grinder Adjustable Burr Mill Conical Coffee Bean Grinding with 28 Precise Grind Setting 220V/120V'],
  ['human hair wig', '5x5 Glueless Wig Pre Cut Straight Human Hair Wigs 13X6 Hd Lace Frontal Wig 13X4 Lace Front Wigs 250 Density Pre plucked Hairline'],
  ['bath mat', 'Cobblestone Embossed Non Slip Bathroom Floor Mat Absorbent Quick Drying Washable Carpet For Bath Area Entryway Household Floor'],
  ['window groove brush', '2\u2011in\u20111 Handheld Groove Cleaning Brush, Multi\u2011Purpose Crevice Cleaner for Window, Sliding Door Track & Floor Gap'],
  ['usb c cable', 'NNBILI New 120W USB Type C to Type C Color Cord For iphone 18 Fast Charging For Huawei Honor Xiaomi'],
  ['hair trimmer', 'Vintage Hair Clipper Cordless Trimmer portable USB Fast Charging Hair Cutting Machine Electric Shaver Barber'],
  ['candle', '24/50Pcs Flameless LED Tealight Candles Flickering Light With Switch Battery Powered Warm Light For Wedding'],
  ['heated vest', "Men's 20-Zone Heated Vest Electric Graphene Jacket USB Heating Sportswear for Camping - Warm Heated Coat"],
];

test('a listing that only mentions the product is not the product', () => {
  for (const [topic, title] of WRONG) assert.equal(is(topic, title), false, `${topic}: ${title}`);
});

test('the product itself passes, whatever hyphen or plural its title uses', () => {
  for (const [topic, title] of RIGHT) assert.equal(is(topic, title), true, `${topic}: ${title}`);
});

test('a plug for another country is left out where it does not fit', () => {
  const eu = 'Tuya Smart Plug Zigbee EU 16A/20A Smart Socket With Power Monitor Timing Voice Control';
  assert.equal(is('smart plug', eu, 'fr'), true);
  assert.equal(is('smart plug', eu, 'us'), false);
  assert.equal(is('smart plug', eu, 'uk'), false);
});

test('every rule is filed under a page address and asks for few searches', () => {
  for (const [slug, rule] of Object.entries(TOPIC_RULES)) {
    assert.equal(trendSlug(slug.replace(/-/g, ' ')), slug);
    assert.ok(rule.match.length && (rule.searches?.length ?? 0) <= 2, slug);
    for (const w of [...rule.match, ...(rule.also ?? []), ...(rule.not ?? [])]) assert.equal(w, w.toLowerCase(), `${slug}: ${w}`);
  }
  assert.ok(MATCH_VERSION >= 1);
});

test('a topic without a rule needs its words together and not as what the listing is for', () => {
  assert.equal(plainlyNames('neck fan', 'Portable Neck Fan Rechargeable Bladeless'), true);
  assert.equal(plainlyNames('neck fan', 'Neck Fans 2026 Summer Cooling'), true);
  assert.equal(plainlyNames('neck fan', 'Charging Cable for Neck Fan'), false);
  assert.equal(plainlyNames('neck fan', 'Neck Fan Replacement Battery'), false);
  assert.equal(plainlyNames('neck fan', 'Fan Shaped Pendant Neck Jewelry'), false);
  assert.equal(plainlyNames('phone case', 'Clear Phone Case Shockproof'), true, 'the topic may itself be an accessory');
});

test('a price far under the rest of the page is one part of the product, not its price', () => {
  assert.deepEqual(dropPartPrices([{ price: 4.92 }, { price: 28 }, { price: 29 }, { price: 17 }]).map((p) => p.price), [28, 29, 17]);
  assert.deepEqual(dropPartPrices([]), []);
});

const asking = async (reply: string | null, run: () => Promise<unknown>) => {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return reply == null ? new Response('{}', { status: 429 }) : new Response(JSON.stringify({ choices: [{ message: { content: reply } }] })); }) as any;
  try { return { out: await run().catch((e) => e), calls }; } finally { globalThis.fetch = real; }
};
const fans = ['Portable Neck Fan Bladeless', 'Neck Fan Shaped Night Light', 'Hanging Neck Fan 5000mAh'].map((title) => ({ title, price: 10 }));

test('a topic without a rule is checked by the model, and nothing passes when no model answers', async () => {
  const ok = await asking('[1, 3]', () => keepTopicProducts(fans, 'neck fan', 'us', 'k'));
  assert.deepEqual((ok.out as typeof fans).map((p) => p.title), [fans[0].title, fans[2].title]);
  assert.match(String((await asking(null, () => keepTopicProducts(fans, 'neck fan', 'us', 'k'))).out), /listing check failed/);
  const ruled = await asking(null, () => keepTopicProducts([{ title: RIGHT[0][1], price: 50 }], 'drone', 'us', 'k'));
  assert.deepEqual([(ruled.out as any[]).length, ruled.calls], [1, 0], 'a topic with a rule asks nobody');
});

test('an answer counts only when it is a list of numbers that were asked about', () => {
  assert.deepEqual([...readNumbers('Sure: [1,2]', 3)!], [1, 2]);
  assert.deepEqual([...readNumbers('[]', 3)!], []);
  assert.equal(readNumbers('[4]', 3), null);
  assert.equal(readNumbers('none of them', 3), null);
  assert.match(topicQuestion('neck fan', ['A', 'B']), /1\. a\n2\. b$/);
});
