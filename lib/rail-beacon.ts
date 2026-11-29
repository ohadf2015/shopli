const ENDPOINT = '/api/discovery/beacon';
const BATCH = 30;

type Ev = { t: 'i' | 'c'; s: string; p: string };

const eventOf = (el: HTMLElement, t: Ev['t']): Ev => ({ t, s: el.dataset.rail || '', p: el.dataset.pid || '' });

export function trackRails(root: HTMLElement, region: string): () => void {
  if (typeof IntersectionObserver === 'undefined' || typeof navigator.sendBeacon !== 'function') return () => {};
  const seen = new Set<string>();
  const queue: Ev[] = [];
  const flush = () => {
    while (queue.length) {
      try {
        navigator.sendBeacon(ENDPOINT, JSON.stringify({ region, events: queue.splice(0, BATCH) }));
      } catch {
        return;
      }
    }
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        io.unobserve(el);
        const k = `${el.dataset.rail}:${el.dataset.pid}`;
        if (seen.has(k)) continue;
        seen.add(k);
        queue.push(eventOf(el, 'i'));
        if (queue.length >= BATCH) flush();
      }
    },
    { threshold: 0.5 }
  );
  const watch = (n: Element) => {
    if (n.matches('[data-rail]')) io.observe(n);
    n.querySelectorAll('[data-rail]').forEach((el) => io.observe(el));
  };
  watch(root);
  const mo = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => n instanceof Element && watch(n))));
  mo.observe(root, { childList: true, subtree: true });

  const onClick = (e: MouseEvent) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>('a[data-rail]');
    if (!el) return;
    // The server only counts a click that arrives with its view, so they travel together.
    const k = `${el.dataset.rail}:${el.dataset.pid}`;
    seen.add(k);
    const i = queue.findIndex((q) => `${q.s}:${q.p}` === k);
    if (i >= 0) queue.splice(i, 1);
    try {
      navigator.sendBeacon(ENDPOINT, JSON.stringify({ region, events: [eventOf(el, 'i'), eventOf(el, 'c')] }));
    } catch {}
    flush();
  };
  const onHidden = () => document.visibilityState === 'hidden' && flush();
  root.addEventListener('click', onClick);
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('pagehide', flush);
  return () => {
    flush();
    io.disconnect();
    mo.disconnect();
    root.removeEventListener('click', onClick);
    document.removeEventListener('visibilitychange', onHidden);
    window.removeEventListener('pagehide', flush);
  };
}
