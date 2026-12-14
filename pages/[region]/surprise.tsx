import { GetServerSideProps } from 'next';
import Header from '../../components/Header';
import SeoHead from '../../components/SeoHead';
import DealDeck from '../../components/DealDeck';
import { getRegion, isValidRegion, RegionCode, RegionConfig } from '../../lib/regions';
import { getDeckCards } from '../../lib/deck-store';
import { cacheIfNotEmpty } from '../../lib/cache';
import { toolPageIndexable } from '../../lib/index-policy';
import { deckCopy, DECK_PATH, type DeckCard } from '../../lib/deck';

interface Props {
  region: RegionCode;
  config: RegionConfig;
  cards: DeckCard[];
}

/**
 * /{region}/surprise: the deal deck. A utility page, not a landing page, so it
 * says noindex (lib/index-policy.ts) and is not in the sitemap; the deals it shows
 * are indexed on their own product pages. The cards ride in the page props, so the
 * first card needs no second request once the page has loaded.
 */
export default function SurprisePage({ region, config, cards }: Props) {
  const t = deckCopy(config.lang);
  const rtl = config.direction === 'rtl';
  return (
    <>
      <SeoHead region={region} path={`/${DECK_PATH}`} title={t.metaTitle} description={t.metaDesc} noindex={!toolPageIndexable(DECK_PATH)} />
      <Header currentRegion={region} dir={config.direction} hideSearch />
      <main dir={config.direction} style={{ fontFamily: rtl ? 'var(--font-assistant), system-ui, sans-serif' : undefined }}>
        <h1 className="sr-only">{t.h1}</h1>
        <DealDeck
          region={region}
          lang={config.lang}
          rtl={rtl}
          currencySymbol={config.currencySymbol}
          currency={config.currency}
          cards={cards}
        />
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, query, res }) => {
  const region = (query?.region as string) || (params?.region as string) || '';
  if (!isValidRegion(region)) return { notFound: true };
  const cards = await getDeckCards(region);
  // The deck is rebuilt from the daily records; an empty answer (database hiccup) is never cached.
  cacheIfNotEmpty(res, cards.length > 0, 'public, s-maxage=1800, stale-while-revalidate=3600');
  return { props: { region: region as RegionCode, config: JSON.parse(JSON.stringify(getRegion(region))), cards } };
};
