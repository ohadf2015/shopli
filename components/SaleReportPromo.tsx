import Link from 'next/link';
import { saleReportCopy, saleReportPath } from '../lib/sale-report-copy';

/** One link card to the 12.12 report. Callers show it only while lib/sale-report.ts says the report is current. */
export default function SaleReportPromo({ region, lang, rtl, className = '' }: { region: string; lang: string; rtl: boolean; className?: string }) {
  const c = saleReportCopy(lang);
  return (
    <Link
      href={`/${region}${saleReportPath}`}
      data-track="sale-report-promo"
      className={`block rounded-2xl border border-[#141414] bg-orange-50 hover:shadow-lg transition-all p-5 sm:p-6 ${className}`}
      style={{ color: 'var(--shopli-ink)', textDecoration: 'none' }}
    >
      <span className="text-xs font-semibold uppercase tracking-wider px-2 py-1 rounded-full bg-[#141414] text-white">12.12</span>
      <span className="block text-lg sm:text-xl font-bold mt-3 mb-1">{c.promo.title}</span>
      <span className="block text-sm sm:text-base" style={{ color: 'var(--shopli-warm-gray)' }}>
        {c.promo.body} {rtl ? '←' : '→'}
      </span>
    </Link>
  );
}
