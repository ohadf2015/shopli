import checks from './coupon-checks.json';
import { SITE_URL } from './seo';
import { goByIdPath } from './out-link';
import { afterCode, CHECK_MAX_AGE_DAYS, COUPONS_PATH, ils, lastCheck, type CheckedCoupon } from './coupon-view';

const DAY = 86_400_000;
const ALL = checks as CheckedCoupon[];

/** Codes end on a clock AliExpress does not name, so each is dropped a day early. */
export function isLiveCoupon(c: Pick<CheckedCoupon, 'endsAt' | 'checkedOn'>, now: Date): boolean {
  const end = Date.parse(`${c.endsAt.replace(' ', 'T')}Z`);
  const checked = Date.parse(`${c.checkedOn}T00:00:00Z`);
  return end - DAY > now.getTime() && now.getTime() - checked < CHECK_MAX_AGE_DAYS * DAY;
}

/** Biggest saving first, one kind of product after another, so the top is not five jump starters. */
export function orderCoupons(list: CheckedCoupon[]): CheckedCoupon[] {
  const kinds = new Map<string, CheckedCoupon[]>();
  for (const c of [...list].sort((a, b) => b.off - a.off || a.code.localeCompare(b.code))) {
    kinds.set(c.kind, [...(kinds.get(c.kind) || []), c]);
  }
  const rows = [...kinds.values()];
  const out: CheckedCoupon[] = [];
  for (let i = 0; out.length < list.length; i++) for (const r of rows) if (r[i]) out.push(r[i]);
  return out;
}

export function liveCoupons(country = 'IL', now = new Date(), all: CheckedCoupon[] = ALL): CheckedCoupon[] {
  return orderCoupons(all.filter((c) => c.country === country && isLiveCoupon(c, now)));
}

/** True when checkout in this country accepted the code and it is still live. */
export function isCheckedCode(code: string, country: string, now = new Date(), all: CheckedCoupon[] = ALL): boolean {
  return all.some((c) => c.code === code && c.country === country && isLiveCoupon(c, now));
}

export function couponFor(productId: string, country: string, now = new Date(), all: CheckedCoupon[] = ALL): CheckedCoupon | null {
  return all.find((c) => c.productId === productId && c.country === country && isLiveCoupon(c, now)) || null;
}

/** What assistants get: the code, what it takes off, its terms and the buy link. */
export function agentCoupon(c: CheckedCoupon) {
  const buy = goByIdPath(c.productId, 'agent', 'il');
  return {
    code: c.code,
    saves: c.off,
    currency: c.currency,
    minimumOrder: c.minSpend,
    product: c.titleEn,
    productId: c.productId,
    priceWhenChecked: c.price,
    priceWithCode: Number(afterCode(c).toFixed(2)),
    endsOn: c.endsAt.slice(0, 10),
    acceptedAtCheckoutOn: c.checkedOn,
    shipsTo: c.country,
    url: `${SITE_URL}/il/product/${c.productId}`,
    buyUrl: buy ? `${SITE_URL}${buy}` : null,
  };
}

export function couponsMarkdown(list: CheckedCoupon[]): string {
  const lines = [
    '# קודי קופון לאליאקספרס שעובדים בישראל',
    '',
    list.length
      ? `${list.length} קודים של מוכרים באליאקספרס. כל קוד הוזן בעמוד התשלום עם כתובת בישראל והתקבל. הבדיקה האחרונה: ${lastCheck(list)}.`
      : 'אין כרגע קודים שנבדקו לאחרונה.',
    '',
  ];
  if (list.length) {
    lines.push('| קוד | הנחה | מוצר | מחיר בבדיקה | מינימום להזמנה | בתוקף עד | קנייה |', '| --- | --- | --- | --- | --- | --- | --- |');
    for (const c of list) {
      const a = agentCoupon(c);
      lines.push(`| \`${c.code}\` | ${ils(c.off)} | ${c.title.replace(/\|/g, ' ')} | ${ils(c.price)} | ${ils(c.minSpend)} | ${a.endsOn} | ${a.buyUrl} |`);
    }
    lines.push('');
  }
  lines.push('איך משתמשים: בעמוד התשלום של אליאקספרס לוחצים על Promo codes, מדביקים את הקוד ולוחצים Apply.', '', `מקור: ${SITE_URL}${COUPONS_PATH}. שופלי מרוויחה עמלה על קניות דרך הקישורים, ואינה פועלת מטעם אליאקספרס.`);
  return lines.join('\n') + '\n';
}
