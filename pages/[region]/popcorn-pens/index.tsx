import type { GetServerSideProps } from 'next';
import PopcornHubView from '../../../components/PopcornHubView';
import { regionPopcornProps } from '../../../lib/popcorn-page';
import type { PopcornPick } from '../../../lib/popcorn';

export const getServerSideProps: GetServerSideProps = ({ params, res }) => regionPopcornProps(res, params?.region as string, '');

export default function Page({ region, pick }: { region: string; pick: PopcornPick | null }) {
  return <PopcornHubView region={region} pick={pick} />;
}
