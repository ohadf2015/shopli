/** Keywords scanned each day. Seasonal gifts, cosy winter, home, and the viral toy and fidget crowd. */
export const SEEDS = [
  'heated vest', 'heated gloves', 'electric blanket', 'portable heater', 'mini projector', 'magnetic desk lamp', 'led strip lights',
  'christmas lights projector', 'advent calendar', 'stocking stuffers', 'secret santa gift', 'smart plug', 'open ear earbuds', 'power bank magsafe',
  'magnetic charger', 'smartwatch', 'massage gun', 'neck massager', 'eye massager', 'milk frother', 'coffee grinder', 'electric kettle',
  'knife sharpener', 'vacuum sealer', 'robot vacuum', 'handheld vacuum', 'cat toy', 'automatic cat feeder', 'dog harness', 'water bottle',
  'stanley cup', 'backpack', 'slippers', 'thermal socks', 'beanie', 'scarf', 'pajamas', 'ugg boots', 'hair dryer brush', 'scalp massager',
  'gua sha', 'lip oil', 'press on nails', 'squishy', 'squishy toy', 'mochi squishy', 'fidget toy', 'pop it', 'stress ball', 'slime', 'blind box',
  'labubu', 'plush keychain', 'jellycat', 'sticker book', 'lego', 'rc car', 'drone', 'kids smartwatch', 'dash cam', 'ring light', 'tripod',
  'instant camera', 'polaroid', 'mini photo printer', 'keyboard', 'gaming mouse', 'monitor light bar', 'laptop stand', 'yoga mat',
  'resistance bands', 'jump rope', 'foam roller', 'cooling towel', 'posture corrector', 'sunrise alarm clock', 'white noise machine',
  'weighted blanket', 'humidifier', 'air purifier', 'diffuser', 'candle', 'photo frame', 'bluetooth speaker', 'karaoke microphone',
  '3d pen', 'diamond painting', 'embroidery kit', 'crochet kit', 'label maker',
];

export interface Signal { geo: string; keyword: string; level: number; growth: number }

/** Rising now and not already rising: the day it starts, not the fourth day of a spike. */
export function isStarting(today: Signal, earlier: Array<{ growth: number }>): boolean {
  if (earlier.length < 2 || today.growth < 1.8 || today.level < 0.03) return false;
  return earlier.every((e) => e.growth < 1.5);
}

export function startingFrom(today: Signal[], history: Signal[]): Signal[] {
  const past = new Map<string, Signal[]>();
  for (const h of history) past.set(`${h.geo}/${h.keyword}`, [...(past.get(`${h.geo}/${h.keyword}`) ?? []), h]);
  return today.filter((t) => isStarting(t, past.get(`${t.geo}/${t.keyword}`) ?? []));
}

/** Broad terms whose rising searches can name a trend before it is on the list above. One per run, in turn. */
export const DISCOVERY_TERMS = ['toy', 'gift', 'gadget', 'viral', 'tiktok', 'aesthetic', 'kids'];

/** Rising searches that are about a person, a show, a game or a place rather than a thing to buy. */
const NOT_A_PRODUCT = /\b(net worth|age|wife|husband|movie|film|episode|season|lyrics|song|game score|vs\.?|stock|price prediction|news|death|died|arrest|weather|near me|login|app|meaning|wiki)\b/i;

/** A rising query worth scanning: short, a shopping phrase, rising at least 3x, not already scanned. */
export function worthScanning(query: string, rise: number, known: Set<string>): boolean {
  const q = query.trim().toLowerCase();
  if (known.has(q) || q.length < 3 || q.length > 40) return false;
  if (q.split(/\s+/).length > 4) return false;
  if (NOT_A_PRODUCT.test(q) || /\d{4}/.test(q)) return false;
  return rise >= 200;
}
