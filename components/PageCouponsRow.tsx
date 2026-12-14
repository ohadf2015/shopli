import CouponTicket from './CouponTicket';
import type { PageCoupons } from '../lib/coupon-topics';

/** Checked codes that fit a Hebrew guide, collection or deals page. */
export default function PageCouponsRow({ topic, coupons, placement }: PageCoupons & { placement: string }) {
  return (
    <section className="py-8" dir="rtl" aria-labelledby="page-coupons">
      <div className="flex items-end justify-between gap-4 mb-4">
        <h2 id="page-coupons" className="text-xl font-bold m-0" style={{ color: 'var(--shopli-navy)' }}>קוד קופון {topic}, נבדק בישראל</h2>
        <a href="/il/coupons" className="text-sm font-semibold shrink-0 underline" style={{ color: 'var(--shopli-ink)' }}>לכל הקופונים</a>
      </div>
      <div className={`grid gap-4 sm:grid-cols-2${coupons.length > 2 ? ' lg:grid-cols-3' : ''}`}>
        {coupons.map((c) => <CouponTicket key={c.code} c={c} placement={placement} />)}
      </div>
    </section>
  );
}
