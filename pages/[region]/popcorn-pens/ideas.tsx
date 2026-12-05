import type { GetServerSideProps } from 'next';
import PopcornIdeasView from '../../../components/PopcornIdeasView';
import { regionPopcornProps } from '../../../lib/popcorn-page';
import type { PopcornPick } from '../../../lib/popcorn';

export const getServerSideProps: GetServerSideProps = ({ params, res }) => regionPopcornProps(res, params?.region as string, '/ideas');

export default function Page({ region, pick }: { region: string; pick: PopcornPick | null }) {
  return <PopcornIdeasView region={region} pick={pick} />;
}
