import type { GetServerSideProps } from 'next';
import { DeskRobotKindPage } from '../../../components/DeskRobotView';
import { deskRobotKindProps } from '../../../lib/desk-robot-page';
import type { DeskRobotKindData } from '../../../lib/desk-robot-build';

export const getServerSideProps: GetServerSideProps = ({ params, res }) =>
  deskRobotKindProps(res, String(params?.region || ''), String(params?.kind || ''));

export default function Page({ region, data }: { region: string; data: DeskRobotKindData }) {
  return <DeskRobotKindPage region={region} data={data} />;
}
