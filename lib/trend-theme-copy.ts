/** Words every trend theme page shares (components/TrendThemeView.tsx). */
export const THEME_REGIONS = ['us', 'uk', 'eu', 'il'];
export const MIN_ORDERS = 100;
export const MIN_RATING = 90;

export interface ThemeCopy {
  start: string; pick: string; kit: (n: number, total: string) => string; sections: string; check: string; empty: string; retry: string;
  why: string; readOn: (when: string) => string; source: string; how: string; howBody: string; faq: string; costQ: string;
  costA: (n: number, total: string, when: string) => string; note: string; more: string; hubTitle: string;
}

export const THEME_COPY: Record<'en' | 'he', ThemeCopy> = {
  en: {
    start: 'Start here',
    pick: 'Our pick',
    kit: (n, total) => `One pick from each of the ${n} sections: ${total} before shipping.`,
    sections: 'Jump to',
    check: 'Check before ordering',
    empty: 'Prices did not load here.',
    retry: 'Reload the page',
    why: 'Why it is trending',
    readOn: (when) => `Read on ${when}.`,
    source: 'Source',
    how: 'How we pick',
    howBody: `Every listing here has at least ${MIN_ORDERS} orders and ${MIN_RATING}% positive feedback on AliExpress. Our pick in each section is the best rated of them, giving more weight to listings with many orders, and it costs between half and twice the middle price.`,
    faq: 'Questions',
    costQ: 'What does it cost to get one of everything?',
    costA: (n, total, when) => `Our pick from each of the ${n} sections adds up to ${total} before shipping, at the prices checked on ${when}.`,
    note: 'Buy buttons open AliExpress, and we may earn a commission at no extra cost to you. A price can be for the smallest size or pack on the listing. AliExpress ships from overseas, so check the delivery estimate at checkout before you rely on a date.',
    more: 'More trends right now',
    hubTitle: 'What people are searching for now',
  },
  he: {
    start: 'מתחילים כאן',
    pick: 'הבחירה שלנו',
    kit: (n, total) => `בחירה אחת מכל אחד מ-${n} החלקים: ${total} לפני משלוח.`,
    sections: 'לדלג אל',
    check: 'לבדוק לפני שמזמינים',
    empty: 'המחירים לא נטענו כאן.',
    retry: 'לרענן את הדף',
    why: 'למה זה בטרנד',
    readOn: (when) => `נבדק ב-${when}.`,
    source: 'מקור',
    how: 'איך אנחנו בוחרים',
    howBody: `לכל מוצר כאן יש לפחות ${MIN_ORDERS} הזמנות ו-${MIN_RATING}% משוב חיובי באליאקספרס. הבחירה שלנו בכל חלק היא המוצר עם הדירוג הגבוה ביותר, עם משקל גדול יותר למוצרים עם הרבה הזמנות, ובמחיר שבין חצי מהמחיר האמצעי לפי שניים ממנו.`,
    faq: 'שאלות',
    costQ: 'כמה עולה לקנות אחד מכל דבר?',
    costA: (n, total, when) => `הבחירה שלנו מכל אחד מ-${n} החלקים מסתכמת ב-${total} לפני משלוח, לפי המחירים שנבדקו ב-${when}.`,
    note: 'כפתורי הקנייה פותחים את אליאקספרס, ויכול להיות ששופלי תקבל עמלה ללא עלות נוספת עבורכם. המחיר יכול להיות של הגודל או החבילה הקטנים ביותר במודעה. אליאקספרס שולחת מחו"ל, ולכן בדקו את מועד ההגעה בקופה לפני שסומכים על תאריך.',
    more: 'עוד טרנדים עכשיו',
    hubTitle: 'מה מחפשים עכשיו',
  },
};
export const themeCopy = (lang: string): ThemeCopy => (lang === 'he' ? THEME_COPY.he : THEME_COPY.en);
