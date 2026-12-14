import type { GetServerSideProps } from 'next';
import SaleReportView, { type SaleReportPageProps } from '../../components/SaleReportView';
import { getRegion, isValidRegion, type RegionCode } from '../../lib/regions';
import { emptyReport, SALE_REPORT, saleReportWithdrawn } from '../../lib/sale-report';
import { loadSaleReport } from '../../lib/sale-report-store';
import { todayUtc } from '../../lib/weekly';

/**
 * The 12.12 report: each product's sale-day price against its own recorded
 * before-sale prices. It builds itself from the nightly snapshots, so it fills
 * in during the sale and stays fixed once the last sale day is recorded.
 */
export default function SaleReportPage(props: SaleReportPageProps) {
  return <SaleReportView {...props} />;
}

export const getServerSideProps: GetServerSideProps<SaleReportPageProps> = async ({ params, res }) => {
  const region = String(params?.region || '');
  if (!isValidRegion(region)) return { notFound: true };

  const today = todayUtc();
  const report = saleReportWithdrawn(region) ? emptyReport(region) : await loadSaleReport(region, today);

  // Live: rebuilt a few times a day as snapshots arrive. Final: the record no longer changes.
  const final = report?.status === 'final';
  res.setHeader(
    'Cache-Control',
    !report
      ? 'public, s-maxage=300'
      : final && today > SALE_REPORT.saleTo
        ? 'public, s-maxage=86400, stale-while-revalidate=604800'
        : 'public, s-maxage=3600, stale-while-revalidate=21600'
  );

  return { props: JSON.parse(JSON.stringify({ region: region as RegionCode, config: getRegion(region), report })) };
};
