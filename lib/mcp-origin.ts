import { SITE_URL } from './seo';

/**
 * Origin check for the MCP endpoint. Agents and MCP clients that run outside a
 * browser (Claude, ChatGPT, Cursor, SDKs, curl) send no Origin header and are
 * always let through. A browser attaches Origin to every cross-site request, so
 * only a page on this allowlist may call the endpoint from a user's browser.
 *
 * Extra origins can be added without a deploy of code through the
 * MCP_ALLOWED_ORIGINS environment variable (comma separated).
 */

const BUILT_IN = [
  'https://claude.ai',
  'https://www.claude.ai',
  'https://chatgpt.com',
  'https://chat.openai.com',
  'https://www.perplexity.ai',
  'https://cursor.com',
  'https://www.cursor.com',
  'https://vercel.com',
];

function originOf(value: string): string | null {
  try {
    const u = new URL(value);
    return u.origin === 'null' ? null : u.origin;
  } catch {
    return null;
  }
}

export function allowedMcpOrigins(extra: string | undefined = process.env.MCP_ALLOWED_ORIGINS): string[] {
  const site = originOf(SITE_URL);
  const siteHost = site ? new URL(site).host.replace(/^www\./, '') : '';
  return [
    ...(site ? [site] : []),
    ...(siteHost ? [`https://${siteHost}`, `https://www.${siteHost}`] : []),
    ...BUILT_IN,
    ...(extra || '').split(',').map((o) => originOf(o.trim())).filter((o): o is string => !!o),
  ];
}

function isLocal(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  } catch {
    return false;
  }
}

/** True when the request may proceed: no Origin header at all, or an allowlisted one (local development included). */
export function mcpOriginAllowed(origin: string | string[] | undefined, allowed: string[] = allowedMcpOrigins()): boolean {
  const value = Array.isArray(origin) ? origin[0] : origin;
  if (value === undefined || value === '') return true;
  const o = originOf(value);
  if (!o) return false;
  return allowed.includes(o) || isLocal(o);
}
