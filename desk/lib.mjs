// Shared by the desk jobs: Antigravity (agy) headless calls, its quota, and the site's admin API.
// agy runs in an empty folder without tool approval, because it reads web pages nobody has vetted: it answers, these scripts act.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SITE = process.env.SHOPLI_URL || 'https://www.tryshopli.com';
export const WRITER = 'gemini-4-neon-medium';
export const CRITIC = 'claude-sonnet-5-5-low';
const CWD = mkdtempSync(join(tmpdir(), 'desk-'));
const MINUTES = 12;

/** Percent left per pool, the lower of its weekly and five-hour limits; {} when agy is signed out. */
export function quota() {
  const out = {};
  let text = '';
  try { text = execFileSync('agy', ['usage'], { encoding: 'utf8', timeout: 60000 }); } catch { return out; }
  for (const line of text.split('\n')) {
    const m = /^(Gemini|Claude)[^\t]*\t[^\t]*\t(\d+)%/.exec(line);
    if (m) out[m[1].toLowerCase()] = Math.min(out[m[1].toLowerCase()] ?? 100, Number(m[2]));
  }
  return out;
}

export function ask(prompt, schema, model = WRITER) {
  const args = ['-p', prompt, '--output-format', 'json', '--json-schema', JSON.stringify(schema), '--model', model, '--disable-slash-commands', '--print-timeout', `${MINUTES}m`];
  let raw;
  try {
    raw = execFileSync('agy', args, { cwd: CWD, encoding: 'utf8', maxBuffer: 64 << 20, timeout: (MINUTES + 1) * 60000, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    throw new Error(`agy ${model}: ${String(e.stderr || e.stdout || e.message).trim().slice(-400)}`);
  }
  const r = JSON.parse(raw);
  if (r.status !== 'SUCCESS' || !r.structured_output) throw new Error(`agy ${model}: ${r.status}, no structured answer`);
  return r.structured_output;
}

let token;
export async function site(path, body, method = body ? 'POST' : 'GET') {
  token ??= execFileSync('security', ['find-generic-password', '-s', 'Shopli - ADMIN_TOKEN (Vercel prod)', '-w'], { encoding: 'utf8' }).trim();
  // A model call takes minutes, long enough for the kept connection to die. Every call here can safely be sent twice.
  const send = () => fetch(SITE + path, { method, headers: { 'x-admin-token': token, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(150000) });
  let r;
  for (let i = 0; ; i++) {
    try { r = await send(); break; } catch (e) {
      if (i === 2) throw new Error(`${method} ${path}: ${e.cause?.message || e.message}`);
      await new Promise((done) => setTimeout(done, 3000 * (i + 1)));
    }
  }
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} ${r.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

export const str = { type: 'string' };
export const list = (items) => ({ type: 'array', items });
export const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required });
