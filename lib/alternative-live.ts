import { getProductsByIds, searchAliExpress, type SearchProduct } from './aliexpress';
import { filterQuality } from './quality';
import { rankByQuery } from './search-rank';
import { rateLimiter } from './rate-limit';
import { HE_SUGGESTIONS, alternativeQuery, isStoreUrl, keepTheProduct, mentionsBrand, resolveStoreLink, titleFromStoreUrl } from './alternative';

export type AlternativeResult =
  | { ok: true; label: string; query: string; products: SearchProduct[] }
  | { ok: false; error: 'no_name' | 'brand_only' | 'none_found' | 'no_translation'; label?: string };

const HEBREW_RE = /[֐-׿]/;
const translated = new Map<string, string>();
/** New Hebrew texts one instance sends to a model in a day. */
export const TRANSLATIONS_A_DAY = 200;
const mayTranslate = rateLimiter(TRANSLATIONS_A_DAY, TRANSLATIONS_A_DAY / 86_400);

/**
 * AliExpress keyword search only understands English, and the brand and
 * accessory filters read English titles. Hebrew input is translated once
 * (bounded, cached); on any failure the search simply finds nothing.
 */
async function toEnglish(text: string, gatewayToken?: string): Promise<string | null> {
  if (!HEBREW_RE.test(text)) return text;
  const known = HE_SUGGESTIONS[text.trim()] || translated.get(text);
  if (known) return known;
  if (!mayTranslate('all')) {
    console.warn('[alternative] daily translations used up');
    return null;
  }
  const prompt = `Translate this Hebrew product description into a short English shopping search (2-7 words). Keep brand names as they are. Reply with the English words only.\n\n${text.slice(0, 200)}`;
  // Vercel AI Gateway first (authenticated by the function's own OIDC token), then OpenRouter.
  const gateway = gatewayToken || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  const routes: Array<[string, string | undefined, string, number]> = [
    ['https://ai-gateway.vercel.sh/v1/chat/completions', gateway, 'google/gemini-2.5-flash-lite', 4000],
    ['https://ai-gateway.vercel.sh/v1/chat/completions', gateway, 'google/gemini-2.5-flash', 4000],
    ['https://openrouter.ai/api/v1/chat/completions', process.env.OPENROUTER_API_KEY, 'deepseek/deepseek-v4-flash', 4000],
  ];
  for (const [url, key, model, ms] of routes) {
    if (!key) continue;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, temperature: 0, max_tokens: 40, messages: [{ role: 'user', content: prompt }] }),
        signal: AbortSignal.timeout(ms),
      });
      const data: any = await res.json().catch(() => null);
      const out = String(data?.choices?.[0]?.message?.content || '')
        .replace(/["'`\n]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (out && !HEBREW_RE.test(out) && out.length <= 80) {
        if (translated.size >= 2000) translated.clear();
        translated.set(text, out);
        return out;
      }
      console.warn('[alternative] translate failed', model, res.status, String(data?.error?.message || '').slice(0, 120));
    } catch (e: any) {
      console.warn('[alternative] translate failed', model, e?.name || 'error');
    }
  }
  return null;
}

/** Card titles, prices and buy links as the region's product page shows them; past the cap, the search's own. */
async function asProductPages(products: SearchProduct[], region: string, capMs: number): Promise<SearchProduct[]> {
  const lookups = Promise.all(
    products.map((p) =>
      getProductsByIds([p.id], region, { asOnPage: true })
        .then((r) => r.find((f) => f.id === p.id) || null)
        .catch(() => null)
    )
  );
  const found = await Promise.race([lookups, new Promise<null>((r) => setTimeout(() => r(null), capMs))]);
  if (!found) return products;
  return products.map((p, i) => {
    const f = found[i];
    if (!f || !(f.price > 0)) return p;
    return { ...p, title: f.title, price: f.price, originalPrice: f.originalPrice, currency: f.currency, affiliateLink: f.affiliateLink || p.affiliateLink };
  });
}

export async function findAlternatives(input: string, region: string, limit = 8, gatewayToken?: string): Promise<AlternativeResult> {
  const raw = input.trim().slice(0, 500);
  if (!raw) return { ok: false, error: 'no_name' };
  let name = raw;
  let fromUrl = false;
  const store = isStoreUrl(raw.match(/https?:\/\/\S+/)?.[0] || raw);
  if (store) {
    const resolved = await resolveStoreLink(store);
    const title = resolved && titleFromStoreUrl(resolved);
    if (!title) return { ok: false, error: 'no_name' };
    name = title;
    fromUrl = true;
  }
  const english = await toEnglish(name, gatewayToken);
  if (!english) return { ok: false, error: 'no_translation', label: name };
  const q = alternativeQuery(english, fromUrl);
  if (!q) return { ok: false, error: 'brand_only', label: name };

  // A long name rarely matches a listing word for word; fall back to its first words.
  const words = q.query.split(' ');
  const tries = [...new Set([q.query, words.slice(0, 3).join(' '), words.slice(0, 2).join(' ')])].filter((t) => t.length >= 3);
  let clean: SearchProduct[] = [];
  for (const query of tries) {
    const found = await searchAliExpress(query, region, 40, 'EN').catch(() => [] as SearchProduct[]);
    const unbranded = filterQuality(found).filter((p) => !mentionsBrand(p.title, q.brands));
    clean = rankByQuery(keepTheProduct(unbranded, query), q.query).slice(0, limit);
    if (clean.length >= 3) break;
  }
  if (!clean.length) return { ok: false, error: 'none_found', label: name };
  return { ok: true, label: name, query: q.query, products: await asProductPages(clean, region, 3500) };
}
