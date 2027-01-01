import type { CallDay, CallsReport } from '../../lib/ali-calls-report';
import AdminShell, { CARD, LoadState, useAdminData } from '../../components/admin/AdminShell';
import { adminPage, type AdminPageProps } from '../../lib/admin-session';

export const getServerSideProps = adminPage;

const n = (v: number) => v.toLocaleString('en-US');
const share = (refused: number, calls: number) => (calls ? `${((100 * refused) / calls).toFixed(1)}%` : 'none');
const cell = 'py-1 pl-3 text-right whitespace-nowrap';

function DayTable({ title, day }: { title: string; day: CallDay }) {
  return (
    <section className={`mt-5 ${CARD}`}>
      <h2 className="text-lg font-bold">{title}, {day.day}</h2>
      <p className="mt-1 text-sm text-gray-600">{n(day.calls)} calls, {n(day.refused)} refused ({share(day.refused, day.calls)}).</p>
      <div className="relative overflow-x-auto">
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="font-medium">Method</th><th className="font-medium pl-3">Source</th><th className="font-medium pl-3">Asked by</th>
              <th className={`font-medium ${cell}`}>Calls</th><th className={`font-medium ${cell}`}>Refused</th><th className={`font-medium ${cell}`}>Refused share</th>
            </tr>
          </thead>
          <tbody>
            {day.rows.map((r) => (
              <tr key={`${r.method} ${r.source} ${r.bot}`} className="border-t border-gray-100">
                <td className="py-1">{r.method}</td><td className="py-1 pl-3">{r.source}</td><td className="py-1 pl-3">{r.bot ? 'crawler' : 'people and jobs'}</td>
                <td className={cell}>{n(r.calls)}</td><td className={cell}>{n(r.refused)}</td><td className={cell}>{share(r.refused, r.calls)}</td>
              </tr>
            ))}
            <tr className="border-t border-gray-400 font-semibold">
              <td className="py-1" colSpan={3}>Total</td>
              <td className={cell}>{n(day.calls)}</td><td className={cell}>{n(day.refused)}</td><td className={cell}>{share(day.refused, day.calls)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Counts({ title, note, rows }: { title: string; note: string; rows: Array<[string, number]> }) {
  const total = rows.reduce((sum, [, v]) => sum + v, 0);
  return (
    <section className={`mt-5 ${CARD}`}>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-gray-600">{note}</p>
      <table className="mt-3 w-full text-sm">
        <tbody>
          {rows.map(([label, v]) => (
            <tr key={label} className="border-t border-gray-100"><td className="py-1">{label}</td><td className={cell}>{n(v)}</td><td className={cell}>{share(v, total)}</td></tr>
          ))}
          <tr className="border-t border-gray-400 font-semibold"><td className="py-1">Total</td><td className={cell}>{n(total)}</td><td /></tr>
        </tbody>
      </table>
    </section>
  );
}

function Calls() {
  const { data, error, loading, reload } = useAdminData<CallsReport>('/api/admin/ali-calls');
  return (
    <>
      <LoadState error={error} loading={loading} hasData={!!data} reload={reload} />
      {data && (
        <>
          <p className="mt-2 text-sm text-gray-600">
            Counts are per UTC day. Today runs from 00:00 UTC to {data.readAt.slice(11, 16)} UTC, so compare it with yesterday as a share, not a total.
            Background jobs stop at {n(data.budget)} calls a day.
          </p>
          <DayTable title="Today so far" day={data.days[0]} />
          <DayTable title="Yesterday" day={data.days[1]} />
          <Counts
            title="Waiting for a new price"
            note="Saved product pages that were opened or clicked after their price was last read. The price job takes them in this order, every 15 minutes."
            rows={[['Buy button clicked', data.wanted.click], ['Opened by a visitor', data.wanted.visitor], ['Opened by a crawler', data.wanted.crawler]]}
          />
          <Counts
            title="Age of saved prices"
            note="Every saved product page, by how long ago its price was read. Past 36 hours a page says the day and leaves the price out of its structured data."
            rows={[['Under 1 day', data.ages.underDay], ['1 to 3 days', data.ages.oneToThree], ['3 to 7 days', data.ages.threeToSeven], ['7 days or older', data.ages.older]]}
          />
        </>
      )}
    </>
  );
}

export default function AliexpressCallsPage({ signedIn, down }: AdminPageProps) {
  return <AdminShell signedIn={signedIn} down={down} current="/admin/aliexpress-calls" title="AliExpress calls"><Calls /></AdminShell>;
}
