import type { GetServerSideProps } from 'next';
import PopcornHubView from '../../components/PopcornHubView';
import { popcornProps } from '../../lib/popcorn-page';
import type { PopcornPick } from '../../lib/popcorn';

export const getServerSideProps: GetServerSideProps = ({ res }) => popcornProps(res, 'il');

export default function Page({ pick }: { pick: PopcornPick | null }) {
  return <PopcornHubView region="il" pick={pick} />;
}
