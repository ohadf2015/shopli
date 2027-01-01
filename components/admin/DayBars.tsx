import { useState } from 'react';
import type { DayCount } from '../../lib/admin-overview';

const label = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** A round number at or above the tallest bar, so the top line reads cleanly. */
export function niceTop(max: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  const top = [1, 2, 4, 6, 8, 10].map((m) => m * step).find((t) => t >= max)!;
  return Math.max(top, 4);
}

/** One bar per day. The last one is today and still filling. */
export default function DayBars({ days, unit }: { days: DayCount[]; unit: string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = niceTop(Math.max(...days.map((d) => d.clicks)));
  const shown = at == null ? null : days[at];
  const partial = (i: number) => (i === days.length - 1 ? ', so far today' : '');
  return (
    <figure className="mt-3">
      <p className="h-5 text-sm text-gray-700 tabular-nums" aria-hidden="true">{shown ? `${label(shown.day)}: ${shown.clicks} ${unit}${partial(at!)}` : ''}</p>
      <div className="relative h-40 ml-8" onMouseLeave={() => setAt(null)}>
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="absolute inset-x-0 border-t border-gray-200" style={{ bottom: `${f * 100}%` }}>
            <span className="absolute right-full pr-2 -translate-y-1/2 text-xs text-gray-500 tabular-nums">{top * f}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex" role="img" aria-label={`${unit} per day, ${label(days[0].day)} to ${label(days[days.length - 1].day)}. The table below has every day.`}>
          {days.map((d, i) => (
            <div key={d.day} className="flex-1 h-full flex items-end px-px" onMouseEnter={() => setAt(i)} onTouchStart={() => setAt(i)}>
              <div className={`w-full max-w-[24px] mx-auto rounded-t bg-shopli-orange-text ${at != null && at !== i ? 'opacity-50' : ''}`} style={{ height: `${(d.clicks / top) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div className="ml-8 mt-1 flex justify-between text-xs text-gray-500"><span>{label(days[0].day)}</span><span>Today</span></div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-gray-600 min-h-[32px]">Show as a table</summary>
        <table className="mt-1 w-full max-w-xs">
          <thead><tr className="text-left text-gray-500"><th className="font-medium">Day (UTC)</th><th className="font-medium text-right">{unit[0].toUpperCase() + unit.slice(1)}</th></tr></thead>
          <tbody>{[...days].reverse().map((d, i) => <tr key={d.day} className="border-t border-gray-100"><td className="py-1">{label(d.day)}{i === 0 ? ', so far' : ''}</td><td className="py-1 text-right tabular-nums">{d.clicks}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
