import type { PickPost } from './telegram';

/**
 * Post 191 of the Israeli channel (30 December 2026) named a cocktail muddler and its mixing spoon only as "mixing spoon".
 * The text and the three buttons are the post's own, with the name put right. The picture has no name on it.
 */
const ID = '1005007038413195';
const NAME = 'מועך וכף ערבוב לקוקטיילים LMETJMA';
const PRICES = '₪10.39 במקום ₪20.19';
const PAGE = `https://www.tryshopli.com/il/product/${ID}`;

export const CORRECTION: { messageId: number; post: Pick<PickPost, 'caption' | 'buttons'> } = {
  messageId: 191,
  post: {
    caption: [
      `📉 <b>${PRICES}: ${NAME}</b>`,
      '',
      'עד 25 בדצמבר המחיר היה ₪20.19, ומאז הוא ירד ב-49%.',
      'זה המחיר הנמוך ביותר ב-11 הימים שבהם רשמנו אותו.',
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
