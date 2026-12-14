import { NAME_MODELS } from './trend-page-build';
import { parseProductTypes } from './tiktok-signals';

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

/** One answer per item, from a JSON array or an object keyed "1".."n"; null when any answer is missing, since a short reply cannot be matched to its items. */
export function completeAnswers(reply: string, count: number): string[] | null {
  const m = /\[[\s\S]*\]|\{[\s\S]*\}/.exec(reply || '');
  let data: any;
  try {
    data = m ? JSON.parse(m[0]) : null;
  } catch {
    return null;
  }
  if (!data) return null;
  const answers = Array.isArray(data) ? data : Array.from({ length: count }, (_, i) => data[String(i + 1)]);
  if (answers.length !== count || answers.some((a) => typeof a !== 'string')) return null;
  return parseProductTypes(JSON.stringify(answers), count);
}

/** One batched product-type naming call on the AI Gateway, each model in turn within `budgetMs` overall; throws when none gives a complete answer. */
export async function askProductTypes(content: Part[], count: number, key: string, { attemptMs = 45_000, budgetMs = 90_000 } = {}): Promise<string[]> {
  const failed: string[] = [];
  const until = Date.now() + budgetMs;
  for (const model of NAME_MODELS) {
    const left = until - Date.now();
    if (left < 1000) {
      failed.push(`${model} not asked: out of time`);
      continue;
    }
    const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, temperature: 0, max_tokens: 500 + count * 20, reasoning: { enabled: false }, messages: [{ role: 'user', content }] }),
      signal: AbortSignal.timeout(Math.min(attemptMs, left)),
    }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: String(e) } }) }) as any);
    const data: any = await res.json().catch(() => null);
    const types = res.ok ? completeAnswers(String(data?.choices?.[0]?.message?.content || ''), count) : null;
    if (types) return types;
    failed.push(`${model} ${res.status} ${res.ok ? 'incomplete answer' : String(data?.error?.message || '').slice(0, 100)}`);
  }
  throw new Error(`naming failed: ${failed.join('; ')}`);
}
