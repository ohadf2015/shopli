import type { GetServerSideProps } from 'next';
import { WinterGearPage } from '../../../components/WinterGearView';
import { winterGearProps } from '../../../lib/winter-gear-page';
import type { WinterKindData } from '../../../lib/winter-gear-build';
import type { Closest } from '../../../lib/closest';

export const getServerSideProps: GetServerSideProps = ({ params, res }) =>
  winterGearProps(res, String(params?.region || ''), String(params?.kind || ''));

export default function Page({ region, data, closest }: { region: string; data: WinterKindData; closest: Closest | null }) {
  return <WinterGearPage region={region} data={data} closest={closest} />;
}
