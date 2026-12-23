import type { GetServerSideProps } from 'next';
import { WinterGearPage } from '../../../components/WinterGearView';
import { winterGearProps } from '../../../lib/winter-gear-page';
import type { WinterKindData } from '../../../lib/winter-gear-build';
import { tagged } from '../../../lib/call-source';

export const getServerSideProps: GetServerSideProps = tagged('winter', ({ params, res }) =>
  winterGearProps(res, String(params?.region || ''), String(params?.kind || '')));

export default function Page({ region, data }: { region: string; data: WinterKindData }) {
  return <WinterGearPage region={region} data={data} />;
}
