import { useState } from 'react';
import AdminShell, { CARD, LoadState, useAdminData } from '../../components/admin/AdminShell';
import { adminPage, type AdminPageProps } from '../../lib/admin-session';
import type { NextPicks } from '../../lib/next-picks';

export const getServerSideProps = adminPage;

const NAMES: Record<string, string> = { us: 'United States', uk: 'United Kingdom', eu: 'Europe (English)', fr: 'France', de: 'Germany', es: 'Spain', it: 'Italy', il: 'Israel', ru: 'Russian' };
const GROUPS: Record<string, string> = { seed: 'Human hair', neighbour: 'Like clicked products', pick: 'Picks, added', 'left-out': 'Picks, left out', 'seed-electronics': 'Electronics', 'seed-computer': 'Computer', 'seed-heated': 'Heated clothing', 'seed-grooming': 'Grooming', 'seed-lights': 'Lights', 'seed-kitchen': 'Kitchen' };
const name = (r: string) => NAMES[r] ?? r;
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

function Picks() {
  const [region, setRegion] = useState('uk');
  const { data, error, loading, reload } = useAdminData<NextPicks>(`/api/admin/next-picks?region=${region}`);
  const d = data?.region === region ? data : null;
  return (
    <>
      <label className="mt-4 block text-sm font-semibold">
        Country
        <select value={region} onChange={(e) => setRegion(e.target.value)} className="mt-1 block min-h-[44px] rounded-lg border border-gray-400 bg-white px-3 text-base">
          {(data?.regions ?? ['uk']).map((r) => <option key={r} value={r}>{name(r)}</option>)}
        </select>
      </label>
      <LoadState error={error} loading={loading} hasData={!!d} reload={reload} />
      {d && (
        <>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className={CARD}>
              <h2 className="font-bold">What it would add next</h2>
              <p className="text-sm text-gray-600">
                Products an assistant sent people to in another country in the last 14 days, with no page yet for {name(d.region)}. {d.total > d.picks.length ? `First ${d.picks.length} of ${d.total}.` : `${d.total} in all.`} Up to 20 are added each morning until {day(d.trial.until)}.
              </p>
              {d.picks.length === 0 && <p className="mt-3 text-sm text-gray-600">Nothing to add right now.</p>}
              <ol className="mt-2 text-sm">
                {d.picks.map((p) => (
                  <li key={p.id} className="flex gap-3 border-t border-gray-100 py-2">
                    {p.imageUrl ? <img src={p.imageUrl} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded object-cover" /> : <span className="h-12 w-12 shrink-0 rounded bg-gray-100" />}
                    <div className="min-w-0">
                      <a href={`/${p.seenIn[0]}/product/${p.id}`} target="_blank" rel="noreferrer" className="block truncate underline" dir="auto">{p.title || p.id}</a>
                      <p className="text-gray-600">Opened in {p.seenIn.map(name).join(', ')} on {plural(p.days, 'day')}, last {day(p.lastOn)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
            <section className={CARD}>
              <h2 className="font-bold">What today&apos;s rules added</h2>
              <p className="text-sm text-gray-600">{d.today.day ? `${plural(d.today.items.length, 'page')} on ${day(d.today.day)}, the last day they added any here.` : `Today's rules add nothing for ${name(d.region)}.`}</p>
              <ol className="mt-2 text-sm">
                {d.today.items.map((p) => (
                  <li key={p.id} className="border-t border-gray-100 py-2">
                    <a href={`/${d.region}/product/${p.id}`} target="_blank" rel="noreferrer" className="block truncate underline" dir="auto">{p.title || p.id}</a>
                    <p className="text-gray-600">{GROUPS[p.via] ?? p.via}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>
          <section className={`mt-4 ${CARD}`}>
            <h2 className="font-bold">Are the picks better?</h2>
            <p className="text-sm text-gray-600">Products an assistant&apos;s visitor opened within 7 days. {d.trial.added} picks added here so far, and {d.trial.leftOut} left out on purpose: picks help only if the added ones are opened more often. The other groups count pages from the last five weeks.</p>
            {d.results.length === 0 ? <p className="mt-3 text-sm text-gray-600">No page is old enough to count yet.</p> : (
              <table className="mt-2 w-full text-sm">
                <thead><tr className="text-left text-gray-600"><th className="py-1 font-normal">Group</th><th className="text-right font-normal">Pages</th><th className="text-right font-normal">Opened</th><th className="text-right font-normal">Share</th></tr></thead>
                <tbody>
                  {d.results.map((r) => (
                    <tr key={r.group} className="border-t border-gray-100 tabular-nums"><td className="py-1.5">{GROUPS[r.group] ?? r.group}</td><td className="text-right">{r.pages}</td><td className="text-right">{r.opened}</td><td className="text-right">{((100 * r.opened) / r.pages).toFixed(1)}%</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </>
  );
}

export default function PicksPage({ signedIn, down }: AdminPageProps) {
  return <AdminShell signedIn={signedIn} down={down} current="/admin/picks" title="Next products to add"><Picks /></AdminShell>;
}
