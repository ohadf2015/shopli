import AdminShell, { CARD, LoadState, useAdminData } from '../../components/admin/AdminShell';
import { adminPage, type AdminPageProps } from '../../lib/admin-session';

export const getServerSideProps = adminPage;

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
          <li key={r.key} className="flex flex-wrap justify-between gap-x-3 border-t border-gray-100 py-1">
            {region ? <a href={`/${region}/product/${r.key}`} className="underline truncate max-w-full">{r.title || r.key}</a> : <span className="truncate">{r.key}</span>}
            <span className="text-gray-600">expected boost (before exploration) ×{r.boost.toFixed(2)}, {r.clicks}/{r.impressions} clicks/views, {r.ctr}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LearningPanel() {
  const { data, error, loading, reload } = useAdminData<{ windowDays: number; regions: LearningRegion[] }>('/api/admin/learning');
  const active = data?.regions.filter((r) => r.baseline) ?? [];
  return (
    <section className={`mt-6 ${CARD}`}>
      <LoadState error={error} loading={loading} hasData={!!data} reload={reload} />
      {data && (
        <p className="mt-2 text-xs text-gray-500">
          Card views (at least half on screen) and clicks on the homepage rails over the last {data.windowDays} days, recent days weighted more (weekly half-life). A boost multiplies a product&apos;s score, between ×0.75 and ×1.4; with no data the order is unchanged. Counts are recency-weighted clicks/views.
        </p>
      )}
      {data && active.length === 0 && <p className="mt-4 text-sm text-gray-600">No card views recorded yet, so every region still ranks exactly as before.</p>}
      {active.map((r) => (
        <div key={r.region} className="mt-5 border-t border-gray-200 pt-3">
          <h3 className="text-base font-semibold" style={{ color: '#1e293b' }}>
            {r.region.toUpperCase()} <span className="text-sm font-normal text-gray-500">{r.baseline!.clicks.toFixed(1)} clicks / {r.baseline!.impressions.toFixed(1)} views, baseline {r.baseline!.ctr}%</span>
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

export default function RankingPage({ signedIn, down }: AdminPageProps) {
  return <AdminShell signedIn={signedIn} down={down} current="/admin/ranking" title="What the homepage ranking learned"><LearningPanel /></AdminShell>;
}
