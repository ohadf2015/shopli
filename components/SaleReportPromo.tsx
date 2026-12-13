import Link from 'next/link';
import { saleReportCopy, saleReportPath } from '../lib/sale-report-copy';

/** One link card to the 12.12 report. Callers show it only while lib/sale-report.ts says the report is current. */
export default function SaleReportPromo({ region, lang, rtl, className = '' }: { region: string; lang: string; rtl: boolean; className?: string }) {
  const c = saleReportCopy(lang);
  return (
    <Link
      href={`/${region}${saleReportPath}`}
      data-track="sale-report-promo"
      className={`block rounded-xl border border-[#141414] bg-orange-50 hover:bg-orange-100 transition-colors p-5 sm:p-6 ${className}`}
      style={{ color: 'var(--shopli-ink)', textDecoration: 'none' }}
    >
      <span className="block text-lg sm:text-xl font-bold mb-1">{c.promo.title}</span>
      <span className="block text-sm sm:text-base" style={{ color: 'var(--shopli-warm-gray)' }}>
        {c.promo.body} {rtl ? '←' : '→'}
      </span>
    </Link>
  );
}
