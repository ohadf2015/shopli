import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseGroupSeeds, chooseNeighbours, chooseSeeds, GROUP_SEEDS_PER_REGION, SEED_GROUPS, SEED_TOPICS, type SeedGroup, isHumanHair, neighbourQuery, topClickedSources, NEIGHBOUR_REGIONS, NEIGHBOUR_SOURCES, SEED_REGIONS, SEEDS_PER_REGION } from '../lib/catalogue-seeds';
import { listIndexableProductPages } from '../lib/index-pages';
import { WATCH_GROUP_PER_DAY, WATCH_SEEDED_PER_DAY } from '../lib/trend-velocity';

// Titles as the live search returned them on 2026-12-19.
const HAIR = [
  '40 Inch Straight Human Hair Wig Pre-Plucked 13x4 HD Lace Frontal Glueless Pre-Cut 250% Density for Quick',
  'Pixie Cut Wigs For Women Human Hair Short Bob Wig With Bangs Layered Pixie Cut Wig 9A Brazilian Human Hair',
  'Body Wave Human Hair Bundles With A Closure 2x6 HD Lace Closure Human Hair Bundles With 4x4 Closure',
  '40 42 Inch Long Straight Human Hair Bundles Natural Brazilian Virgin Hair 1/3/4 Bundles Hair Extensions',
  'V Part Wig Kinky Straight 220% density Human Hair Wigs Yaki Straight Glueless Wigs Human Hair for Women',
  'Mixed Color 1B/30 Honey Blonde/Black Pixie Cut Machine Made Wig for Women 6inch Pixie Straight Human Hair Wig',
];
const NOT = [
  '1000 pcs hair extension micro ring link beads 5mm silicone lined beads suitable for human hair extensions',
  '1000Pcs Hair Extentions Micro Rings Links Beads 5mm Silicone Lined Beads for Human Hair Extensions Tool',
  '80cm Long Straight Synthetic Cosplay Wig With Bangs White Green Silver Pink Heat Resistant Lolita',
  'BJD SD Doll 80CM/40 White Black Hair Row Milk Silk Anti-Mohair Wig Handmade Hook Transplant',
  'Waterproof Wig Lace Glue,Strong Hold Wig Glue Traceless for Human Hair Wigs',
  'Human Hair Blend Wig Short Curly',
];

test('seeds are human hair, not synthetic wigs, dolls or wig supplies', () => {
  for (const t of HAIR) assert.equal(isHumanHair(t), true, t);
  for (const t of NOT) assert.equal(isHumanHair(t), false, t);
});

test('seeds need a sales record, skip what is held and count a reposted listing once', () => {
  const found = [
    { id: '1', title: HAIR[0], volume: 2608, rating: 98 },
    { id: '2', title: HAIR[0], volume: 900, rating: 98 },
    { id: '3', title: HAIR[1], volume: 50, rating: 98 },
    { id: '4', title: HAIR[2], volume: 914, rating: 97.7 },
    { id: '5', title: HAIR[3], volume: 4727, rating: 80 },
    { id: '6', title: NOT[0], volume: 1709, rating: 98.6 },
  ];
  assert.deepEqual(chooseSeeds(found, new Set()).map((p) => p.id), ['1', '4']);
  // The repost of a held listing is not a new page either.
  assert.deepEqual(chooseSeeds(found, new Set(['1'])).map((p) => p.id), ['4']);
});

test('what a listing pays is never read when seeds are chosen', () => {
  for (const f of ['lib/catalogue-seeds.ts', 'pages/api/cron/catalogue-seeds.ts', 'pages/api/cron/catalogue-neighbours.ts']) assert.doesNotMatch(readFileSync(f, 'utf8'), /commission/i);
});

test('the sitemap read of watched pages is not cut shorter than the catalogue read', async () => {
  const limits: unknown[] = [];
  await listIndexableProductPages(14, 12345, async (s: TemplateStringsArray, ...v: unknown[]) => {
    if (s[s.length - 2]?.endsWith('LIMIT ')) limits.push(v[v.length - 1]);
    return [];
  });
  assert.deepEqual(limits, [12345, 12345]);
});

test('a neighbour search is the first words of the clicked title that carry meaning', () => {
  assert.equal(neighbourQuery('2026 New Portable Mini Projector 4K WiFi Bluetooth Home Theater'), 'portable mini projector wifi bluetooth');
  assert.equal(neighbourQuery('100 pcs'), null);
  assert.equal(neighbourQuery(''), null);
});

test('neighbours are like the clicked product, sold before, new to the region, and the product itself is skipped', () => {
  const source = { id: 's', title: 'Portable Mini Projector WiFi Bluetooth Home Theater' };
  const found = [
    { id: 's', title: source.title, volume: 9000, rating: 97 },
    { id: 'a', title: 'Mini Projector Portable WiFi 6 Bluetooth 5.0 Home Theater', volume: 3000, rating: 96 },
    { id: 'b', title: 'Projector Screen 100 Inch Foldable', volume: 5000, rating: 96 },
    { id: 'c', title: 'Portable Projector Mini WiFi Bluetooth Home Theater Outdoor', volume: 20, rating: 96 },
    { id: 'd', title: 'Portable Mini Projector WiFi Bluetooth Home Cinema Android', volume: 1500, rating: 95 },
  ];
  assert.deepEqual(chooseNeighbours(found, source, new Set()).map((p) => p.id), ['a', 'd']);
  assert.deepEqual(chooseNeighbours(found, source, new Set(['a'])).map((p) => p.id), ['d']);
});

test('the most-clicked pages of each seeded region are the sources, and unseeded regions are left out', () => {
  const rows = [
    { region: 'fr', id: '1', title: 'Robe femme', clicks: 2 },
    { region: 'fr', id: '2', title: 'Lampe LED', clicks: 9 },
    { region: 'il', id: '3', title: 'Human hair wig', clicks: 4 },
    { region: 'jp', id: '4', title: 'Desk robot', clicks: 50 },
    { region: 'fr', id: '5', title: '', clicks: 30 },
  ];
  const got = topClickedSources(rows);
  assert.deepEqual(got.get('fr')!.map((s) => s.id), ['2', '1']);
  assert.deepEqual(got.get('il')!.map((s) => s.id), ['3']);
  assert.equal(got.has('jp'), false);
  const many = Array.from({ length: 20 }, (_, i) => ({ region: 'eu', id: String(i), title: 'x y', clicks: i }));
  assert.equal(topClickedSources(many).get('eu')!.length, NEIGHBOUR_SOURCES);
});

/** The titles a group keeps when every topic's search returns all of them. */
const kept = (group: SeedGroup, titles: string[]) => {
  const found = titles.map((title, i) => ({ id: String(i), title, volume: 5000 - i, rating: 97 }));
  return new Set(chooseGroupSeeds(group, SEED_TOPICS[group].map(() => found), new Set(), 999).map((p) => p.title));
};

// Titles as the live search returned them on 2026-12-22.
const GROUP_TITLES: Record<SeedGroup, { yes: string[]; no: string[] }> = {
  electronics: {
    yes: [
      'Baseus Bass BS2 Lite True Wireless Earbuds Bluetooth 6.0 Semi-in-Ear Earphones 2-Mic',
      'Wireless Lavalier Microphone, Mini Mic, Wind Cover, Type-C With Lightning & USB Adapter, for Phones',
      'Magcubic HY300 Pro+ Allwinner H726 Smart Projector, 290ANSI Dual WiFi6, Android 14',
      'Upgraded XiaoZhi AI Voice Chat Robot DeepSeek ESP32-S3 N16R8 Development Board WiFi',
      'Professional Photography softbox Lighting soft box With Tripod E27 Photographic Bulb',
    ],
    no: [
      'Star Projector Aurora, 7 Color Modes Mini LED USB Dreamy Night Light for Bedroom',
      'Eiliko Mini Companion Bot, Smart Companion Robot, Supports Ai Dialogue',
      'High Quality Headset EVA Storage Bag Hard Case for Headphones',
      'K2 Pro 11.3" Car DVR 4K Camera Wireless Carplay Android auto Ai Screen Dash Cam',
    ],
  },
  computer: {
    yes: [
      'Single Monitor Arm 13-34 Inch, Adjustable Gas Spring Arm, Monitor Desk Mount',
      'AJAZZ NK61 Wired Mechanical Keyboard 61 Keys 60% Compact Hot Swappable',
      'Webcam 4K EMEET S600 Webcam for PC USB Camera with Mic 1080P 60FPS Sony Sensor Autofocus Privacy Cover',
      'USB C Hub 8In1 7in2 7in1 Type C 3.1 To 4K HDMI Adapter with RJ45 SD/TF Card Reader',
    ],
    no: [
      '20-100pcs Mechanical Keyboard Switches Blue Switch Customizable Hot-Swappable 3 Pins',
      '5/10PCS Mobile Phone Lens Privacy Sticker Universal Antispy Camera Cover Laptop Webcam Cover Shutter',
      'TESY Glovebox USB Hub For Tesla Model YL Y Juniper Launch Model 3 Highland Type-C',
      'Protable Flexible Camera Clamp Mount Baby Monitor Camera Holder Stand Webcam Monitor Punch-free',
    ],
  },
  heated: {
    yes: [
      '27 Heating Zones Heated Vest 4-Zone Control Smart Electric Heating Jacket DC USB',
      'USB Rechargeable Heated Gloves Accessory Carbon Fiber Thermal Heating Hand Warmers Winter Ski',
      'New Heated Socks Rechargeable 6000mah Electric Heated Skiing Socks Snowboarding',
    ],
    no: [
      'Mens Underwear 37° Heating Fiber Plus Velvet Seamless Vest Slim Warm Bottoming Shirt',
      '1pcs Kitchen Baking Gloves Microwave Oven Gloves High Temperature Resistant',
      'USB Heated Shoe Insoles Electric Foot Warming Pad Winter Feet Warmer Sock Mat',
      '1-8PCS Heated Gloves Battery 7.4V 3000mah Lithium Polymer Battery for Heated Socks',
    ],
  },
  grooming: {
    yes: [
      'Vintage T9 Hair Clipper Cordless Electric Hair Trimmer USB Fast Charging Portable',
      'Kemei KM-2299 Professional Hair Clipper 1200mAh Electric Cordless',
      '6 In 1 Electric Nail Drill Set Portable Nail Grooming Tool Includes Drill Bits',
      'HTMCK Portable Nail Drill Machine 45000RPM Low Noise Rechargeable Nail Sander',
      'NAGARAKU 16Rows Classic Individual Eyelash Extension Lashes Matte Black Professional',
      'Makeup Brush Set Soft Fluffy Professiona Cosmetic Foundation Powder Eyeshadow',
    ],
    no: [
      '5/10/30/40Pcs Brow Razor and Face Razor for Women and Men, Eyebrow Hair Trimmer',
      'Mini Nail Dust Collector Extractor Fan For Manicure Machine Powerful Nail Vacuum',
      '720/200pcs Eyelash Extension Kit Fluffy Eyelash Extension Kit with Lash Bond and Remover',
      '20Pcs Eyelash Glue Bottle Plug Adhesive Cup',
      '1pcs Ceramic Milling Cutter Nail Drill Bits Electric Manicure Drills Pedicure',
      '4/5Pcs Set Hair Brush Set Hairdressing Spray Bottle Hair Folding V Type Hair Straightener',
    ],
  },
  lights: {
    yes: [
      'Led Strip Lights with 44 Key Remote Control 1m 5m 10m 20m RGB Tape Led Wall Room',
      'LED Curtain String Lights 8 Modes USB Plug Party Lights with Remote Control Fairy',
      'Star Projector Aurora, 7 Color Modes Mini LED USB Dreamy Night Light for Bedroom',
      'WiFi Tuya Temperature Humidity Sensor, Smart Home Hygrometer Thermometer',
    ],
    no: [
      'Mini LED Car Roof Star Night Light Projector Atmosphere Galaxy Lamp USB Decorative',
      'tuya Zigbee Smart Plug 20A EU Smart Socket With Power Monitoring Timing Function',
      'Tuya Smart WiFi Smoke Sensor Fire Protection Smoke Detector 85dB Sound Security',
      'Tuya WIFI Digital Thermostat Socket 16A Outlet Plug Remote Temperature Controller',
      'US WiFi Smart Wall Switch Touch Sensor LED Light Switches RF433 1/2/3/4 Gang',
    ],
  },
  kitchen: {
    yes: [
      'TIMEMORE C5 PRO Espresso Manual Coffee Grinder Hand Grinder Adjustable Steel Core',
      'Laresar V7 PRO 600W 65000PA Cordless Vacuum Cleaner Handheld Home Appliance',
      'Stainless Steel 3pcs Cutting Boards - BPA-Free Dishwasher Safe Non-Slip Kitchen',
      '500/900ML Manual Meat Mincer Garlic Chopper Rotate Garlic Press Crusher Vegetable',
    ],
    no: [
      'Stainless Steel Household Pot Lid Rack, Cutting Board Rack, Kitchen Cutting Board',
      'Mini Nail Dust Collector Extractor Fan For Manicure Machine Powerful Nail Vacuum',
      '1pc Meat Chopper, Meat Shredder, Heat Resistant Suitable For Hamburger Meat',
      '58mm Coffee Grinder Dosing Cup Powder Feeder',
      '9000Pa Wireless Car Vacuum Cleaner USB Charging 1200mAh Portable Cleaning',
      'Natural bamboo and wood semi unit table board camping IGT table unit board chopping board',
    ],
  },
};

test('each seed group keeps its own products and drops parts, look-alikes and the reported robot', () => {
  for (const group of SEED_GROUPS) {
    const { yes, no } = GROUP_TITLES[group];
    assert.deepEqual([...kept(group, [...yes, ...no])].sort(), [...yes].sort(), group);
  }
});

test('topics take turns, so one high-volume type cannot fill the day', () => {
  const clips = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, title: `Pack ${i} Desk Cable Organizer Clips`, volume: 90000 - i, rating: 98 }));
  const webcam = { id: 'w', title: 'Webcam 1080P for PC', volume: 600, rating: 97 };
  const found = SEED_TOPICS.computer.map((t) => (t.query === 'webcam' ? [webcam] : t.query === 'desk cable organizer' ? clips : []));
  assert.deepEqual(chooseGroupSeeds('computer', found, new Set(), 3).map((p) => p.id), ['c0', 'w', 'c1']);
  assert.equal(chooseGroupSeeds('computer', found, new Set()).length, GROUP_SEEDS_PER_REGION);
  assert.deepEqual(chooseGroupSeeds('computer', found, new Set(['c0']), 2).map((p) => p.id), ['c1', 'w']);
  assert.deepEqual(chooseGroupSeeds('computer', [], new Set()), []);
});

test('the daily watch caps let hair and each group fill every region', () => {
  assert.equal(WATCH_GROUP_PER_DAY, GROUP_SEEDS_PER_REGION * SEED_REGIONS.length);
  assert.equal(WATCH_SEEDED_PER_DAY, SEEDS_PER_REGION * SEED_REGIONS.length);
});

test('neighbour pages still cover the regions hair is no longer stocked in', () => {
  assert.deepEqual([...NEIGHBOUR_REGIONS].sort(), ['de', 'es', 'eu', 'fr', 'il', 'it', 'uk', 'us']);
});
