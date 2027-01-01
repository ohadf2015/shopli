import { useState } from 'react';
import type { EarningsSummary } from '../../lib/affiliate-orders';
import { money } from '../../components/admin/money';
import AdminShell, { CARD, LoadState, useAdminData } from '../../components/admin/AdminShell';
import { adminPage, type AdminPageProps } from '../../lib/admin-session';

export const getServerSideProps = adminPage;

type SyncStatus = { lastRun: { at: string; ok: boolean; errors: string[]; clicks: number | null } | null; lastOkAt: string | null };
type EarningsResponse = { sync: SyncStatus; windows: Array<{ days: number; currencies: EarningsSummary[] }> };
type Bucket = { orders: number; gmvCents: number; commissionCents: number };

function BucketTable({ title, rows, currency }: { title: string; rows: Record<string, Bucket>; currency: string }) {
  const entries = Object.entries(rows).sort((a, b) => b[1].commissionCents - a[1].commissionCents);
  if (!entries.length) return null;
  return (
    <div className="mt-4">
      <h4 className="text-sm font-semibold mb-1" style={{ color: '#1e293b' }}>{title}</h4>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-gray-500"><th className="font-medium">Name</th><th className="font-medium pl-2 text-right">Orders</th><th className="font-medium pl-2 text-right">GMV</th><th className="font-medium pl-2 text-right">Commission</th></tr></thead>
        <tbody>
          {entries.map(([k, b]) => (
            <tr key={k} className="border-t border-gray-100">
              <td className="py-1 pr-2 [overflow-wrap:anywhere]">{k}</td>
              <td className="py-1 pl-2 text-right whitespace-nowrap">{b.orders}</td>
              <td className="py-1 pl-2 text-right whitespace-nowrap">{money(b.gmvCents, currency)}</td>
              <td className="py-1 pl-2 text-right whitespace-nowrap">{money(b.commissionCents, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EarningsPanel() {
  const { data, error, loading, reload } = useAdminData<EarningsResponse>('/api/admin/earnings');
  const [days, setDays] = useState(30);
  const win = data?.windows.find((w) => w.days === days);
  return (
    <section className={`mt-6 ${CARD}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {data && (
          <div className="flex gap-2">
            {[30, 90].map((d) => (
              <button key={d} aria-pressed={d === days} onClick={() => setDays(d)} className={`min-h-[44px] text-sm px-4 rounded-lg border ${d === days ? 'bg-[#141414] text-white border-[#141414]' : 'border-gray-300'}`}>
                Last {d} days
              </button>
            ))}
          </div>
        )}
      </div>

      <LoadState error={error} loading={loading} hasData={!!data} reload={reload} />

      {data && (
        <p className="mt-2 text-xs text-gray-500">
          AliExpress affiliate orders by order date. GMV is what buyers paid, in the currency AliExpress settles in. Commission is the estimate AliExpress reports; invalid orders are left out of the totals.
          {data.sync.lastOkAt ? ` Last successful sync ${new Date(data.sync.lastOkAt).toLocaleString()}.` : ' No successful sync yet.'}
          {data.sync.lastRun?.clicks != null ? ` Buy clicks on record at that sync: ${data.sync.lastRun.clicks}.` : ''}
        </p>
      )}
      {data?.sync.lastRun && !data.sync.lastRun.ok && (
        <div className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          The last sync on {new Date(data.sync.lastRun.at).toLocaleString()} failed, so these numbers may be out of date.
          <ul className="mt-1 list-disc pl-5 text-xs">
            {data.sync.lastRun.errors.slice(0, 5).map((e) => <li key={e} className="[overflow-wrap:anywhere]">{e}</li>)}
          </ul>
        </div>
      )}
      {win && win.currencies.length === 0 && <p className="mt-4 text-sm text-gray-600">No orders in the last {days} days.</p>}
      {win?.currencies.map((s) => (
        <div key={s.currency} className="mt-5 [&+&]:mt-8 [&+&]:border-t [&+&]:border-[#141414] [&+&]:pt-6">
          <div className="grid grid-cols-3 gap-3">
            <div><div className="text-xs text-gray-500">Orders</div><div className="text-xl font-bold">{s.total.orders}</div></div>
            <div><div className="text-xs text-gray-500">GMV</div><div className="text-xl font-bold">{money(s.total.gmvCents, s.currency)}</div></div>
            <div><div className="text-xs text-gray-500">Est. commission</div><div className="text-xl font-bold">{money(s.total.commissionCents, s.currency)}</div></div>
          </div>
          {s.invalid > 0 && <p className="mt-1 text-xs text-gray-500">{s.invalid} invalid order{s.invalid === 1 ? '' : 's'} not counted.</p>}
          <BucketTable title="By status" rows={s.byStatus} currency={s.currency} />
          <BucketTable title="By ship-to country" rows={s.byCountry} currency={s.currency} />
          {Object.keys(s.byTrackingId).length > 1 && <BucketTable title="By tracking id" rows={s.byTrackingId} currency={s.currency} />}
          <BucketTable title="How the order ties to a Shopli visit" rows={s.byAttribution || {}} currency={s.currency} />
          <BucketTable title="By Shopli page clicked within 7 days before the order" rows={s.byPage} currency={s.currency} />
          {s.topProducts.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-semibold mb-1" style={{ color: '#1e293b' }}>Top products</h4>
              <ol className="text-sm space-y-1">
                {s.topProducts.map((p) => (
                  <li key={p.productId} className="flex justify-between gap-3 border-t border-gray-100 pt-1">
                    <a href={p.href} className="underline truncate">{p.title || p.productId}</a>
                    <span className="whitespace-nowrap text-gray-600">{p.orders} {p.orders === 1 ? 'order' : 'orders'}, {money(p.commissionCents, s.currency)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

export default function EarningsPage({ signedIn, down }: AdminPageProps) {
  return <AdminShell signedIn={signedIn} down={down} current="/admin/earnings" title="Earnings"><EarningsPanel /></AdminShell>;
}
