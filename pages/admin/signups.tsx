import { useState } from 'react';
import type { AlertItem, Signup } from '../../lib/signups-admin';
import { getRegion } from '../../lib/regions';
import { alertBelow } from '../../lib/price-drop-rule';
import AdminShell, { CARD, LoadState, useAdminData } from '../../components/admin/AdminShell';
import { adminPage, type AdminPageProps } from '../../lib/admin-session';

export const getServerSideProps = adminPage;

const VIEWS = [
  { key: 'all', label: 'Everyone', has: () => true },
  { key: 'alerts', label: 'Price alerts', has: (s: Signup) => s.wantsAlerts },
  { key: 'deals', label: 'Deals by email', has: (s: Signup) => !s.wantsAlerts },
] as const;

function day(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

function status(s: Signup): string {
  if (s.status === 'active') return 'Confirmed';
  if (s.status === 'unsubscribed') return 'Unsubscribed';
  return s.confirmSentAt ? `Not confirmed, email sent ${day(s.confirmSentAt)}` : 'Not confirmed, no email sent';
}

function itemLine(it: AlertItem, sym: string): string {
  const parts = [
    it.target != null ? `Alert at ${sym}${it.target.toFixed(2)}` : it.baseline != null ? `Alert under ${sym}${alertBelow(it.baseline).toFixed(2)}` : 'No price recorded yet',
  ];
  if (it.lastPrice != null) parts.push(`last price ${sym}${it.lastPrice.toFixed(2)}${it.lastCheckedAt ? ` on ${day(it.lastCheckedAt)}` : ''}`);
  if (it.alertedAt) parts.push(`emailed ${day(it.alertedAt)}`);
  return parts.join(', ');
}

function Signups() {
  const { data, error, loading, reload } = useAdminData<{ signups: Signup[]; total: number }>('/api/admin/signups');
  const [view, setView] = useState<(typeof VIEWS)[number]['key']>('all');
  const all = data?.signups ?? [];
  const shown = all.filter(VIEWS.find((v) => v.key === view)!.has);
  const count = (st: Signup['status']) => shown.filter((s) => s.status === st).length;
  return (
    <>
      <LoadState error={error} loading={loading} hasData={!!data} reload={reload} />
      {data && (
        <section className={`mt-5 ${CARD}`}>
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {VIEWS.map((v) => (
              <button key={v.key} aria-pressed={v.key === view} onClick={() => setView(v.key)} className={`min-h-[44px] px-4 rounded-lg border text-sm ${v.key === view ? 'bg-[#141414] text-white border-[#141414]' : 'border-gray-400'}`}>
                {v.label} ({all.filter(v.has).length})
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-gray-600">
            {count('active')} confirmed, {count('waiting_confirm')} not confirmed, {count('unsubscribed')} unsubscribed. Only confirmed sign-ups get price checks and email.
            {data.total > all.length && ` Showing the newest ${all.length} of ${data.total}.`}
          </p>
          {shown.length === 0 && <p className="mt-4 text-sm text-gray-600">Nobody here yet.</p>}
          <ul className="mt-3">
            {shown.map((s) => (
              <li key={s.email + s.region} className="border-t border-gray-200 py-3">
                <div className="flex flex-wrap justify-between gap-x-4">
                  <span className="font-semibold [overflow-wrap:anywhere]">{s.email}</span>
                  <span className={`text-sm ${s.status === 'active' ? 'text-green-700' : 'text-gray-600'}`}>{status(s)}</span>
                </div>
                <p className="text-sm text-gray-600">Signed up {day(s.subscribedAt)} on the {s.region.toUpperCase()} site{s.country ? `, from ${s.country}` : ''}</p>
                {s.items.length > 0 && (
                  <ul className="mt-2 space-y-2 text-sm">
                    {s.items.map((it) => (
                      <li key={it.productId} className="pl-3 border-l-2 border-gray-200">
                        <a className="underline line-clamp-1 [overflow-wrap:anywhere]" href={`/${s.region}/product/${it.productId}`} target="_blank" rel="noreferrer">{it.title ?? `Product ${it.productId}`}</a>
                        <span className="text-gray-600">{itemLine(it, getRegion(s.region).currencySymbol)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function SignupsPage({ signedIn, down }: AdminPageProps) {
  return <AdminShell signedIn={signedIn} down={down} current="/admin/signups" title="Sign-ups and price alerts"><Signups /></AdminShell>;
}
