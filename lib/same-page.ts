import { stripTrackingParams } from './tracking-params';

/** Whether a link leads to the page already open, ad and campaign tags aside. A link to a place on the page is not one. */
export function isSamePage(href: string, current: string): boolean {
  if (href.includes('#')) return false;
  const [to, here] = [new URL(href), new URL(current)];
  stripTrackingParams(to);
  stripTrackingParams(here);
  return to.origin === here.origin && to.pathname === here.pathname && to.searchParams.toString() === here.searchParams.toString();
}

/** A tap on a link to the open page goes back to its top. Loading it again changed nothing on screen, and a slow answer left the loading bar running. */
export function installSamePageLinks(): () => void {
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.dataset.reload !== undefined || !isSamePage(a.href, window.location.href)) return;
    // next/link leaves a prevented click alone; the link's own onClick still runs and closes its menu.
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
