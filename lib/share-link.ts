/** Where a share button sends the link. */
export type ShareChannel = 'whatsapp' | 'telegram' | 'native' | 'copy';

/** The page's address marked with the channel it was shared through, so visits from shares can be counted. */
export function shareLink(url: string, channel: ShareChannel): string {
  const to = new URL(url);
  to.searchParams.set('utm_source', channel === 'native' || channel === 'copy' ? 'share' : channel);
  to.searchParams.set('utm_medium', 'share');
  return to.toString();
}

/** The chat app offered first: Telegram for Russian readers, WhatsApp for everyone else. */
export const chatFor = (lang: string): 'whatsapp' | 'telegram' => (lang === 'ru' ? 'telegram' : 'whatsapp');

export function chatShareUrl(chat: 'whatsapp' | 'telegram', title: string, url: string, description?: string): string {
  const link = shareLink(url, chat);
  if (chat === 'telegram') return `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(title)}`;
  return `https://wa.me/?text=${encodeURIComponent(`${description ? `${title} — ${description}` : title}\n\n${link}`)}`;
}
