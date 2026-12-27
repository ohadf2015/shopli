import dynamic from 'next/dynamic';
import Head from 'next/head';
import { again } from '../components/mall/again';
import Curtain from '../components/mall/Curtain';
import { useMall } from '../components/mall/store';
import { MALL_FONT, MALL_FONT_FILE } from '../lib/fonts';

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
        <link rel="preload" href={MALL_FONT_FILE} as="font" type="font/woff2" crossOrigin="anonymous" />
      </Head>
      <Curtain font={MALL_FONT} />
      <Mall font={MALL_FONT} build={process.env.SITE_BUILD ?? ''} />
    </>
  );
}
