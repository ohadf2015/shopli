import { SITE_URL } from './seo';
import { getRegion } from './regions';
import { buildCompareRows, buildCompareShareUrl, pickBestCompareProduct, MAX_COMPARE_PRODUCTS, MIN_COMPARE_PRODUCTS } from './product-compare';
import { computeVerdict, type PricePoint } from './verdict';
import { agentProduct, AGENT_UTM, parseProductRef, resolveShortLink, type AgentProduct } from './agent';
import type { SearchProduct } from './aliexpress';

export interface CompareForAgentDeps {
  getProduct: (id: string, region: string) => Promise<SearchProduct | null>;
  getHistory: (id: string, region: string) => Promise<PricePoint[]>;
  fetchImpl?: typeof fetch;
}

export interface AgentComparison {
  ok: true;
  region: string;
  currency: string;
  /** Every product carries `buyUrl`, the affiliate buy link. */
  products: AgentProduct[];
  /** One row per spec; `values` line up with `products`; `bestProductId` is set where one product is clearly ahead. */
  comparison: Array<{ key: string; label: string; values: string[]; bestProductId: string | null }>;
  pick: { id: string; title: string; url: string; buyUrl: string | null; reason: string } | null;
  /** The same comparison as a Shopli page. */
  comparePage: string;
  notFound: string[];
}

export type CompareForAgentResult =
  | AgentComparison
  | { ok: false; error: 'bad_input' | 'not_found'; message: string };

/** Accepts an array, or one string with ids or links separated by commas, spaces or newlines. */
function inputsOf(input: unknown): string[] {
  if (Array.isArray(input)) return input.map((x) => String(x ?? '').trim()).filter(Boolean);
  return String(input ?? '')
    .split(/[\s,|]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** Side-by-side comparison of 2 to 4 AliExpress products, each with its price verdict and affiliate buy link. */
export async function compareForAgent(input: unknown, region: string, deps: CompareForAgentDeps): Promise<CompareForAgentResult> {
  const raw = inputsOf(input).slice(0, MAX_COMPARE_PRODUCTS * 2);
  const ids: string[] = [];
  const unresolved: string[] = [];
  for (const item of raw) {
    const ref = parseProductRef(item);
    const id = ref ? ('id' in ref ? ref.id : await resolveShortLink(ref.shortUrl, deps.fetchImpl)) : null;
    if (!id) unresolved.push(item);
    else if (!ids.includes(id)) ids.push(id);
  }
  const wanted = ids.slice(0, MAX_COMPARE_PRODUCTS);
  if (wanted.length < MIN_COMPARE_PRODUCTS) {
    return { ok: false, error: 'bad_input', message: `Send ${MIN_COMPARE_PRODUCTS} to ${MAX_COMPARE_PRODUCTS} different AliExpress product links or item ids.` };
  }

  const loaded = await Promise.all(
    wanted.map(async (id) => ({ id, product: await deps.getProduct(id, region), history: await deps.getHistory(id, region).catch(() => [] as PricePoint[]) }))
  );
  const found = loaded.filter((l): l is typeof l & { product: SearchProduct } => !!l.product && l.product.price > 0);
  const notFound = [...unresolved, ...loaded.filter((l) => !found.includes(l as never)).map((l) => l.id)];
  if (found.length < MIN_COMPARE_PRODUCTS) {
    return { ok: false, error: 'not_found', message: 'AliExpress returned fewer than two of these products for this region. They may have ended or not ship here.' };
  }

  const config = getRegion(region);
  const products = found.map((l) => l.product);
  const rows = buildCompareRows(products, config.currencySymbol);
  const best = pickBestCompareProduct(products, rows);
  const agentProducts = found.map((l) =>
    agentProduct(l.product, region, computeVerdict({ priceNow: l.product.price, rating: l.product.rating, history: l.history }))
  );
  const winner = best ? agentProducts[best.index] : null;
  const compareUrl = buildCompareShareUrl(SITE_URL, region, found.map((l) => l.id));

  return {
    ok: true,
    region,
    currency: config.currency,
    products: agentProducts,
    comparison: rows.map((r) => ({
      key: r.key,
      label: r.label.en,
      values: r.display,
      bestProductId: r.differs && r.bestIndex !== null ? found[r.bestIndex].id : null,
    })),
    pick: winner && best
      ? {
          id: winner.id,
          title: winner.title,
          url: winner.url,
          buyUrl: winner.buyUrl,
          reason: best.wins > 0 ? `Best value on ${best.wins} of the compared specs.` : 'Lowest price of the set; the specs are otherwise level.',
        }
      : null,
    comparePage: `${compareUrl}${compareUrl.includes('?') ? '&' : '?'}${AGENT_UTM}`,
    notFound,
  };
}
