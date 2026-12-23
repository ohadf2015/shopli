import { GetServerSideProps } from 'next';
import { homeCopy } from './[region]/index';
import { loadHomeProps } from '../lib/home-props';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from '../lib/cache';
import { wantsMarkdown, homeMarkdown } from '../lib/home-markdown';
import type { RegionCode } from '../lib/regions';
import { tagged } from '../lib/call-source';

export default function RootRedirect() {
  return null; // server-side redirects
}

export const getServerSideProps: GetServerSideProps = tagged('home', async ({ req, res, resolvedUrl }) => {
  // Simple geo-detection by Accept-Language
  const acceptLang = req.headers['accept-language'] || '';
  let region = 'eu';

  if (acceptLang.startsWith('he') || acceptLang.includes('he-IL')) {
    region = 'il';
  } else if (acceptLang.startsWith('fr')) {
    region = 'fr';
  } else if (acceptLang.startsWith('de')) {
    region = 'de';
  } else if (acceptLang.startsWith('es')) {
    region = 'es';
  } else if (acceptLang.startsWith('it')) {
    region = 'it';
  }

  res.setHeader('Vary', 'Accept');
  if (wantsMarkdown(req.headers.accept)) {
    const props = await loadHomeProps(region as RegionCode);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    cacheIfNotEmpty(res, props.drops.length + props.sellers.length > 0, PRICE_PAGE_CACHE);
    res.write(homeMarkdown(props, homeCopy(props.config?.lang)));
    res.end();
    return { props: {} };
  }

  const query = resolvedUrl.split('?')[1];
  return {
    redirect: {
      destination: `/${region}${query ? `?${query}` : ''}`,
      permanent: false,
    },
  };
});