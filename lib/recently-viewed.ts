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

export function readViewed(region: string): ViewedItem[] {
  const items = read<ViewedItem[]>(viewedKey(region), []);
  return Array.isArray(items) ? items.filter((i) => i && typeof i.id === 'string') : [];
}

export function recordView(region: string, item: Omit<ViewedItem, 'at'>) {
  const rest = readViewed(region).filter((i) => i.id !== item.id);
  write(viewedKey(region), [{ ...item, at: Date.now() }, ...rest].slice(0, MAX_VIEWED));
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

/** Keeps the incoming order, but pushes categories the visitor waved away behind everything else. */
export function personalOrder<T extends { productId: string; category?: string }>(items: T[], exclude: Set<string>, nfm: NotForMe): T[] {
  return items
    .filter((i) => !exclude.has(i.productId) && !nfm.ids.includes(i.productId))
    .map((item, n) => ({ item, n, w: (item.category && nfm.categories[item.category]) || 0 }))
    .sort((a, b) => a.w - b.w || a.n - b.n)
    .map((x) => x.item);
}
