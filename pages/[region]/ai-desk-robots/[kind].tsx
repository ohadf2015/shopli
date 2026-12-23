import type { GetServerSideProps } from 'next';
import { DeskRobotKindPage } from '../../../components/DeskRobotView';
import { deskRobotKindProps } from '../../../lib/desk-robot-page';
import type { DeskRobotKindData } from '../../../lib/desk-robot-build';
import type { Closest } from '../../../lib/closest';
import { tagged } from '../../../lib/call-source';

export const getServerSideProps: GetServerSideProps = tagged('guide', ({ params, res }) =>
  deskRobotKindProps(res, String(params?.region || ''), String(params?.kind || '')));

export default function Page({ region, data, closest }: { region: string; data: DeskRobotKindData; closest: Closest | null }) {
  return <DeskRobotKindPage region={region} data={data} closest={closest} />;
}
