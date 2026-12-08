// Directories that list Shopli for free on condition that their badge stays on the home page.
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
    name: 'The Launch Directory',
    href: 'https://thelaunchdirectory.com/launch/shopli',
    rel: 'nofollow',
    img: {
      src: 'https://thelaunchdirectory.com/badge/shopli.svg?kind=listed&shape=standard&mode=light&size=m&v=2',
      width: 250,
      height: 54,
    },
  },
  {
    name: 'NewTool',
    href: 'https://newtool.site/item/shopli?utm_source=tryshopli.com',
    rel: 'noopener',
    img: { src: 'https://newtool.site/badges/newtool-light.svg', width: 210, height: 54 },
  },
  {
    name: 'DailyPings',
    href: 'https://dailypings.com/p/shopli',
    rel: 'noopener',
    img: { src: '/badges/dailypings.svg', width: 179, height: 32 },
  },
  {
    name: 'Starter Best',
    href: 'https://starterbest.com',
    rel: 'noopener noreferrer',
    img: { src: 'https://starterbest.com/badages-awards.svg', width: 184, height: 54 },
  },
  {
    name: 'Launchtory',
    href: 'https://launchtory.com/projects/tryshopli',
    rel: '',
  },
];
