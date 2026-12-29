import type { PickPost } from './telegram';

/**
 * Post 187 of the Israeli channel (29 December 2026) called a pair of USB heating pads "heated gloves" and quoted a
 * stored order count over twice the one AliExpress gives for the product itself. The text and the three
 * buttons are the post's own, with the name and the count put right.
 */
const ID = '1005007171289073';
const NAME = 'רפידות חימום USB לכפפות';
const PRICES = '₪6.19 במקום ₪11.59';
const PAGE = `https://www.tryshopli.com/il/product/${ID}`;

export const CORRECTION: { messageId: number; post: Pick<PickPost, 'caption' | 'buttons'> } = {
  messageId: 187,
  post: {
    caption: [
      `📉 <b>${PRICES}: ${NAME}</b>`,
      '',
      'עד 26 בדצמבר המחיר היה ₪11.59, ומאז הוא ירד ב-47%.',
      'הוזמן באליאקספרס יותר מ-480 פעמים.',
      '',
      'המחיר נבדק הבוקר, לפני משלוח. שופלי מרוויחה עמלה כשקונים דרך הקישורים.',
      '',
      '#ירידת_מחיר #אלי_אקספרס',
    ].join('\n'),
    buttons: [
      { text: '🛒 לקנייה באליאקספרס', url: `https://www.tryshopli.com/api/go?id=${ID}&src=telegram&pid=${ID}&region=il` },
      { text: '📊 היסטוריית המחיר בשופלי', url: `${PAGE}?utm_source=telegram&utm_medium=channel` },
      {
        text: '↗️ לשלוח לחבר',
        url: `https://t.me/share/url?url=${encodeURIComponent(`${PAGE}?utm_source=telegram&utm_medium=share`)}&text=${encodeURIComponent(`${NAME}: ${PRICES}`)}`,
      },
    ],
  },
};
