import type { GetServerSideProps } from 'next';
import PopcornHubView from '../../../components/PopcornHubView';
import { regionPopcornProps } from '../../../lib/popcorn-page';
import type { PopcornPick } from '../../../lib/popcorn';
import type { Closest } from '../../../lib/closest';
import { tagged } from '../../../lib/call-source';

export const getServerSideProps: GetServerSideProps = tagged('guide', ({ params, res }) => regionPopcornProps(res, params?.region as string, ''));

export default function Page({ region, pick, closest }: { region: string; pick: PopcornPick | null; closest: Closest | null }) {
  return <PopcornHubView region={region} pick={pick} closest={closest} />;
}
