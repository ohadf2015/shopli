/**
 * Reverse-prompting a rising TikTok video: a model looks at its frames and timing, then writes a
 * 15-second video prompt that uses the same structure (hook, beats, pacing) for the AliExpress
 * listing on our page. The source's footage, people, voice and text are never reused; the product
 * comes only from the listing's own photos, and the video shows only what the listing title states.
 */

export const CLIP_SECONDS = 15;
export const MAX_PROMPT_CHARS = 2500;

export interface SourceShape {
  duration: number;
  /** Seconds at which the picture cuts. */
  cuts: number[];
  /** Words spoken in the first seconds, if any. */
  hook: string;
}

export function videoPromptInstructions(shape: SourceShape, product: { title: string; region: string }): string {
  return `The images are frames, in order, from a short shopping video that is gaining views fast. It runs ${Math.round(shape.duration)} seconds and cuts at ${shape.cuts.length ? shape.cuts.map((c) => `${c}s`).join(', ') : 'no point (one shot)'}.${shape.hook ? ` Its first words: "${shape.hook}".` : ''}

1. Describe its structure in one short paragraph: the opening hook, each beat, camera framing and movement, setting type and pacing.
2. Write a prompt for an AI video model (Seedance 2.0) that makes a NEW ${CLIP_SECONDS}-second vertical 9:16 video with that same structure, compressed to ${CLIP_SECONDS} seconds with a timestamp per beat, about this product: "${product.title}". The product's look comes from the reference photos given to the video model, so describe it only as "the product from the reference photos" plus its type.
Rules for the prompt: no person from the frames (hands only, or a new generic person seen from behind); no on-screen text, captions, logos, watermarks or brand names; every use shown is one the product title names, word for word, so when the title names one use, the beats show that one use in different places; no invented feature, result or before-and-after claim; write the prompt in English and do not copy the title into it; realistic phone-camera look; natural ambient sound, no speech. At most ${MAX_PROMPT_CHARS} characters.

Answer ONLY with JSON: {"structure": "...", "prompt": "..."}`;
}

export function parseVideoPrompt(reply: string): { structure: string; prompt: string } | null {
  const m = /\{[\s\S]*\}/.exec(reply || '');
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    const prompt = String(j.prompt || '').trim();
    if (prompt.length < 200 || prompt.length > MAX_PROMPT_CHARS) return null;
    return { structure: String(j.structure || '').trim(), prompt };
  } catch {
    return null;
  }
}
