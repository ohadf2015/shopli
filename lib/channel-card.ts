import { SITE_URL } from './seo';

/** The drawn pictures of the Hebrew channel's daily extra post (pages/api/og/channel.tsx). */
export type ChannelCard =
  /** One photo whose price the reader guesses. */
  | { kind: 'guess'; image: string }
  /** Two photos, the first on the right: which one costs more. */
  | { kind: 'versus'; images: [string, string] }
  /** One photo with its orders a day, usual and now. */
  | { kind: 'jump'; image: string; usual: number; now: number }
  /** Numbered photos with their prices, under a title. */
  | { kind: 'list'; title: string; items: Array<{ image: string; price: number }> };

export const LIST_MAX = 5;

export function channelCardUrl(card: ChannelCard): string {
  const q = new URLSearchParams({ kind: card.kind });
  if (card.kind === 'list') {
    q.set('title', card.title);
    card.items.forEach((i) => { q.append('image', i.image); q.append('price', i.price.toFixed(2)); });
  } else if (card.kind === 'versus') {
    card.images.forEach((image) => q.append('image', image));
  } else {
    q.append('image', card.image);
    if (card.kind === 'jump') { q.set('usual', String(card.usual)); q.set('now', String(card.now)); }
  }
  return `${SITE_URL}/api/og/channel?${q}`;
}

/** The card an address asks for, or null when anything it needs is missing. */
export function readChannelCard(q: URLSearchParams): ChannelCard | null {
  const images = q.getAll('image').filter(Boolean);
  const kind = q.get('kind');
  if (kind === 'guess') return images.length === 1 ? { kind, image: images[0] } : null;
  if (kind === 'versus') return images.length === 2 ? { kind, images: [images[0], images[1]] } : null;
  if (kind === 'jump') {
    const [usual, now] = [Number(q.get('usual')), Number(q.get('now'))];
    return images.length === 1 && usual > 0 && now > usual ? { kind, image: images[0], usual, now } : null;
  }
  if (kind === 'list') {
    const prices = q.getAll('price').map(Number);
    const title = q.get('title') || '';
    if (!title || images.length < 3 || images.length > LIST_MAX || prices.length !== images.length || !prices.every((p) => p > 0)) return null;
    return { kind, title, items: images.map((image, i) => ({ image, price: prices[i] })) };
  }
  return null;
}
