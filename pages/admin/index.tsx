import type { ReactNode } from 'react';
import type { AdminOverview, ListRow } from '../../lib/admin-overview';
import AdminShell, { CARD, LoadState, useAdminData } from '../../components/admin/AdminShell';
import DayBars from '../../components/admin/DayBars';
import { money } from '../../components/admin/money';
import { adminPage, type AdminPageProps } from '../../lib/admin-session';

export const getServerSideProps = adminPage;

const n = (v: number) => v.toLocaleString('en-US');
const time = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Stat({ label, value, note, href }: { label: string; value: ReactNode; note: ReactNode; href?: string }) {
  return (
    <div className={CARD}>
      <h2 className="text-sm text-gray-600">{href ? <a href={href} className="underline">{label}</a> : label}</h2>
      <div className="mt-1 text-3xl font-bold">{value}</div>
      <p className="mt-1 text-sm text-gray-600">{note}</p>
    </div>
  );
}

function TopList({ title, rows }: { title: string; rows: ListRow[] }) {
  return (
    <section className={CARD}>
      <h2 className="font-bold">{title}</h2>
      <p className="text-sm text-gray-600">Buy clicks on Shopli, last 7 days</p>
      {rows.length === 0 && <p className="mt-3 text-sm text-gray-600">No buy clicks in the last 7 days.</p>}
      <ol className="mt-2 text-sm">
        {rows.map((r) => (
          <li key={r.href ?? r.label} className="flex justify-between gap-4 border-t border-gray-100 py-1.5">
            {r.href ? <a href={r.href} target="_blank" rel="noreferrer" className="underline truncate">{r.label}</a> : <span>{r.label}</span>}
            <span className="tabular-nums">{n(r.clicks)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const change = (now: number, before: number | null) =>
  before == null ? 'The 7 days before are not fully recorded.' : `${n(before)} in the 7 days before.`;

function Overview() {
  const { data: d, error, loading, reload } = useAdminData<AdminOverview>('/api/admin/overview');
  const country = new Intl.DisplayNames(['en'], { type: 'region' });
  const named = (code: string) => (/^[A-Z]{2}$/.test(code) ? country.of(code) ?? code : code);
  const month = d?.orders.windows.find((w) => w.days === 30)?.currencies ?? [];
  const week = d?.orders.windows.find((w) => w.days === 7)?.currencies ?? [];
  const orders = (list: typeof month) => list.reduce((a, c) => a + c.orders, 0);
  return (
    <>
      <LoadState error={error} loading={loading} hasData={!!d} reload={reload} />
      {d && (
        <>
          <p className="mt-1 text-sm text-gray-600">Read {time(d.readAt)}. <button className="underline" onClick={reload} disabled={loading}>{loading ? 'Refreshing' : 'Refresh'}</button></p>
          {d.attention.length > 0 && (
            <ul role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{d.attention.map((a) => <li key={a}>{a}</li>)}</ul>
          )}
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="Buy clicks, last 7 days" value={n(d.clicks.last7)} note={change(d.clicks.last7, d.clicks.prior7)} />
            <Stat label="Orders, last 30 days" href="/admin/earnings" value={n(orders(month))} note={`${n(orders(week))} in the last 7 days. Invalid orders are left out.`} />
            <Stat label="Estimated commission, last 30 days" href="/admin/earnings" value={month.length ? month.map((c) => <div key={c.currency}>{money(c.commissionCents, c.currency)}</div>) : 'None'} note={month.length ? `On ${month.map((c) => money(c.gmvCents, c.currency)).join(' and ')} of orders.` : 'No orders yet.'} />
            <Stat label="Confirmed sign-ups" href="/admin/signups" value={n(d.signups.active)} note={`Of ${n(d.signups.total)} in all. ${n(d.signups.waiting)} not confirmed, ${n(d.signups.unsubscribed)} unsubscribed, ${n(d.signups.new7)} new this week.`} />
            <Stat label="Products on a price alert" href="/admin/signups" value={n(d.alerts.products)} note={`Checked daily for confirmed sign-ups. ${n(d.alerts.emailed)} price drop ${d.alerts.emailed === 1 ? 'email' : 'emails'} sent so far.`} />
            <Stat label="Arrivals from AI assistants, last 7 days" value={n(d.assistants.last7)} note={`Product pages only${d.assistants.bySource.length ? `: ${d.assistants.bySource.map((s) => `${s.source} ${n(s.n)}`).join(', ')}` : ''}.`} />
          </div>
          <section className={`mt-4 ${CARD}`}>
            <h2 className="font-bold">Buy clicks per day</h2>
            <p className="text-sm text-gray-600">
              {n(d.clicks.last30)} clicks on Shopli&apos;s own pages in the last 30 days, by UTC day. Another {n(d.clicks.shared7)} came through shared links (Telegram, assistants) in the last 7 days. Copied links opened by scripts are left out of both.
            </p>
            <DayBars days={d.clicks.days} unit="clicks" />
          </section>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <TopList title="Most clicked products" rows={d.topProducts} />
            <TopList title="Where buyers are" rows={d.topCountries.map((c) => ({ ...c, label: named(c.label) }))} />
          </div>
          <p className="mt-6 text-sm text-gray-600">
            Visitor numbers are not kept in Shopli&apos;s own database. See <a className="underline" href="https://growthradar.app" target="_blank" rel="noreferrer">Growth Radar</a> or <a className="underline" href="https://eu.posthog.com" target="_blank" rel="noreferrer">PostHog</a>.
          </p>
        </>
      )}
    </>
  );
}

export default function AdminPage({ signedIn, down }: AdminPageProps) {
  return <AdminShell signedIn={signedIn} down={down} current="/admin" title="Overview"><Overview /></AdminShell>;
}
