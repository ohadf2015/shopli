import type { Pick } from './picks';
import { sniffImageType } from './image-sniff';
import { cdnImage } from './img';
import { SITE_URL } from './seo';
import { headlineTitle, shortTitle } from './titles';

/** The daily English posts on tryshopli.bsky.social, sent by /api/cron/bluesky-daily over the AT Protocol. */

const SERVICE = 'https://bsky.social/xrpc';
const MAX_GRAPHEMES = 300;
const MAX_THUMB_BYTES = 1_000_000;
const DISCLOSURE = 'Shopli earns a commission when you buy through these links.';

const REASON: Record<Pick['reason'], string> = {
  surging: 'This one is selling fast.',
  price_drop: 'The price of this one has dropped.',
  bestseller: 'This one is a best seller.',
};

interface Facet {
  index: { byteStart: number; byteEnd: number };
  features: Array<{ $type: 'app.bsky.richtext.facet#tag'; tag: string }>;
}

export interface BlueskyPost {
  text: string;
  facets: Facet[];
  card: { uri: string; title: string; description: string };
  photo: string;
}

export const graphemes = (text: string): number => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].length;

/** Bluesky counts positions in UTF-8 bytes, not characters. Tags are the last line of the post. */
function tagFacets(text: string, tags: string[]): Facet[] {
  let at = text.length - tags.map((t) => `#${t}`).join(' ').length;
  return tags.map((tag) => {
    const byteStart = Buffer.byteLength(text.slice(0, at));
    at += tag.length + 2;
    return { index: { byteStart, byteEnd: byteStart + Buffer.byteLength(`#${tag}`) }, features: [{ $type: 'app.bsky.richtext.facet#tag', tag }] };
  });
}

/** "Men's Grooming" as MensGrooming. Null when nothing usable is left. */
function categoryTag(category: string): string | null {
  const tag = category.replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  return tag && !/^\d+$/.test(tag) && tag.length <= 24 && tag !== 'AliExpress' ? tag : null;
}

function measuredFact(p: Pick, money: (n: number) => string): string {
  const n = (x: number) => Math.round(x).toLocaleString('en-US');
  if (p.reason === 'price_drop' && p.priceMedian) {
    return `That is ${p.dropPct}% below the usual price of ${money(p.priceMedian)} over the last ${p.spanDays} days.`;
  }
  if (p.reason === 'surging') {
    return `About ${n(p.recentPerDay)} are sold a day${p.perDay >= 1 ? `, up from ${n(p.perDay)} on a usual day` : ''}.`;
  }
  return `About ${n(p.perDay)} are sold a day.`;
}

export function buildBlueskyPost(region: string, p: Pick, currencySymbol: string): BlueskyPost {
  const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const fact = measuredFact(p, money);
  const tags = ['AliExpress', categoryTag(p.category)].filter((t): t is string => !!t);
  const compose = (name: string) =>
    [REASON[p.reason], `${name}\nIt costs ${money(p.price)} on AliExpress. ${fact}`, DISCLOSURE, tags.map((t) => `#${t}`).join(' ')].join('\n\n');

  const full = headlineTitle(p.title);
  let title = full;
  for (let max = 60; graphemes(compose(title)) > MAX_GRAPHEMES && max >= 10; max -= 10) title = shortTitle(full, max);
  const text = compose(title);
  return {
    text,
    facets: tagFacets(text, tags),
    card: {
      uri: `${SITE_URL}/${region}/product/${p.productId}?utm_source=bluesky&utm_medium=social`,
      title,
      description: `${money(p.price)} on AliExpress. See its price history on Shopli.`,
    },
    photo: p.imageUrl,
  };
}

export interface Session { did: string; accessJwt: string }

async function call(method: string, init: { headers?: Record<string, string>; body: BodyInit }): Promise<any> {
  const res = await fetch(`${SERVICE}/${method}`, { method: 'POST', ...init, signal: AbortSignal.timeout(15_000) });
  const json: any = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${res.status}: ${json?.message || json?.error || 'no reason given'}`);
  return json;
}

const asJson = (body: unknown, session?: Session) => ({
  headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.accessJwt}` } : {}) },
  body: JSON.stringify(body),
});

export async function signIn(identifier: string, password: string): Promise<Session> {
  const session = await call('com.atproto.server.createSession', asJson({ identifier, password }));
  if (!session?.did || !session?.accessJwt) throw new Error('createSession gave no session');
  return { did: session.did, accessJwt: session.accessJwt };
}

const isWebp = (b: Uint8Array) => Buffer.from(b.subarray(0, 4)).toString() === 'RIFF' && Buffer.from(b.subarray(8, 12)).toString() === 'WEBP';

/** The product photo as an uploaded blob, or null: the card then goes out without a picture. */
async function uploadThumb(photo: string, session: Session): Promise<unknown> {
  try {
    for (const width of [960, 480]) {
      const res = await fetch(cdnImage(photo, width), { headers: { Accept: 'image/jpeg,image/png;q=0.9' }, signal: AbortSignal.timeout(8_000) });
      if (!res.ok) continue;
      const bytes = new Uint8Array(await res.arrayBuffer());
      const type = sniffImageType(bytes) ?? (isWebp(bytes) ? 'image/webp' : null);
      if (!type || bytes.byteLength > MAX_THUMB_BYTES) continue;
      const uploaded = await call('com.atproto.repo.uploadBlob', { headers: { 'Content-Type': type, Authorization: `Bearer ${session.accessJwt}` }, body: bytes });
      return uploaded?.blob ?? null;
    }
  } catch (e) {
    console.warn('bluesky photo not uploaded', String(e).slice(0, 200));
  }
  return null;
}

export async function sendBlueskyPost(post: BlueskyPost, session: Session): Promise<{ ok: boolean; error?: string; timedOut?: boolean }> {
  const thumb = await uploadThumb(post.photo, session);
  try {
    await call('com.atproto.repo.createRecord', asJson({
      repo: session.did,
      collection: 'app.bsky.feed.post',
      record: {
        $type: 'app.bsky.feed.post',
        text: post.text,
        facets: post.facets,
        langs: ['en'],
        createdAt: new Date().toISOString(),
        embed: { $type: 'app.bsky.embed.external', external: { ...post.card, ...(thumb ? { thumb } : {}) } },
      },
    }, session));
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'bluesky request failed', timedOut: e?.name === 'TimeoutError' };
  }
}
