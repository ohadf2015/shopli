import dynamic from 'next/dynamic';
import { Hanken_Grotesk } from 'next/font/google';
import Head from 'next/head';

const face = Hanken_Grotesk({ subsets: ['latin'], weight: ['400', '600', '700'], display: 'swap' });

// The 3D code and its libraries load on this page alone.
const Mall = dynamic(() => import('../components/mall/Mall'), {
  ssr: false,
  loading: () => <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: '#0f1413' }} />,
});

export default function JunglePage() {
  return (
    <>
      <Head>
        <title>The hanging jungle | Shopli</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      <Mall font={face.style.fontFamily} />
    </>
  );
}
