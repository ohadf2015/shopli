import type { GetServerSideProps } from 'next';
import { DeskRobotHub } from '../../../components/DeskRobotView';
import { deskRobotHubProps } from '../../../lib/desk-robot-page';
import type { DeskRobotKindData } from '../../../lib/desk-robot-build';

export const getServerSideProps: GetServerSideProps = ({ params, res }) => deskRobotHubProps(res, String(params?.region || ''));

export default function Page({ region, kinds }: { region: string; kinds: DeskRobotKindData[] }) {
  return <DeskRobotHub region={region} kinds={kinds} />;
}
