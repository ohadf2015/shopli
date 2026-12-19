import Link from 'next/link';
import Header from '../components/Header';
import SeoHead from '../components/SeoHead';
import { getRegion } from '../lib/regions';
import { SITE_URL } from '../lib/seo';

const TITLE = 'Privacy policy for the Shopli price history extension';
const DESCRIPTION = 'What the Shopli price history extension for Chrome sends to Shopli, when it sends it, and what Shopli keeps.';

const SECTIONS: Array<{ title: string; text: string[] }> = [
  {
    title: 'What the extension sends',
    text: [
      'When you open a product page on AliExpress, the extension asks tryshopli.com for the prices Shopli recorded for that product. The request holds the product number and the price region, for example US or IL. The extension works out the region on your device from the delivery country saved by AliExpress in your browser.',
      'It does not send your name, AliExpress account, searches, basket, orders, cookies or the address of the page. Like any web request, it reaches our server with your IP address, the name of your browser and the AliExpress site it came from. Shopli uses them only to answer the request and to protect the service.',
    ],
  },
  {
    title: 'What Shopli keeps',
    text: [
      'Looking at a product page adds nothing to Shopli’s price record. If you press “Record this price daily”, Shopli adds the product number and region to the list of products it checks each day. That list does not say who asked.',
      'Our hosting provider keeps short-lived request logs. Shopli does not use them to build a profile of you and does not combine them with other data.',
    ],
  },
  {
    title: 'What the extension does not do',
    text: [
      'It stores nothing in your browser, has no analytics and no advertising, and loads no code from the internet. It does not change links on AliExpress or add affiliate codes to them. We do not sell the data or pass it on for advertising or credit decisions.',
    ],
  },
  {
    title: 'Links to Shopli',
    text: [
      'The panel links to the product’s page on Shopli. If you follow that link, the privacy policy of the Shopli website applies. Shopli is an AliExpress affiliate and may earn a commission if you then buy through a link on its site.',
    ],
  },
];

export default function ExtensionPrivacyPage() {
  const region = getRegion('eu');
  return (
    <>
      <SeoHead region="eu" path="/extension-privacy" canonical={`${SITE_URL}/extension-privacy`} hreflang={false} title={TITLE} description={DESCRIPTION} noindex />
      <Header currentRegion="eu" dir={region.direction} />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16">
        <h1 className="text-3xl md:text-4xl font-extrabold mb-3" style={{ color: 'var(--shopli-navy)' }}>{TITLE}</h1>
        <p className="text-sm mb-8" style={{ color: 'var(--shopli-warm-gray)' }}>In force from 19 December 2026.</p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mb-8">
            <h2 className="text-xl font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>{s.title}</h2>
            {s.text.map((t) => (
              <p key={t} className="text-base leading-relaxed mb-3" style={{ color: 'var(--shopli-warm-gray)' }}>{t}</p>
            ))}
          </section>
        ))}
        <p className="text-base leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
          For questions or a deletion request, write to us through the <Link href="/eu/contact" className="underline">contact page</Link>. The <Link href="/eu/privacy" className="underline">website privacy policy</Link> covers everything else on Shopli.
        </p>
      </main>
    </>
  );
}
