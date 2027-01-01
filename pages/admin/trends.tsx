import type { TrendMonitor } from '../../lib/trend-monitor';
import AdminShell, { CARD, LoadState, useAdminData } from '../../components/admin/AdminShell';
import { adminPage, type AdminPageProps } from '../../lib/admin-session';

export const getServerSideProps = adminPage;

function TrendsPanel() {
  const { data, error, loading, reload } = useAdminData<TrendMonitor>('/api/admin/trend-monitor');

  return (
    <section className={`mt-6 ${CARD}`}>
      <LoadState error={error} loading={loading} hasData={!!data} reload={reload} />
      {data && (
        <div className="mt-3 text-sm">
          {data.alerts.length > 0 && (
            <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
              <ul className="list-disc pl-5">{data.alerts.map((a) => <li key={a} className="[overflow-wrap:anywhere]">{a}</li>)}</ul>
            </div>
          )}
          <h2 className="mt-4 font-semibold">Sources</h2>
          <div className="relative overflow-x-auto"><table className="w-full whitespace-nowrap"><tbody>
            {data.sources.map((s) => <tr key={s.source} className="border-t border-gray-100"><td className="py-1">{s.source}</td><td className="text-right pl-2 text-gray-500">{s.run ? `ran ${s.run.ranAt.slice(0, 10)}, read ${s.run.read}` : ''}</td><td className="text-right pl-2">last find {s.last ?? 'never'}</td><td className="text-right pl-2">{s.lastDay} / day</td><td className="text-right pl-2">{s.lastWeek} / week</td></tr>)}
          </tbody></table></div>
          <h2 className="mt-4 font-semibold">Rising on TikTok this week</h2>
          {data.rising.length ? <ul className="mt-1">{data.rising.slice(0, 15).map((r) => <li key={r.keyword}><a className="underline" href={r.url} rel="noreferrer" target="_blank">{r.keyword}</a> <span className="text-gray-500">{r.viewsPerDay.toLocaleString('en-US')} views a day</span></li>)}</ul> : <p className="text-gray-500">None recorded.</p>}
          <h2 className="mt-4 font-semibold">Live pages ({data.live.length})</h2>
          <div className="relative overflow-x-auto"><table className="w-full whitespace-nowrap"><tbody>
            {data.live.map((p) => <tr key={p.region + p.slug} className="border-t border-gray-100"><td className="py-1"><a className="underline" href={`/${p.region}/trend/${p.slug}`}>{p.region}/{p.slug}</a></td><td className="text-gray-500 pl-2">{p.source}</td><td className="text-right pl-2">{p.liveOn}</td><td className="text-right pl-2">{p.pushedOn ? `pushed ${p.pushedOn}` : <span className="text-red-700">not pushed</span>}</td><td className="text-right pl-2">{p.daysToLive != null ? `${p.daysToLive}d to live` : ''}</td></tr>)}
          </tbody></table></div>
          <h2 className="mt-4 font-semibold">Held pages ({data.held.count})</h2>
          <ul className="mt-1 text-gray-700">{data.held.problems.map((p) => <li key={p.problem}>{p.pages} × {p.problem}</li>)}</ul>
        </div>
      )}
    </section>
  );
}

export default function TrendsPage({ signedIn, down }: AdminPageProps) {
  return <AdminShell signedIn={signedIn} down={down} current="/admin/trends" title="Trends"><TrendsPanel /></AdminShell>;
}
