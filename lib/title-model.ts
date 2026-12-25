/** The model call shared by the jobs that rewrite seller titles. */

export interface ModelRoute { url: string; key: string; model: string }

/** Vercel AI Gateway first (the function's own OIDC token), then OpenRouter. The gateway allows 5 requests a minute per model. */
export function modelRoutes(oidc: string | string[] | undefined): ModelRoute[] {
  const gateway = (typeof oidc === 'string' && oidc) || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  const router = process.env.OPENROUTER_API_KEY;
  const out: ModelRoute[] = [];
  for (const model of ['google/gemini-2.5-flash', 'google/gemini-2.5-flash-lite']) {
    if (gateway) out.push({ url: 'https://ai-gateway.vercel.sh/v1/chat/completions', key: gateway, model });
  }
  if (router) out.push({ url: 'https://openrouter.ai/api/v1/chat/completions', key: router, model: 'deepseek/deepseek-v4-flash' });
  return out;
}

export async function askModel(route: ModelRoute, prompt: string): Promise<string> {
  try {
    const res = await fetch(route.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${route.key}`, 'Content-Type': 'application/json' },
      // reasoning off: otherwise the token budget goes on chain-of-thought and no JSON arrives.
      body: JSON.stringify({ model: route.model, temperature: 0, max_tokens: 3000, reasoning: { enabled: false }, messages: [{ role: 'user', content: prompt }] }),
      // A hung provider must not eat the function's whole deadline.
      signal: AbortSignal.timeout(60_000),
    });
    const data: any = await res.json().catch(() => null);
    const text = data?.choices?.[0]?.message?.content || '';
    if (!text) console.warn('[titles] no answer', route.model, res.status, String(data?.error?.message || '').slice(0, 160));
    return text;
  } catch (e: any) {
    console.warn('[titles] model call failed', route.model, e?.name || 'error');
    return '';
  }
}
