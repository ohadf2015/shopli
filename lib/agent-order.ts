import { getRegion } from './regions';
import { estimateKitLandedCost, DUTY_FREE_THRESHOLD_USD, IL_IMPORT_RULES_CHECKED } from './landed-cost';
import { computeVerdict, type PricePoint } from './verdict';
import { agentProduct, parseProductRef, resolveShortLink, type AgentProduct } from './agent';
import type { SearchProduct } from './aliexpress';

export const MAX_ORDER_PRODUCTS = 10;

export interface OrderForAgentDeps {
  getProduct: (id: string, region: string) => Promise<SearchProduct | null>;
  getHistory?: (id: string, region: string) => Promise<PricePoint[]>;
  fetchImpl?: typeof fetch;
}

export interface AgentOrderItem extends AgentProduct {
  step: number;
  quantity: number;
  freeShipping: boolean;
}

export interface AgentOrder {
  ok: true;
  region: string;
  currency: string;
  /** In the order the person should open them; every item carries `buyUrl`, the affiliate buy link. */
  items: AgentOrderItem[];
  itemCount: number;
  /** Price times quantity, before shipping, in `currency`. */
  subtotal: number;
  /** Israel regions only: tax on the items if they arrive in one parcel. */
  israelTax: { exempt: boolean; vatIls: number; totalIls: number; thresholdUsd: number; rulesChecked: string; note: string } | null;
  howToBuy: string;
  notFound: string[];
}

export type OrderForAgentResult = AgentOrder | { ok: false; error: 'bad_input' | 'not_found'; message: string };

type Line = { ref: string; quantity: number };

/** Accepts ids or links as strings, or `{ product, quantity }` objects; repeats of one product add up. */
function linesOf(input: unknown): Line[] {
  const raw: unknown[] = Array.isArray(input) ? input : String(input ?? '').split(/[\s,|]+/);
  return raw
    .map((x) => {
      if (x && typeof x === 'object') {
        const o = x as Record<string, unknown>;
        return { ref: String(o.product ?? o.id ?? '').trim(), quantity: Math.min(Math.max(Math.floor(Number(o.quantity) || 1), 1), 20) };
      }
      return { ref: String(x ?? '').trim(), quantity: 1 };
    })
    .filter((l) => l.ref);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const HOW_TO_BUY =
  'AliExpress has no link that puts several items in a shopper\'s cart at once. Open each buyUrl in step order in the browser where the person will pay, add the item to the AliExpress cart, then pay once in that cart. AliExpress credits the purchase to the browser that arrived through buyUrl.';

/**
 * The products a person chose, made into one AliExpress order: the buy link for
 * each in step order, the subtotal and, for Israel, the import tax if the items
 * arrive in one parcel. Every link is the affiliate /api/go redirect.
 */
export async function orderForAgent(input: unknown, region: string, deps: OrderForAgentDeps): Promise<OrderForAgentResult> {
  const lines = linesOf(input).slice(0, MAX_ORDER_PRODUCTS * 2);
  const wanted: Line[] = [];
  const unresolved: string[] = [];
  for (const line of lines) {
    const ref = parseProductRef(line.ref);
    const id = ref ? ('id' in ref ? ref.id : await resolveShortLink(ref.shortUrl, deps.fetchImpl)) : null;
    if (!id) {
      unresolved.push(line.ref);
      continue;
    }
    const same = wanted.find((w) => w.ref === id);
    if (same) same.quantity = Math.min(same.quantity + line.quantity, 20);
    else if (wanted.length < MAX_ORDER_PRODUCTS) wanted.push({ ref: id, quantity: line.quantity });
  }
  if (!wanted.length) {
    return { ok: false, error: 'bad_input', message: `Send 1 to ${MAX_ORDER_PRODUCTS} AliExpress product links or item ids.` };
  }

  const loaded = await Promise.all(
    wanted.map(async (w) => ({
      ...w,
      product: await deps.getProduct(w.ref, region).catch(() => null),
      history: deps.getHistory ? await deps.getHistory(w.ref, region).catch(() => [] as PricePoint[]) : [],
    }))
  );
  const found = loaded.filter((l): l is typeof l & { product: SearchProduct } => !!l.product && l.product.price > 0);
  if (!found.length) {
    return { ok: false, error: 'not_found', message: 'AliExpress returned none of these products for this region. They may have ended or not ship here.' };
  }

  const config = getRegion(region);
  const items: AgentOrderItem[] = found.map((l, i) => ({
    ...agentProduct(l.product, region, computeVerdict({ priceNow: l.product.price, rating: l.product.rating, history: l.history })),
    step: i + 1,
    quantity: l.quantity,
    freeShipping: !!l.product.freeShipping,
  }));

  let israelTax: AgentOrder['israelTax'] = null;
  if (config.currency === 'ILS' || region === 'il' || region === 'ru') {
    const est = estimateKitLandedCost(found.map((l) => ({ price: l.product.price * l.quantity, currency: l.product.currency, freeShipping: true })));
    if (est) {
      israelTax = {
        exempt: est.dutyFree,
        vatIls: round2(est.vatIls),
        totalIls: round2(est.totalIls),
        thresholdUsd: DUTY_FREE_THRESHOLD_USD,
        rulesChecked: IL_IMPORT_RULES_CHECKED,
        note: 'Tax is assessed per parcel. Items that arrive in separate parcels are each judged against the threshold on their own. Shipping is not included.',
      };
    }
  }

  return {
    ok: true,
    region,
    currency: config.currency,
    items,
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    subtotal: round2(items.reduce((s, i) => s + i.price * i.quantity, 0)),
    israelTax,
    howToBuy: HOW_TO_BUY,
    notFound: [...unresolved, ...loaded.filter((l) => !found.includes(l as never)).map((l) => l.ref)],
  };
}
