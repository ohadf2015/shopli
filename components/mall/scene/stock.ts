// Today's products and shops, as /api/mall/stock answers them. Everything that stands in
// the mall reads them from here, so one mall holds one region's prices.

/** What counts as cheap, and the budget a basket starts with, in each currency. */
const SCALE = { il: 4, ru: 100 };

export let STOCK = [];
/** The rooms in the order the building holds them: six up the ramp, then the one by the pool. */
export let ROOMS = [];
export let SYM = '€';
export let CHEAP = 3;
export let BUDGET = 50;
export let REGION = 'eu';

export const money = (n) => SYM + n.toFixed(2);
export const RANK_ROOMS = ['lookout', 'rising'];

/** What stands in a room. */
export function goodsOf(room) {
  if (room.id === 'lookout') return [...STOCK].sort((a, b) => b.day - a.day).slice(0, 5);
  if (room.id === 'rising') return STOCK.filter((d) => d.tag !== 'best').slice(0, 7);
  return STOCK.filter((d) => d.shop === room.id);
}

export function setStock(day) {
  const scale = SCALE[day.region] ?? 1;
  STOCK = day.items.map((d) => ({ ...d, kind: d.id }));
  SYM = day.symbol;
  REGION = day.region;
  CHEAP = 3 * scale;
  BUDGET = 50 * scale;
  const own = [...day.shops];
  const top = { id: 'lookout', name: 'Top five', what: 'Most bought today' };
  // A region with few products has rooms to spare: what is trending or cheaper today gets one of its own.
  if (own.length < 6 && STOCK.filter((d) => d.tag !== 'best').length > 2)
    own.push({ id: 'rising', name: 'Rising', what: 'Trending and cheaper today' });
  for (let i = 0; own.length < 6; i++) own.push(own[i]);
  // The busiest shop is the first you see, by the pool. The most bought products wait at the top.
  ROOMS = [...own.slice(1, 6), top, own[0]];
}
