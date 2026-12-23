import type { GetServerSideProps } from 'next';
import { DeskRobotHub } from '../../../components/DeskRobotView';
import { deskRobotHubProps } from '../../../lib/desk-robot-page';
import type { Closest } from '../../../lib/closest';
import type { DeskRobotKindData } from '../../../lib/desk-robot-build';
import { tagged } from '../../../lib/call-source';

export const getServerSideProps: GetServerSideProps = tagged('guide', ({ params, res }) => deskRobotHubProps(res, String(params?.region || '')));

export default function Page({ region, kinds, closest }: { region: string; kinds: DeskRobotKindData[]; closest: Array<Closest | null> }) {
  return <DeskRobotHub region={region} kinds={kinds} closest={closest} />;
}
