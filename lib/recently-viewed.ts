export interface ViewedItem {
  id: string;
  title: string;
  price: number;
  imageUrl: string;
  category: string;
  at: number;
}

export interface NotForMe {
  ids: string[];
  categories: Record<string, number>;
}

export const MAX_VIEWED = 20;
const viewedKey = (region: string) => `shopli_recent_${region}`;
const hiddenKey = (region: string) => `shopli_not_for_me_${region}`;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked */
  }
}

function isViewedItem(i: any): i is ViewedItem {
  return (
    !!i &&
    typeof i.id === 'string' &&
    typeof i.title === 'string' &&
    typeof i.price === 'number' &&
    Number.isFinite(i.price) &&
    typeof i.imageUrl === 'string' &&
    typeof i.category === 'string'
  );
}

export function readViewed(region: string): ViewedItem[] {
  const items = read<unknown>(viewedKey(region), []);
  return Array.isArray(items) ? items.filter(isViewedItem) : [];
}

export function recordView(region: string, item: Omit<ViewedItem, 'at'>) {
  const rest = readViewed(region).filter((i) => i.id !== item.id);
  write(viewedKey(region), [{ ...item, at: Date.now() }, ...rest].slice(0, MAX_VIEWED));
}

export function forgetViewed(region: string, id: string): ViewedItem[] {
  const rest = readViewed(region).filter((i) => i.id !== id);
  write(viewedKey(region), rest);
  return rest;
}

export function readNotForMe(region: string): NotForMe {
  const v = read<NotForMe>(hiddenKey(region), { ids: [], categories: {} });
  return { ids: Array.isArray(v?.ids) ? v.ids : [], categories: v?.categories && typeof v.categories === 'object' ? v.categories : {} };
}

export function markNotForMe(region: string, id: string, category: string): NotForMe {
  const v = readNotForMe(region);
  const next = {
    ids: [id, ...v.ids.filter((x) => x !== id)].slice(0, 100),
    categories: category ? { ...v.categories, [category]: (v.categories[category] || 0) + 1 } : v.categories,
  };
  write(hiddenKey(region), next);
  return next;
}

export function personalOrder<T extends { productId: string; category?: string }>(items: T[], exclude: Set<string>, nfm: NotForMe): T[] {
  return items
    .filter((i) => !exclude.has(i.productId) && !nfm.ids.includes(i.productId))
    .map((item, n) => ({ item, n, w: (item.category && nfm.categories[item.category]) || 0 }))
    .sort((a, b) => a.w - b.w || a.n - b.n)
    .map((x) => x.item);
}

export function becauseSource(viewed: ViewedItem[], nfm: NotForMe): ViewedItem | null {
  return viewed.find((v) => !nfm.ids.includes(v.id)) || null;
}

/**
 * Similar items to that product, with one pick from outside
 * that neighbourhood so the rail can surprise instead of narrowing.
 */
export function becauseRail<T extends { productId: string; category?: string }>(
  source: ViewedItem | null,
  viewed: ViewedItem[],
  similar: T[],
  pool: T[],
  nfm: NotForMe,
  size: number
): Array<T & { kind: 'similar' | 'diversity' }> {
  const seen = new Set(viewed.map((v) => v.id));
  const close = personalOrder(similar, seen, nfm)
    .slice(0, size - 1)
    .map((c) => ({ ...c, kind: 'similar' as const }));
  if (!source || nfm.ids.includes(source.id) || !close.length) return [];
  const taken = new Set([...seen, ...close.map((c) => c.productId)]);
  const cats = new Set(close.map((c) => c.category));
  const others = personalOrder(pool, taken, nfm);
  const fresh = others.find((c) => !cats.has(c.category)) || others[0];
  return fresh ? [...close.slice(0, 3), { ...fresh, kind: 'diversity' as const }, ...close.slice(3)] : close;
}
