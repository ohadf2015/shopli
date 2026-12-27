import dynamic from 'next/dynamic';
import { Hanken_Grotesk } from 'next/font/google';
import Head from 'next/head';
import { again } from '../components/mall/again';
import Curtain from '../components/mall/Curtain';
import { useMall } from '../components/mall/store';

const face = Hanken_Grotesk({ subsets: ['latin'], weight: ['400', '600', '700'], display: 'swap' });

// The 3D code and its libraries load on this page alone.
const Mall = dynamic(
  () =>
    import('../components/mall/Mall').catch((err) => {
      if (!again()) useMall.setState({ sorry: 'load' });
      throw err;
    }),
  { ssr: false },
);

export default function JunglePage() {
  return (
    <>
      <Head>
        <title>The hanging jungle | Shopli</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      <Curtain font={face.style.fontFamily} />
      <Mall font={face.style.fontFamily} build={process.env.SITE_BUILD ?? ''} />
    </>
  );
}
