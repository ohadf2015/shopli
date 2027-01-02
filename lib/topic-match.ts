/**
 * Which listings are the product a trend page is about.
 *
 * A search for "drone" sorted by orders returns battery plugs and a strobe light: their titles name
 * the word, and far more people buy a £2 plug than a drone. So a topic says what its listings must be
 * called and what gives an accessory away, checked on the English title, and how to search so the
 * product itself is found. A topic without a rule here is judged by `plainlyNames` and then by the
 * model (lib/topic-check.ts) before a page may use it.
 */

/** Whole words or phrases, singular or plural; a trailing * also takes longer words ("accessor*"). */
export interface TopicRule {
  /** The title must contain one of these. */
  match: string[];
  /** And one of these, where the name alone is too loose. */
  also?: string[];
  /** And none of these. */
  not?: string[];
  /** Searches that find the product itself, tried after the topic's own words. Two at most: each is an AliExpress call. */
  searches?: string[];
  /** Words that rule a listing out in one region only, like another country's plug. */
  notIn?: Record<string, string[]>;
}

/** Raised when a rule changes, so every stored page is read again with the new one. */
export const MATCH_VERSION = 1;

const WIG_CARE = ['wig glue', 'glue', 'adhesive*', 'grip', 'wig cap', 'wig stand', 'wig accessor*', 'remover', 'lace tape', 'bundle', 'ponytail', 'clip in', 'synthetic'];
const HEAT_PADS = ['pad', 'cushion', 'fiber heater', 'heating film', 'power bank', 'battery pack', 'glove', 'sock', '22cm'];
const CAMERA_PARTS = ['paper', 'refill', 'rolls', '57x25', '57mm', 'case', 'bag', 'album', 'strap', 'battery for', 'lens', 'tripod', 'cable', 'cleaning', 'film'];
const MAKEUP_BAG: TopicRule = {
  match: ['makeup', 'make up', 'cosmetic', 'toiletry', 'wash bag'], also: ['bag', 'pouch', 'case', 'organizer'],
  not: ['brush', 'eyelash', 'lash', 'remover', 'applicator', 'sponge', 'puff', 'mirror', 'keychain', 'sticker', 'palette', 'patch', 'charm', 'cotton'],
  searches: ['makeup bag travel cosmetic bag', 'toiletry bag women'],
};
const LED_STRIP: TopicRule = {
  match: ['led strip', 'light strip', 'strip light', 'rgb strip', 'led tape', 'led light strip', 'led 5050'],
  not: ['connector', 'car', 'automotive', 'trunk', 'motorcycle', 'power supply', 'adapter', 'aluminum profile', 'channel', 'clips', 'amplifier', 'ambient light', 'tailgate'],
  searches: ['rgb led strip lights bluetooth', 'led strip usb tv backlight'],
};
const BLANKET: TopicRule = {
  match: ['electric blanket', 'heated blanket', 'heating blanket', 'electric heated blanket', 'electric heating blanket', 'heated throw', 'blanket usb', 'electric blanket'],
  not: ['30*60', '30x60', 'heating pads for', 'vest', 'jacket', 'pet', 'cat', 'dog', 'reptile', 'controller', 'knee', 'foot', 'replacement'],
  searches: ['electric heated blanket bed', 'usb heated blanket throw'],
};
const PRINT_CAMERA: TopicRule = { match: ['camera'], also: ['instant', 'print', 'thermal'], not: CAMERA_PARTS, searches: ['kids instant print camera', 'children thermal print camera'] };
const CLIPPER_NOT = ['eyebrow', 'razor', 'scissors', 'nose', 'lint', 'pet', 'dog', 'pocket', 'folding comb', 'clipper comb', 'cape', 'replacement', 'blade for', 'guard', 'oil head comb', 'stand', 'charger', 'epilator'];

/** By page slug. */
export const TOPIC_RULES: Record<string, TopicRule> = {
  'air-purifier': { match: ['air purifier', 'air cleaner'], not: ['replacement', 'filter for', 'humidifier', 'aquarium', 'car', 'necklace', 'wearable'], searches: ['hepa air purifier home', 'desktop air purifier'] },
  backpack: {
    match: ['backpack', 'rucksack', 'daypack'],
    not: ['keychain', 'key chain', 'keyring', 'pendant', 'charm', 'carabiner', 'buckle', 'rain cover', 'brooch', 'pin', 'enamel', 'trolley', 'cart', 'for backpack', 'stove', 'plush', 'patch', 'hook', 'sprayer', 'leash', 'carrier', 'doll', 'strap for', 'clip', 'sticker', 'badge', 'backpacking'],
    searches: ['travel backpack men', 'laptop backpack school bag'],
  },
  'bath-mat': { match: ['bath mat', 'bathroom mat', 'bathroom floor mat', 'floor mat', 'absorbent floor', 'bathroom rug', 'bath rug', 'shower mat'], not: ['scrubber', 'massage', 'rubbing', 'toilet lid', 'car', 'yoga'], searches: ['absorbent bath mat non slip'] },
  'battery-charger': {
    match: ['battery charger', 'batteries charger', 'charger for 18650', 'charger for aa', 'car battery charger'],
    not: ['cable', 'power bank', 'module', 'board', 'converter', 'clip', 'jump starter', 'tp4056', 'holder', 'case', 'toy', 'phone', 'protection'],
    searches: ['18650 battery charger', 'aa aaa battery charger'],
  },
  beanie: { match: ['beanie', 'knit hat', 'knitted hat', 'skull cap', 'skullies', 'winter hat'], not: ['helmet', 'keychain', 'doll', 'liner', 'motorcycle'], searches: ['knitted beanie winter hat'] },
  'bed-sheet-holder': { match: ['bed sheet', 'sheet', 'quilt', 'duvet', 'mattress'], also: ['holder', 'clip', 'fastener', 'gripper', 'fixer', 'suspender'], not: ['bed skirt', 'tape'] },
  'burger-press': { match: ['burger', 'hamburger', 'meat press', 'patty'], also: ['press', 'mold', 'maker', 'mould', 'smasher', 'masher'], not: ['paper', 'box', 'bun', 'toy', 'sticker'] },
  'cable-organizer': {
    match: ['cable organizer', 'cable management', 'cord organizer', 'cord management', 'wire organizer', 'cable clip', 'cable holder', 'cable winder', 'cord holder', 'cable tie', 'cable sleeve', 'cable protector', 'wire holder'],
    not: ['drill', 'toy', 'charger'],
  },
  candle: {
    match: ['candle', 'tealight'],
    not: ['mold', 'mould', 'wick', 'holder', 'making', 'diy', 'candlestick', 'essential oil', 'pigment', 'dye', 'warmer', 'snuffer', 'tray', 'sticker', 'jar', 'stand', 'bulb', 'night light', 'wax melt', 'lighter'],
    searches: ['scented candle gift', 'led flameless candles'],
  },
  'car-door-protector': { match: ['car door', 'door edge', 'door sill', 'door protector'], also: ['protect*', 'guard', 'strip', 'trim', 'film'], not: ['handle', 'lock', 'hinge', 'opener', 'speaker'] },
  'car-phone-holder': {
    match: ['car phone', 'car mobile', 'car magnetic', 'car holder', 'car mount', 'car cell', 'phone holder', 'phone mount', 'phone bracket', 'phone stand', 'mobile holder'], also: ['car', 'dashboard', 'air vent', 'windshield'],
    not: ['gap', 'trash', 'cup holder', 'glasses', 'sunglasses', 'bed', 'bike', 'bicycle', 'motorcycle', 'metal plate', 'ball head', 'hook', 'replacement', 'charging cable', 'seat'],
    searches: ['car phone holder air vent', 'car phone holder dashboard'],
  },
  'cat-toy': {
    match: ['cat toy', 'cat toys', 'cats toy', 'kitten toy', 'toy for cat', 'toys for cat', 'toy for indoor cat', 'cat teaser', 'cat interactive', 'interactive cat', 'cat feather', 'cat ball', 'cat stick', 'cat tunnel', 'cat puzzle', 'cat wand', 'catnip', 'cat tickle', 'cat laser'],
    not: ['sticker', 'decal', 'keycap', 'keychain', 'plush doll', 'squishy', 'kids', 'children', 'figure', 'fidget', 'doll', 'pendant', 'stationery', 'building block', 'stress'],
    searches: ['cat teaser wand feather', 'interactive cat toy ball'],
  },
  'cheese-grater': { match: ['cheese grater', 'vegetable grater', 'grater', 'zester'], not: ['vegetable chopper', 'mandoline', 'foot', 'callus', 'soap', 'drill'], searches: ['stainless steel cheese grater'] },
  'coffee-grinder': {
    match: ['coffee grinder', 'coffee bean grinder', 'coffee mill', 'coffee bean mill', 'burr grinder', 'bean grinder', 'manual grinder', 'electric grinder', 'espresso grinder'],
    not: ['ring', 'brush', 'cleaning', 'catcher', 'tray', 'dosing', 'funnel', 'tamper', 'accessor*', 'replacement', 'mat', 'cloth', 'blower', 'puck', 'storage', 'spray', 'toy', 'hopper', 'bellow'],
    searches: ['manual coffee grinder', 'electric coffee grinder burr'],
  },
  'cosmetic-bag': MAKEUP_BAG,
  'makeup-bag': MAKEUP_BAG,
  'diamond-painting': {
    match: ['diamond painting', 'diamond art', 'diamond embroidery', 'diamond mosaic', '5d diy diamond'],
    not: ['glue', 'tool', 'pen', 'tray', 'storage', 'light pad', 'bedazzl*', 'jelly', 'gems', 'roller', 'organizer', 'wax', 'ruler', 'led pad', 'cover minder', 'release paper', 'container'],
    searches: ['5d diamond painting kit full drill', 'diamond painting landscape'],
  },
  'digital-camera': {
    match: ['digital camera', 'compact camera', 'vlogging camera', 'vlog camera', 'video camera', 'camcorder', 'ccd camera'],
    not: [...CAMERA_PARTS, 'kids', 'children', 'toy', 'charger', 'adapter', 'card reader', 'memory card', 'filter', 'stand', 'bracket', 'screen protector', 'endoscope', 'microscope', 'security', 'connector', 'keychain', 'dash', 'webcam', 'doorbell', 'hunting', 'monitor', 'mini usb', 'surveillance', 'wifi ip'],
    searches: ['digital camera 4k vlogging 48mp', 'compact digital camera autofocus'],
  },
  drone: {
    match: ['drone', 'quadcopter'], also: ['camera', 'gps', 'quadcopter', 'professional', 'foldable', 'folding', 'obstacle', 'remote control', 'aerial', 'helicopter', 'mini drone'],
    not: ['connector', 'xt60', 'xt30', 'lipo', 'propeller', 'strobe', 'motorcycle', 'landing', 'bag', 'case', 'charger', 'cable', 'parts', 'accessor*', 'esc', 'antenna', 'for dji', 'mavic', 'filter', 'receiver', 'frame', 'sticker', 'plug', 'wire', 'blade', 'screw', 'module', 'holder', 'stand', 'gimbal', 'battery for', 'strap', 'net', 'remote controller for'],
    searches: ['rc drone with camera foldable', 'gps drone 4k professional'],
  },
  'electric-blanket': BLANKET,
  'heated-blanket': BLANKET,
  'eye-massager': {
    match: ['eye massager', 'eye massage', 'smart eye'], also: ['electric', 'vibration', 'heated', 'heating', 'hot compress', 'air pressure', 'air compression', 'bluetooth', 'rechargeable', 'smart', 'airbag', 'ems'],
    not: ['cream', 'roller', 'gua sha', 'ice', 'serum', 'spoon', 'sandalwood', 'patch', 'stick', 'gel'],
    searches: ['electric eye massager heating', 'smart eye massager air pressure'],
  },
  'faucet-water-filter': {
    match: ['faucet', 'tap'], also: ['water filter', 'water purifier', 'purifier', 'filter purifier', 'ceramic filter'],
    not: ['aerator', 'bubbler', 'splash', 'nozzle', 'shower', 'extender', 'aquarium', 'washing machine', 'sprayer', 'water saving', 'rotate extend', 'bath'],
    searches: ['faucet water purifier kitchen', 'tap water filter purifier ceramic'],
  },
  'fidget-toy': { match: ['fidget', 'stress', 'antistress', 'anti stress', 'squishy', 'sensory', 'decompression', 'squeeze', 'infinity cube', 'spinner'], not: ['sticker'] },
  'gas-stove': {
    match: ['gas stove', 'camping stove', 'camping gas', 'gas cooker', 'gas burner', 'gas cooktop', 'backpacking stove', 'portable stove', 'cassette stove', 'outdoor stove'],
    not: ['clean*', 'nozzle', 'adapter', 'adaptor', 'refill', 'cover', 'liner', 'gap', 'lighter', 'igniter', 'knob', 'protector', 'regulator', 'hose', 'valve', 'splatter', 'splash', 'rack', 'brush', 'connector', 'sticker', 'foil', 'canister', 'converter', 'moka', 'tank', 'heater', 'bracket', 'toaster', 'reducer'],
    searches: ['camping gas stove portable', 'cassette gas stove'],
  },
  'gua-sha': { match: ['gua sha', 'guasha', 'scraping'], not: ['cream', 'sticker'] },
  'hair-clipper': { match: ['hair clipper', 'hair cutting machine', 'hair trimmer', 'barber clipper'], not: CLIPPER_NOT, searches: ['professional hair clipper men cordless', 'hair cutting machine'] },
  'hair-trimmer': { match: ['hair clipper', 'hair trimmer', 'beard trimmer', 'hair cutting machine', 'body trimmer'], not: CLIPPER_NOT, searches: ['electric hair trimmer men cordless', 'beard trimmer professional'] },
  'heated-jacket': { match: ['heated jacket', 'heating jacket', 'heated coat', 'heated hoodie', 'electric jacket'], not: [...HEAT_PADS, 'vest'], searches: ['heated jacket men hooded', 'heated hoodie winter coat'] },
  'heated-vest': { match: ['heated vest', 'heating vest', 'heating cotton vest', 'electric vest'], not: HEAT_PADS, searches: ['heated vest men women'] },
  'human-hair-wig': { match: ['wig'], also: ['human hair'], not: WIG_CARE },
  'lace-front-wig': { match: ['lace front', 'lace frontal', 'lace wig', 'front wig', 'frontal wig'], also: ['wig'], not: WIG_CARE, searches: ['13x4 lace front wig human hair', 'lace frontal wig women'] },
  humidifier: {
    match: ['humidifier'],
    not: ['nebulizer', 'inhaler', 'medical', 'oils pure', 'pure natural', '10ml', 'filter', 'replacement', 'sponge', 'sticks', 'parts', 'cigar', 'reptile', 'module', 'coffee', 'wick', 'dehumidifier'],
    searches: ['air humidifier bedroom', 'cool mist humidifier large capacity'],
  },
  'instant-print-camera': PRINT_CAMERA,
  'kids-instant-camera': PRINT_CAMERA,
  'kids-digital-camera': { match: ['camera', 'camcorder'], also: ['kids', 'kid', 'child', 'toy', 'boys', 'girls'], not: CAMERA_PARTS, searches: ['kids digital camera', 'children camera 1080p toy'] },
  'led-strip-light': LED_STRIP,
  'led-strip-lights': LED_STRIP,
  'magnetic-desk-lamp': { match: ['magnetic'], also: ['desk lamp', 'table lamp', 'desk table lamp', 'reading lamp', 'desk light'], not: ['flashlight', 'phone holder', 'sewing'] },
  'makeup-brush': { match: ['makeup brush', 'make up brush', 'make-up brush', 'cosmetic brush', 'foundation brush', 'eyeshadow brush', 'makeup tool brush', 'brush set', 'brushes'], not: ['cleaner', 'cleaning', 'holder', 'sponge', 'dryer', 'storage', 'cover', 'guard', 'nail', 'paint'] },
  'mini-bag-sealer': { match: ['sealer', 'sealing machine', 'resealer'], not: ['vacuum pump', 'tape', 'caulk', 'tire', 'vacuum bags', 'rolls'], searches: ['mini bag sealer heat', 'handheld heat sealer snacks'] },
  'mini-photo-printer': {
    match: ['photo printer', 'pocket printer', 'mini printer', 'portable printer', 'thermal printer', 'inkless printer', 'sticker printer', 'label printer'],
    not: ['printer paper', 'sticker paper', 'paper for', 'self-adhesive printer', 'refill', 'camera', 'case', 'cartridge', 'ribbon', 'cable', '57x25', '57mm', 'barcode', '80mm'],
    searches: ['mini thermal printer bluetooth', 'portable photo printer pocket'],
  },
  'nail-dryer': { match: ['nail lamp', 'nail dryer', 'nail light', 'nail drying'], not: ['bulb', 'glove', 'tips'] },
  pajamas: { match: ['pajama', 'pyjama', 'sleepwear', 'nightwear', 'loungewear'], not: ['keychain', 'doll', 'plush', 'vest', 'pendant', 'pet', 'dog', 'tank top', 'sticker'], searches: ['pajama set women', 'pajamas men winter'] },
  'phone-stand': {
    match: ['phone stand', 'phone holder', 'phone bracket', 'phone mount', 'mobile phone stand', 'cellphone stand', 'tablet stand', 'desktop stand', 'mobile holder'],
    not: ['cable', 'charger', 'charging', 'car', 'case', 'keychain', 'tripod', 'suction', 'sucker', 'bike', 'motorcycle', 'ring holder', 'grip', 'dashboard'],
    searches: ['desktop phone stand foldable', 'aluminum phone holder desk'],
  },
  'photo-frame': {
    match: ['photo frame', 'picture frame', 'poster frame', 'painting frame', 'digital frame'],
    not: ['tape', 'strips', 'balloon', 'selfie', 'adhesive*', 'sticker', 'hook', 'backdrop', 'pads', 'nails', 'prop', 'keychain', 'mold', 'corner', 'stamp', 'picture hanging', 'necklace'],
    searches: ['wooden picture frame wall', 'photo frame desktop a4'],
  },
  'portable-heater': {
    match: ['heater'], also: ['room', 'electric', 'space', 'fan', 'ptc', 'ceramic', 'desktop', 'home', 'office', 'household'],
    not: ['seat', 'cushion', 'diesel', 'parking', 'camping', 'gas', 'pad', 'vest', 'water', 'aquarium', 'stove', 'car', 'fish', 'hand warmer', 'coffee', 'element', 'film', 'reptile', 'tent', 'outdoor', 'towel', 'glove', 'jacket', 'tube', 'cup', 'mug', 'lunch', 'foot', 'blanket', 'mouse', 'pet', 'eyelash', 'replacement', 'thermostat controller'],
    searches: ['electric space heater ptc', 'portable fan heater room'],
  },
  'portable-projector': { match: ['projector'], not: ['screen for', 'projector stand', 'bracket', 'night light', 'star', 'christmas', 'remote control for', 'bag', 'galaxy', 'pointer', 'flashlight', 'mount', 'drawing'] },
  scarf: { match: ['scarf', 'scarves', 'shawl', 'pashmina'], not: ['mask', 'balaclava', 'sun protection', 'headband', 'brooch', 'clip', 'ring', 'holder', 'hanger', 'pin', 'pet', 'dog', 'heated', 'face cover'], searches: ['winter scarf women cashmere', 'knitted scarf men'] },
  'shelf-divider': { match: ['divider', 'separator', 'partition'], also: ['shelf', 'closet', 'wardrobe', 'cabinet', 'layer'], not: ['drawer', 'cable', 'file'], searches: ['closet shelf divider', 'shelf divider acrylic'] },
  'silicone-sink-mat': { match: ['silicone'], also: ['sink', 'faucet'], not: ['strainer', 'stopper', 'brush', 'glove', 'hose', 'plug', 'gasket'] },
  'sink-drain-filter': { match: ['sink', 'drain', 'sewer'], also: ['strainer', 'filter', 'stopper', 'catcher'], not: ['faucet', 'snake', 'cleaner', 'mat'] },
  slippers: { match: ['slipper', 'slides', 'house shoes', 'indoor shoes', 'shower shoes'], not: ['sock', 'insole', 'charm', 'keychain', 'dryer', 'rack', 'boot', 'sticker'] },
  'smart-plug': {
    match: ['smart plug', 'smart socket', 'smart outlet', 'wifi plug', 'wifi socket', 'zigbee plug', 'zigbee socket', 'plug wifi', 'smart wifi', 'wifi smart'], also: ['plug', 'socket', 'outlet'],
    not: ['cable', 'otg', 'hud', 'glasses', 'doorbell', 'bulb', 'power strip', 'extension', 'switch module', 'wall switch', 'curtain', 'valve', 'light switch', 'lamp holder'],
    notIn: { us: ['eu', 'uk', 'fr', 'au', 'br'], uk: ['eu', 'us', 'fr', 'au'] },
    searches: ['tuya smart plug wifi', 'wifi smart socket alexa'],
  },
  'steam-iron': { match: ['steam iron', 'iron steam', 'garment steamer', 'handheld steamer', 'electric iron', 'steamer iron'], not: ['cover', 'board', 'mat', 'sleeve', 'holder', 'rest', 'shoe', 'solder', 'glove', 'spray bottle', 'replacement'], searches: ['handheld garment steamer', 'steam iron for clothes'] },
  'sticker-book': { match: ['sticker', 'stickers'], also: ['book', 'album'], not: ['laptop', 'release paper', 'tape'] },
  'thermal-socks': { match: ['sock', 'stocking'], also: ['thermal', 'warm', 'winter', 'wool', 'thick', 'fleece', 'cashmere'], not: ['heated', 'rechargeable', 'dryer', 'christmas stocking'] },
  tripod: { match: ['tripod'], not: ['softbox', 'light stand', 'ball head', 'bag', 'screw adapter', 'quick release', 'mount adapter', 'plate'], searches: ['camera tripod aluminum', 'phone tripod bluetooth'] },
  'usb-c-cable': { match: ['cable', 'cord'], also: ['type c', 'type-c', 'usb c', 'usb-c', 'usbc', 'typec'], not: ['power bank', 'hub', 'organizer', 'holder', 'case', 'protector', 'earphone', 'lamp', 'stand', 'wall charger', 'winder', 'splitter', 'fan'] },
  'usb-c-hub': { match: ['hub', 'docking station', 'usb dock'], also: ['usb', 'type c', 'type-c'], not: ['case', 'holder', 'bag', 'monitor arm'] },
  'vegetable-chopper': { match: ['vegetable', 'veggie', 'garlic', 'food chopper', 'onion chopper'], also: ['chopper', 'cutter', 'slicer', 'dicer', 'mincer'], not: ['blade for', 'glove', 'toy', 'knife set', 'spiral', 'replacement'] },
  'water-bottle': {
    match: ['water bottle', 'water bottles', 'sports bottle', 'drinking bottle', 'sport bottle', 'vacuum flask', 'insulated bottle', 'thermos bottle'],
    not: ['sticker', 'decal', 'brush', 'holder', 'cage', 'bag', 'carrier', 'lid for', 'label', 'pump', 'dispenser', 'stopper', 'opener', 'hot water bottle', 'cleaning', 'rack', 'perfume', 'boot', 'sleeve', 'pet', 'dog', 'replacement', 'squishy'],
    searches: ['sports water bottle', 'stainless steel water bottle insulated'],
  },
  'window-groove-brush': { match: ['window', 'groove', 'sliding door', 'crevice'], also: ['brush', 'cleaner', 'cleaning'] },
};

/** Listing titles use several kinds of hyphen; a rule is written with the plain one. */
export const plainTitle = (title: string) => title.toLowerCase().replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim();

const patterns = new Map<string, RegExp>();

function says(title: string, words: string[] | undefined): boolean {
  if (!words?.length) return false;
  const key = words.join('|');
  let re = patterns.get(key);
  if (!re) {
    const one = (w: string) => {
      const text = w.replace(/\*$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return w.endsWith('*') ? text : `${text}(?:e?s)?(?![a-z])`;
    };
    patterns.set(key, (re = new RegExp(`(?:^|[^a-z])(?:${words.map(one).join('|')})`)));
  }
  return re.test(title);
}

/** What an accessory calls itself. Each is checked only when the topic does not use the word itself. */
const ACCESSORY = ['accessor*', 'adapter', 'adhesive*', 'bag', 'brush', 'cable', 'case', 'charm', 'clean*', 'connector', 'cover', 'decal', 'glue', 'hook', 'keychain', 'mold', 'part', 'pendant', 'protector', 'refill', 'replacement', 'spare', 'stand', 'sticker', 'strap', 'tape', 'tool'];
/** Words that turn the name after them into what the listing is for. */
const MEANT_FOR = /\b(?:for|fits?|fit for|compatible with|works with|of|and|or|like)\b[^,|-]*$/;

/**
 * For a topic with no rule: the title says the topic as one phrase, early on, and not as the thing an
 * accessory is for. Only a first sieve, the model has the last word on these topics.
 */
export function plainlyNames(topic: string, title: string): boolean {
  const t = plainTitle(title);
  const words = plainTitle(topic).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean);
  if (!words.length) return false;
  const phrase = new RegExp(`(?:^|[^\\p{L}])${words.map((w) => w.replace(/(?:ies|y|s)$/, '')).join('[\\p{L}]*[\\s-]+')}[\\p{L}]*`, 'u').exec(t);
  if (!phrase) return false;
  const before = t.slice(0, phrase.index);
  if (MEANT_FOR.test(before)) return false;
  const own = words.join(' ');
  return !says(t, ACCESSORY.filter((a) => !own.includes(a.replace('*', ''))));
}

export const topicRule = (slug: string): TopicRule | null => TOPIC_RULES[slug] ?? null;

/** Whether the listing with this English title is the page's product. */
export function isTopicProduct(slug: string, topic: string, region: string, title: string): boolean {
  const rule = topicRule(slug);
  if (!rule) return plainlyNames(topic, title);
  const t = plainTitle(title);
  return says(t, rule.match) && (!rule.also || says(t, rule.also)) && !says(t, rule.not) && !says(t, rule.notIn?.[region]);
}

/** A price this far under the middle of its page is one part of the product or a first-order offer, not what the product costs. */
export const MIN_PRICE_SHARE = 1 / 4;

export function dropPartPrices<T extends { price: number }>(list: T[]): T[] {
  const sorted = list.map((p) => p.price).sort((a, b) => a - b);
  const middle = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return list.filter((p) => p.price >= middle * MIN_PRICE_SHARE);
}
