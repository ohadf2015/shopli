import { priceInUsd } from './blog-picks';

/**
 * What may stand for each side of a comparison. Searches run in English in every region and the rule reads the
 * English title, because the Hebrew and German ones are machine translated ("French press" arrives as "צרפתי עיתונות").
 * A best-seller search for an appliance returns mostly its parts ("air fryer" is silicone liners), so a side also
 * names what the title must not say and a price no real one sells under. No match shows no listing.
 */
export interface CompareSide {
  keywords: string[];
  /** The title must contain one of these as whole words, and not only as what the listing is made for. */
  match: string[];
  /** The title must also contain one of these. */
  also?: string[];
  /** The title must contain none of these as whole words. */
  not: string[];
  minPriceUsd: number;
  /** Goes into a wall socket, so the title may not name only another region's plug. */
  plug?: boolean;
  /** Screws into a lamp, so the title may not name only the British bayonet base outside the UK. */
  lampBase?: boolean;
}

const PART = ['replacement', 'replace', 'spare', 'accessory', 'part', 'sticker', 'miniature', 'dollhouse', 'doll', 'toy', 'keychain', 'repair'];
const CHAIR = [...PART, 'cover', 'slipcover', 'chair cushion', 'seat cushion', 'chair mat', 'caster', 'gas lift', 'cylinder', 'armrest pad', 'stool', 'sofa'];
const FRYER_PART = [...PART, 'liner', 'silicone', 'paper', 'rack', 'tray', 'mat', 'mold', 'sprayer', 'thermometer', 'cookbook', 'magnetic', 'gasket', 'brush', 'glove', 'battery', 'commercial', 'halogen'];
const VACUUM = [...PART, 'hepa filter for', 'roller brush', 'side brush', 'main brush', 'dust bag', 'mop cloth', 'mop pad', 'battery for', 'charger for', 'hose for', 'vacuum hose', 'nozzle for', 'for car', 'car vacuum', 'window', 'distance sensor', 'pool', 'wheel assembly', 'lds with motor', 'commercial'];
const GADGET = [...PART, 'case', 'cover', 'bag', 'pouch', 'sleeve', 'holder', 'stand', 'bracket', 'mount', 'stylus', 'pen', 'film', 'glass', 'screen protector', 'digitizer', 'touch panel', 'display panel', 'lcd display', 'for ipad', 'cable'];

const FRYER: CompareSide = { keywords: ['digital air fryer', 'air fryer 6l'], match: ['air fryer', 'airfryer'], not: FRYER_PART, minPriceUsd: 25 };
const TABLET: CompareSide = {
  keywords: ['octa core android tablet 11 inch', 'tablet android 15'],
  match: ['tablet'],
  also: ['android', 'ram', 'octa core', 'ipad pro', 'ipad air'],
  not: [...GADGET, 'graphic', 'drawing', 'writing', 'kid', 'children', 'car', 'smartphone', 'laptop'],
  minPriceUsd: 45,
};

export const COMPARE_SIDES: Record<string, [CompareSide, CompareSide]> = {
  'gaming-chair-vs-office-chair': [
    { keywords: ['gaming chair', 'gaming chair with footrest'], match: ['gaming chair', 'gamer chair', 'racing chair', 'gaming desk chair'], not: [...CHAIR, 'office desk', 'executive', 'cushion for'], minPriceUsd: 40 },
    { keywords: ['ergonomic mesh office chair', 'mesh computer chair office'], match: ['office chair', 'office desk chair', 'computer desk chair', 'task chair'], not: [...CHAIR, 'gaming', 'gamer', 'racing'], minPriceUsd: 30 },
  ],
  'french-press-vs-drip': [
    { keywords: ['french press coffee maker', 'french press'], match: ['french press'], not: [...PART, 'reusable', 'yuropress', 'aeropress', 'air press', 'filter paper', 'moka', 'frother', 'brush', 'nail', 'stove'], minPriceUsd: 6 },
    { keywords: ['drip coffee maker 1.2l', 'household drip coffee machine keep warm', 'filter coffee maker electric'], match: ['automatic drip', 'american drip', 'drip coffee maker', 'drip coffee machine', 'drip type coffee', 'coffee drip machine', 'filter coffee machine', 'filter coffee maker', 'american coffee machine', 'american coffee maker'], not: [...PART, 'paper', 'dripper', 'kettle', 'cup filter', 'hand drip', 'cold drip', 'cold brew', 'stand', 'holder', 'capsule', 'bag', 'manual', 'pour over', 'portable', 'siphon', 'percolator', 'commercial'], minPriceUsd: 20 },
  ],
  'resistance-bands-vs-dumbbells': [
    { keywords: ['resistance bands set'], match: ['resistance band'], not: [...PART.filter((w) => w !== 'accessory'), 'cable machine', 'pilates bar', 'dumbbell'], minPriceUsd: 1 },
    { keywords: ['adjustable dumbbells set', 'hex dumbbells pair'], match: ['dumbbell'], not: [...PART, 'dumbbell handle', 'dumbbell bar', 'dumbbell rod', 'barbell rod', 'dumbbell rack', 'storage rack', 'converter', 'kid', 'bracket', 'clamp', 'collar', 'glove', 'bench', 'resistance band', 'earring', 'piercing', 'stand', 'water'], minPriceUsd: 10 },
  ],
  'ring-light-vs-softbox': [
    { keywords: ['ring light with tripod', 'led ring light'], match: ['ring light', 'ring lamp', 'ring fill light'], not: [...PART, 'car', 'motorcycle', 'microscope', 'tripod stand with ring light', 'angel eye', 'doorbell', 'christmas', 'ceiling', 'selfie stick', 'light stand', 'board', 'driver', 'fan', 'switch', 'push button', 'desk tripod', 'gopro'], minPriceUsd: 6 },
    { keywords: ['photography softbox', 'softbox continuous lighting kit'], match: ['softbox', 'soft box'], not: [...PART, 'diffuser cloth', 'bracket', 'tent', 'diffuser', 'grip', 'light stand', 'lighting stand', 'big tripod', 'metal tripod'], minPriceUsd: 12 },
  ],
  'standing-desk-vs-converter': [
    { keywords: ['electric standing desk', 'height adjustable standing desk', 'sit stand desk'], match: ['standing desk', 'standing computer desk', 'height adjustable desk', 'sit stand desk', 'adjustable height desk'], not: [...PART, 'converter', 'riser', 'mat', 'desk frame', 'leg', 'controller', 'lamp', 'fan', 'laptop stand', 'bed', 'motor', 'cycling', 'desktop stand'], minPriceUsd: 60 },
    { keywords: ['height adjustable desk converter', 'standing desk converter'], match: ['desk converter', 'standing desk riser', 'sit stand riser', 'sit stand workstation'], not: [...PART, 'usb', 'bed', 'mat', 'leg riser', 'rotary', 'lifter'], minPriceUsd: 35 },
  ],
  'mechanical-vs-membrane-keyboard': [
    { keywords: ['mechanical keyboard', 'mechanical gaming keyboard'], match: ['mechanical keyboard', 'mechanical gaming keyboard', 'mechanical wireless keyboard'], not: [...PART, 'switch tester', 'lubed silent', 'keycap set', 'keycaps set', 'key cap', 'stabilizer', 'wrist rest', 'lube', 'case', 'foam', 'macro', 'macropad', 'numpad', 'numeric', 'membrane', 'mechanical feel', 'mechanical feeling', 'barebone', 'mouse pad', 'diy kit', 'pcs switches', 'coiled'], minPriceUsd: 14 },
    { keywords: ['membrane gaming keyboard wired', 'silent wired keyboard membrane'], match: ['membrane'], also: ['keyboard'], not: [...PART, 'mechanical keyboard', 'switches', 'keycap', 'sheet', 'laptop keyboard', 'cover', 'arduino', 'matrix', 'diy', 'control panel', 'module', 'key membrane switch', 'membrane switch', 'protector', 'protective'], minPriceUsd: 6 },
  ],
  'portable-monitor-vs-tablet-second-screen': [
    { keywords: ['portable monitor', 'portable monitor usb-c 15.6'], match: ['portable monitor', 'portable gaming monitor'], not: [...PART, 'monitor stand', 'case', 'arm', 'bag', 'driver board', 'controller board', 'motorcycle', 'carplay', 'baby', 'camera'], minPriceUsd: 35 },
    TABLET,
  ],
  'instant-pot-vs-air-fryer': [
    { keywords: ['instant pot electric pressure cooker 6l', 'smart electric pressure cooker', 'electric pressure cooker household'], match: ['electric pressure cooker', 'electric high pressure cooker', 'instant pot', 'multi function pressure cooker', 'multifunctional pressure cooker'], not: [...PART, 'ring', 'sealing', 'valve', 'rack', 'liner', 'silicone', 'inner pot', 'trivet', 'collector', 'gasket', 'lid', 'bowl', 'commercial', 'oem', 'custom'], minPriceUsd: 25 },
    FRYER,
  ],
  'air-fryer-vs-oven': [
    FRYER,
    { keywords: ['electric convection oven', 'electric oven 20l', 'toaster oven'], match: ['convection oven', 'toaster oven', 'electric oven', 'mini oven', 'vertical oven'], not: [...FRYER_PART.filter((w) => w !== 'tray' && w !== 'rack'), 'air fryer', 'airfryer', 'cooling rack', 'knob', 'lamp', 'bulb', 'heating element', 'heating tube', 'switch', 'mitt', 'reflow', 'kiln', 'microwave', 'industrial', 'gas', 'extractor', '12v', 'duck', 'steam', 'siphon', 'halogen', 'drying', 'built in', 'stove', 'equipment', 'second hand', 'air frying'], minPriceUsd: 25 },
  ],
  'robot-vacuum-vs-stick-vacuum': [
    { keywords: ['robot vacuum lidar', 'robot vacuum cleaner', 'sweeping robot vacuum mop lidar'], match: ['robot vacuum', 'robotic vacuum', 'vacuum robot'], not: VACUUM, minPriceUsd: 45 },
    { keywords: ['stick vacuum cleaner', 'cordless vacuum cleaner home'], match: ['stick vacuum', 'cordless vacuum', 'cordless stick', 'cordless handheld vacuum', 'handheld cordless vacuum', 'stick cordless'], not: [...VACUUM, 'corded', 'home car', 'robot', 'mini', 'keyboard', 'mite', 'blower', 'duster'], minPriceUsd: 35 },
  ],
  'kindle-vs-tablet': [
    { keywords: ['ebook reader', 'eink ebook reader'], match: ['ebook reader', 'e book reader', 'ereader', 'e reader', 'eink reader', 'e ink reader', 'kindle'], not: [...GADGET, 'mp3', 'player', 'page turner', 'remote', 'clip', 'strap', 'display ed', 'for ebook', 'for e book', 'no touch'], minPriceUsd: 40 },
    TABLET,
  ],
  'smart-plug-vs-smart-bulb': [
    { keywords: ['smart plug wifi', 'tuya smart plug'], match: ['smart plug', 'smart socket', 'smart outlet', 'wifi plug'], not: [...PART, 'bulb', 'cover', 'wall socket', 'power strip', 'ev', 'charger', 'switch module', 'camera', 'light socket', 'lamp socket'], minPriceUsd: 3, plug: true },
    { keywords: ['smart wifi bulb rgb', 'tuya smart bulb'], match: ['bulb'], also: ['wifi', 'zigbee', 'tuya', 'matter'], not: [...PART, 'bulb socket', 'lamp holder', 'bulb holder', 'plug', 'strip', 'downlight', 'camera', 'motion sensor', 'floor lamp', 'string', 'adapter'], minPriceUsd: 2, lampBase: true },
  ],
  'usb-c-hub-vs-docking-station': [
    { keywords: ['usb c hub', 'usb c hub multiport adapter'], match: ['usb c hub', 'type c hub', 'usb type c hub'], not: [...PART, 'docking station', 'dock station', 'case', 'steam deck', 'enclosure'], minPriceUsd: 4 },
    { keywords: ['usb c docking station dual monitor', 'laptop docking station'], match: ['docking station', 'dock station', 'laptop dock'], not: [...PART, 'steam deck', 'hard drive', 'hdd', 'ssd', 'watch', 'rog ally', 'game controller', 'tv dock', 'sata', 'enclosure', 'for switch'], minPriceUsd: 18 },
  ],
};

const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
const has = (title: string, words: string) => new RegExp(` ${norm(words).trim()}(e?s)? `).test(title);

const PLUGS: Record<string, string[]> = { us: ['us', 'american'], uk: ['uk', 'british'], eu: ['eu', 'european', 'israel'], other: ['au', 'australian', 'new zealand', 'br', 'brazil', 'za', 'italy', 'italian', 'chile', 'swiss', 'switzerland', 'denmark', 'danish'] };

/** False when the title names only another region's plug. */
export function plugFits(title: string, region: string): boolean {
  const named = Object.keys(PLUGS).filter((k) => PLUGS[k].some((n) => has(norm(title), n)));
  return !named.length || named.includes(PLUGS[region] ? region : 'eu');
}

// "Filter For French Press" names the product it is made for, not itself.
const madeFor = (title: string, name: string) =>
  !has(title.replace(new RegExp(` (for|fits?|compatible with)( [a-z0-9]+){0,2} ${norm(name).trim()}(e?s)?(?= )`, 'g'), ' '), name);

export function fitsSide(p: { title?: string; price?: number | string; currency?: string }, side: CompareSide, region: string): boolean {
  const title = norm(p.title || '');
  if (!side.match.some((n) => has(title, n) && !madeFor(title, n))) return false;
  if (side.also && !side.also.some((n) => has(title, n))) return false;
  if (side.not.some((n) => has(title, n))) return false;
  if (side.plug && !plugFits(title, region)) return false;
  if (side.lampBase && region !== 'uk' && has(title, 'b22') && !has(title, 'e27')) return false;
  const usd = priceInUsd(Number(p.price), p.currency);
  return usd != null && usd >= side.minPriceUsd;
}

/** The title says `name` only as what the item is made for ("Case Compatible with Anker Soundcore P20i"). */
export const namedAsTarget = (title: string, name: string): boolean => {
  const t = norm(title);
  return has(t, name) && madeFor(t, name);
};
