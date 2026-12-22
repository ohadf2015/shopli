import type { GetServerSideProps } from 'next';
import PopcornHubView from '../../components/PopcornHubView';
import { popcornProps } from '../../lib/popcorn-page';
import type { PopcornPick } from '../../lib/popcorn';
import type { Closest } from '../../lib/closest';

export const getServerSideProps: GetServerSideProps = ({ res }) => popcornProps(res, 'il');

export default function Page({ pick, closest }: { pick: PopcornPick | null; closest: Closest | null }) {
  return <PopcornHubView region="il" pick={pick} closest={closest} />;
}
