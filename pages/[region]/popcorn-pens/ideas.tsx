import type { GetServerSideProps } from 'next';
import PopcornIdeasView from '../../../components/PopcornIdeasView';
import { regionPopcornProps } from '../../../lib/popcorn-page';
import type { PopcornPick } from '../../../lib/popcorn';
import type { Closest } from '../../../lib/closest';

export const getServerSideProps: GetServerSideProps = ({ params, res }) => regionPopcornProps(res, params?.region as string, '/ideas');

export default function Page({ region, pick, closest }: { region: string; pick: PopcornPick | null; closest: Closest | null }) {
  return <PopcornIdeasView region={region} pick={pick} closest={closest} />;
}
