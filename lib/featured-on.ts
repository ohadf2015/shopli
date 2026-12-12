// Directories that list Shopli for free on condition that their badge stays on the home page.
// Only directories whose Shopli page is public belong here: a badge for a listing that is still
// in review, or was never published, says something that isn't true.
// Each checks for its own link, so href and rel are copied from the directory's snippet.
// DailyPings serves its badge behind a bot challenge that blocks hotlinked images, so that one is a local copy.
export interface FeaturedBadge {
  name: string;
  href: string;
  rel: string;
  img?: { src: string; width: number; height: number };
}

export const FEATURED_ON: FeaturedBadge[] = [
  {
    name: 'LaunchBuff',
    href: 'https://launchbuff.com/products/shopli-drmuv6',
    rel: 'noopener noreferrer',
    img: { src: 'https://launchbuff.com/badge-featured-light.svg', width: 256, height: 80 },
  },
  {
    name: 'DailyPings',
    href: 'https://dailypings.com/p/shopli',
    rel: 'noopener',
    img: { src: '/badges/dailypings.svg', width: 179, height: 32 },
  },
];
