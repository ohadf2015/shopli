import Head from 'next/head';
import type { NextPage } from 'next';
import { useState } from 'react';
import type { EarningsSummary } from '../../lib/affiliate-orders';
import type { TrendMonitor } from '../../lib/trend-monitor';
import type { AlertSubscriber } from '../../lib/price-alert-admin';
import { getRegion } from '../../lib/regions';
import { alertBelow } from '../../lib/price-drop-rule';

/** robots.txt only asks crawlers not to fetch; this is what keeps it out of the index. */
const NoIndex = () => (
  <Head>
    <meta name="robots" content="noindex, nofollow" />
  </Head>
);

const LINKS: Array<{ href: string; label: string; desc: string; icon?: string }> = [
  {
    href: '/admin/import',
    label: 'Bulk CSV Import',
    desc: 'Upload a CSV of collections to batch-add 5-10 feed products per row.',
    icon: '📥',
  },
  {
    href: '/admin/aliexpress-calls',
    label: 'AliExpress calls',
    desc: 'Calls and refusals today and yesterday, and how old the saved prices are.',
  },
];

type SyncStatus = { lastRun: { at: string; ok: boolean; errors: string[]; clicks: number | null } | null; lastOkAt: string | null };
type EarningsResponse = { sync: SyncStatus; windows: Array<{ days: number; currencies: EarningsSummary[] }> };
type Bucket = { orders: number; gmvCents: number; commissionCents: number };

function money(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}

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
  const [token, setToken] = useState('');
  const [data, setData] = useState<EarningsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState(30);

  const load = async (t: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/earnings', { headers: { 'x-admin-token': t } });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) throw new Error('Token rejected.');
      if (!res.ok) throw new Error(body.error || `Request failed (${res.status}).`);
      setData(body);
    } catch (e: any) {
      setData(null);
      setError(e?.message || 'Could not load earnings.');
    } finally {
      setLoading(false);
    }
  };

  const win = data?.windows.find((w) => w.days === days);

  return (
    <section className="mt-10 bg-white rounded-xl border border-[#141414] p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-bold" style={{ color: '#1e293b' }}>Earnings</h2>
        {data && (
          <div className="flex gap-2">
            {[30, 90].map((d) => (
              <button key={d} onClick={() => setDays(d)} className={`text-sm px-3 py-1 rounded-full border ${d === days ? 'bg-[#141414] text-white border-[#141414]' : 'border-gray-300'}`}>
                Last {d} days
              </button>
            ))}
          </div>
        )}
      </div>

      {!data && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); load(token); }}>
          <input type="password" autoComplete="current-password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Admin token" aria-label="Admin token" className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          <button type="submit" disabled={!token || loading} className="px-4 py-2 rounded-lg bg-[#141414] text-white text-sm disabled:opacity-50">
            {loading ? 'Loading' : 'Show'}
          </button>
        </form>
      )}
      {error && (
        <p className="mt-3 text-sm text-red-700">
          {error}{' '}
          {token && <button className="underline" onClick={() => load(token)}>Retry</button>}
        </p>
      )}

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
        <div key={s.currency} className="mt-4">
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
                    <span className="whitespace-nowrap text-gray-600">{p.orders} · {money(p.commissionCents, s.currency)}</span>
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

type LearnedRow = { key: string; title?: string; impressions: number; clicks: number; ctr: number; boost: number };
type LearningRegion = {
  region: string;
  baseline: { impressions: number; clicks: number; ctr: number } | null;
  categories: { boosted: LearnedRow[]; penalized: LearnedRow[] };
  products: { boosted: LearnedRow[]; penalized: LearnedRow[] };
  breakdown: Array<{ dim: string; key: string; impressions: number; clicks: number }>;
};

function LearnedList({ title, rows, region }: { title: string; rows: LearnedRow[]; region?: string }) {
  if (!rows.length) return null;
  return (
    <div className="mt-2">
      <h4 className="text-xs font-semibold text-gray-500">{title}</h4>
      <ul className="text-sm">
        {rows.map((r) => (
          <li key={r.key} className="flex justify-between gap-3 border-t border-gray-100 py-0.5">
            {region ? <a href={`/${region}/product/${r.key}`} className="underline truncate">{r.title || r.key}</a> : <span className="truncate">{r.key}</span>}
            <span className="whitespace-nowrap text-gray-600">expected boost (before exploration) ×{r.boost.toFixed(2)} · {r.clicks}/{r.impressions} · {r.ctr}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LearningPanel() {
  const [token, setToken] = useState('');
  const [data, setData] = useState<{ windowDays: number; regions: LearningRegion[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/learning', { headers: { 'x-admin-token': token } });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) throw new Error('Token rejected.');
      if (!res.ok) throw new Error(body.error || `Request failed (${res.status}).`);
      setData(body);
    } catch (e: any) {
      setData(null);
      setError(e?.message || 'Could not load learning stats.');
    } finally {
      setLoading(false);
    }
  };

  const active = data?.regions.filter((r) => r.baseline) ?? [];

  return (
    <section className="mt-10 bg-white rounded-xl border border-[#141414] p-5">
      <h2 className="text-lg font-bold" style={{ color: '#1e293b' }}>What the homepage ranking learned</h2>
      {!data && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); load(); }}>
          <input type="password" autoComplete="current-password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Admin token" aria-label="Admin token" className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          <button type="submit" disabled={!token || loading} className="px-4 py-2 rounded-lg bg-[#141414] text-white text-sm disabled:opacity-50">
            {loading ? 'Loading' : 'Show'}
          </button>
        </form>
      )}
      {error && (
        <p className="mt-3 text-sm text-red-700">
          {error} {token && <button className="underline" onClick={load}>Retry</button>}
        </p>
      )}
      {data && (
        <p className="mt-2 text-xs text-gray-500">
          Card views (at least half on screen) and clicks on the homepage rails over the last {data.windowDays} days, recent days weighted more (weekly half-life). A boost multiplies a product&apos;s score, between ×0.75 and ×1.4; with no data the order is unchanged. Counts are recency-weighted clicks/views.
        </p>
      )}
      {data && active.length === 0 && <p className="mt-4 text-sm text-gray-600">No card views recorded yet, so every region still ranks exactly as before.</p>}
      {active.map((r) => (
        <div key={r.region} className="mt-5 border-t border-gray-200 pt-3">
          <h3 className="text-base font-semibold" style={{ color: '#1e293b' }}>
            {r.region.toUpperCase()} <span className="text-sm font-normal text-gray-500">{r.baseline!.clicks.toFixed(1)} clicks / {r.baseline!.impressions.toFixed(1)} views · baseline {r.baseline!.ctr}%</span>
          </h3>
          <div className="grid sm:grid-cols-2 gap-x-6">
            <LearnedList title="Boosted categories" rows={r.categories.boosted} />
            <LearnedList title="Penalized categories" rows={r.categories.penalized} />
            <LearnedList title="Boosted products" rows={r.products.boosted} region={r.region} />
            <LearnedList title="Penalized products" rows={r.products.penalized} region={r.region} />
          </div>
          {r.breakdown.length > 0 && (
            <p className="mt-2 text-xs text-gray-600 [overflow-wrap:anywhere]">
              {['country', 'device', 'price_band', 'discount_band'].map((dim) => {
                const rows = r.breakdown.filter((b) => b.dim === dim);
                return rows.length ? <span key={dim} className="block">{dim}: {rows.map((b) => `${b.key} ${b.clicks}/${b.impressions}`).join(', ')}</span> : null;
              })}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}

function TrendsPanel() {
  const [token, setToken] = useState('');
  const [data, setData] = useState<TrendMonitor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = async (t: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/trend-monitor', { headers: { 'x-admin-token': t } });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) throw new Error('Token rejected.');
      if (!res.ok) throw new Error(body.error || `Request failed (${res.status}).`);
      setData(body);
    } catch (e: any) {
      setData(null);
      setError(e?.message || 'Could not load trends.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <section className="mt-10 bg-white rounded-xl border border-[#141414] p-5">
      <h2 className="text-lg font-bold" style={{ color: '#1e293b' }}>Trends</h2>
      {!data && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); load(token); }}>
          <input type="password" autoComplete="current-password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Admin token" aria-label="Admin token" className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          <button type="submit" disabled={!token || loading} className="px-4 py-2 rounded-lg bg-[#141414] text-white text-sm disabled:opacity-50">{loading ? 'Loading' : 'Show'}</button>
        </form>
      )}
      {error && <p className="mt-3 text-sm text-red-700">{error} {token && <button className="underline" onClick={() => load(token)}>Retry</button>}</p>}
      {data && (
        <div className="mt-3 text-sm">
          {data.alerts.length > 0 && (
            <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
              <ul className="list-disc pl-5">{data.alerts.map((a) => <li key={a} className="[overflow-wrap:anywhere]">{a}</li>)}</ul>
            </div>
          )}
          <h3 className="mt-4 font-semibold">Sources</h3>
          <table className="w-full"><tbody>
            {data.sources.map((s) => <tr key={s.source} className="border-t border-gray-100"><td className="py-1">{s.source}</td><td className="text-right pl-2 text-gray-500">{s.run ? `ran ${s.run.ranAt.slice(0, 10)}, read ${s.run.read}` : ''}</td><td className="text-right pl-2">last find {s.last ?? 'never'}</td><td className="text-right pl-2">{s.lastDay} / day</td><td className="text-right pl-2">{s.lastWeek} / week</td></tr>)}
          </tbody></table>
          <h3 className="mt-4 font-semibold">Rising on TikTok this week</h3>
          {data.rising.length ? <ul className="mt-1">{data.rising.slice(0, 15).map((r) => <li key={r.keyword}><a className="underline" href={r.url} rel="noreferrer" target="_blank">{r.keyword}</a> <span className="text-gray-500">{r.viewsPerDay.toLocaleString('en-US')} views a day</span></li>)}</ul> : <p className="text-gray-500">None recorded.</p>}
          <h3 className="mt-4 font-semibold">Live pages ({data.live.length})</h3>
          <table className="w-full"><tbody>
            {data.live.map((p) => <tr key={p.region + p.slug} className="border-t border-gray-100"><td className="py-1"><a className="underline" href={`/${p.region}/trend/${p.slug}`}>{p.region}/{p.slug}</a></td><td className="text-gray-500 pl-2">{p.source}</td><td className="text-right pl-2">{p.liveOn}</td><td className="text-right pl-2">{p.pushedOn ? `pushed ${p.pushedOn}` : <span className="text-red-700">not pushed</span>}</td><td className="text-right pl-2">{p.daysToLive != null ? `${p.daysToLive}d to live` : ''}</td></tr>)}
          </tbody></table>
          <h3 className="mt-4 font-semibold">Held pages ({data.held.count})</h3>
          <ul className="mt-1 text-gray-700">{data.held.problems.map((p) => <li key={p.problem}>{p.pages} × {p.problem}</li>)}</ul>
        </div>
      )}
    </section>
  );
}


const STATUS_LABEL: Record<AlertSubscriber['status'], string> = {
  active: 'Active',
  waiting_confirm: 'Not confirmed yet',
  unsubscribed: 'Unsubscribed',
};

function day(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
}

function PriceAlertsPanel() {
  const [token, setToken] = useState('');
  const [data, setData] = useState<AlertSubscriber[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = async (t: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/price-alerts', { headers: { 'x-admin-token': t } });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) throw new Error('Token rejected.');
      if (!res.ok) throw new Error(body.error || `Request failed (${res.status}).`);
      setData(body.subscribers);
    } catch (e: any) {
      setData(null);
      setError(e?.message || 'Could not load price alerts.');
    } finally {
      setLoading(false);
    }
  };
  const active = data?.filter((s) => s.status === 'active').length ?? 0;
  return (
    <section className="mt-10 bg-white rounded-xl border border-[#141414] p-5">
      <h2 className="text-lg font-bold" style={{ color: '#1e293b' }}>Price alerts</h2>
      {!data && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); load(token); }}>
          <input type="password" autoComplete="current-password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Admin token" aria-label="Admin token" className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          <button type="submit" disabled={!token || loading} className="px-4 py-2 rounded-lg bg-[#141414] text-white text-sm disabled:opacity-50">{loading ? 'Loading' : 'Show'}</button>
        </form>
      )}
      {error && <p className="mt-3 text-sm text-red-700">{error} {token && <button className="underline" onClick={() => load(token)}>Retry</button>}</p>}
      {data && (
        <div className="mt-3 text-sm">
          <p className="text-gray-600">{active} active of {data.length} sign-ups. Only active ones get the daily check.</p>
          {data.length === 0 && <p className="mt-2 text-gray-500">Nobody has signed up yet.</p>}
          <ul className="mt-2">
            {data.map((s) => {
              const sym = getRegion(s.region).currencySymbol;
              return (
                <li key={s.email + s.region} className="border-t border-gray-100 py-2">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-medium [overflow-wrap:anywhere]">{s.email}</span>
                    <span className={s.status === 'active' ? 'text-green-700' : 'text-gray-500'}>{STATUS_LABEL[s.status]}</span>
                  </div>
                  <div className="text-xs text-gray-500">{s.region.toUpperCase()}{s.country ? `, from ${s.country}` : ''}, signed up {day(s.subscribedAt)}</div>
                  <ul className="mt-1">
                    {s.items.map((it) => (
                      <li key={it.productId} className="flex flex-wrap justify-between gap-2">
                        <a className="underline" href={`/${s.region}/product/${it.productId}`} target="_blank" rel="noreferrer">{it.productId}</a>
                        <span className="text-gray-600">
                          {it.target != null ? `alert at ${sym}${it.target.toFixed(2)}` : it.baseline != null ? `alert under ${sym}${alertBelow(it.baseline).toFixed(2)}` : 'no price recorded yet'}
                          {it.lastPrice != null && `, last ${sym}${it.lastPrice.toFixed(2)} on ${day(it.lastCheckedAt)}`}
                          {it.alertedAt && `, emailed ${day(it.alertedAt)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

const AdminPage: NextPage = () => {
  return (
    <div className="min-h-screen bg-[#FFF4E4] gr-no-record rr-mask" data-gr-no-capture="" style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <NoIndex />
      <header className="sticky top-0 z-10 bg-white/90 backdrop-blur-md border-b border-[#141414] px-6 py-3">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <a href="/" className="text-xl font-bold" style={{ color: '#1e293b' }}>Shopli</a>
          <span className="text-gray-400">/</span>
          <span className="text-sm font-medium text-gray-600">Admin</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-extrabold mb-2" style={{ color: '#1e293b' }}>Admin Dashboard</h1>
        <p className="text-sm mb-8" style={{ color: '#64748b' }}>
          Manage collections, imports, and catalog growth.
        </p>

        <div className="grid gap-4">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="block bg-white rounded-xl  border border-[#141414] p-5 hover:shadow-md hover:border-blue-300 transition-all"
            >
              <div className="flex items-start gap-4">
                {link.icon && <span className="text-2xl mt-0.5">{link.icon}</span>}
                <div>
                  <div className="text-base font-semibold mb-0.5" style={{ color: '#1e293b' }}>{link.label}</div>
                  <div className="text-sm" style={{ color: '#64748b' }}>{link.desc}</div>
                </div>
              </div>
            </a>
          ))}
        </div>

        <TrendsPanel />
        <PriceAlertsPanel />
        <EarningsPanel />
        <LearningPanel />
      </main>
    </div>
  );
};

export default AdminPage;
