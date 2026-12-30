import type { PickPost } from './telegram';

/**
 * Post 179 of the Israeli channel (26 December 2026) had a wrong machine-translated name.
 * The text and the three buttons are the post's own, with the name put right. The picture has no Hebrew on it.
 */
const ID = '1005013255285817';
const NAME = 'צעצועי נחום תקום קטנים';
const PAGE = `https://www.tryshopli.com/il/product/${ID}`;

/** Shopli's logo, in place of a picture with AliExpress's name on it. */
export const CHANNEL_PICTURE = 'https://www.tryshopli.com/telegram-channel.jpg';

export const CORRECTION: { messageId: number; post: Pick<PickPost, 'caption' | 'buttons'> } = {
  messageId: 179,
  post: {
    caption: [
      '🚀 <b>מזנק עכשיו</b>',
      `<b>${NAME}</b>`,
      '',
      '💰 <b>₪12.39</b>',
      '🔥 138 נמכרים ביום במקום 13 בדרך כלל',
      '🇮🇱 עד $75, בלי מע״מ ומכס',
      '',
      'שופלי מרוויחה עמלה כשקונים דרך הקישורים.',
      '',
      '#נמכר_עכשיו #חיות_מחמד #אלי_אקספרס',
    ].join('\n'),
    buttons: [
      { text: '🛒 לקנייה באליאקספרס', url: `https://www.tryshopli.com/api/go?id=${ID}&src=telegram&pid=${ID}&region=il` },
      { text: '📊 היסטוריית המחיר בשופלי', url: `${PAGE}?utm_source=telegram&utm_medium=channel` },
      {
        text: '↗️ לשלוח לחבר',
        url: `https://t.me/share/url?url=${encodeURIComponent(`${PAGE}?utm_source=telegram&utm_medium=share`)}&text=${encodeURIComponent(NAME)}`,
      },
    ],
  },
};
