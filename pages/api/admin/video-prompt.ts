import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { NAME_MODELS } from '../../../lib/trend-page-build';
import { parseVideoPrompt, videoPromptInstructions, type SourceShape } from '../../../lib/video-prompt';
import { tagged } from '../../../lib/call-source';

export const config = { maxDuration: 90, api: { bodyParser: { sizeLimit: '4mb' } } };

const MAX_FRAMES = 8;

/**
 * POST { frames: base64 JPEG[], shape: SourceShape, product: { title, region } } from the local social
 * runner (social/trend-video.mjs). Returns { structure, prompt } for a 15-second clip of our listing.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const oidc = req.headers['x-vercel-oidc-token'];
  const key = (typeof oidc === 'string' && oidc) || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!key) return res.status(503).json({ error: 'no AI Gateway token' });
  const frames: string[] = (Array.isArray(req.body?.frames) ? req.body.frames : []).filter((f: unknown) => typeof f === 'string' && /^[A-Za-z0-9+/=]+$/.test(f)).slice(0, MAX_FRAMES);
  const shape: SourceShape = { duration: Number(req.body?.shape?.duration) || 0, cuts: (req.body?.shape?.cuts || []).map(Number).filter(Number.isFinite).slice(0, 30), hook: String(req.body?.shape?.hook || '').slice(0, 300) };
  const title = String(req.body?.product?.title || '').slice(0, 200);
  if (!frames.length || !title) return res.status(400).json({ error: 'frames and product.title are required' });
  const content = [
    { type: 'text', text: videoPromptInstructions(shape, { title, region: String(req.body?.product?.region || '') }) },
    ...frames.map((f) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${f}` } })),
  ];
  let data: any = null;
  let last = '';
  for (const model of NAME_MODELS.slice(0, 2)) {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, temperature: 0.3, max_tokens: 2000, reasoning: { enabled: false }, messages: [{ role: 'user', content }] }),
      signal: AbortSignal.timeout(40_000),
    }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: String(e) } }) }) as any);
    const body: any = await r.json().catch(() => null);
    if (r.ok) { data = body; break; }
    last = `${model} ${r.status} ${String(body?.error?.message || '').slice(0, 160)}`;
  }
  if (!data) return res.status(502).json({ error: `model ${last}` });
  const out = parseVideoPrompt(String(data?.choices?.[0]?.message?.content || ''));
  if (!out) return res.status(502).json({ error: 'the model gave no usable prompt' });
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(out);
}

export default tagged('admin', handler);
