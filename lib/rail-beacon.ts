const ENDPOINT = '/api/discovery/beacon';
const BATCH = 60;

type Ev = { t: 'i' | 'c'; s: string; p: string; c?: string; pr?: number; d?: number };

function eventOf(el: HTMLElement, t: Ev['t']): Ev {
  const d = el.dataset;
  return { t, s: d.rail || '', p: d.pid || '', c: d.cat || undefined, pr: Number(d.price) || 0, d: Number(d.drop) || 0 };
}

/** Counts each `[data-rail]` card once per page view at ≥50% visible, plus clicks, and ships them with sendBeacon. */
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
    queue.push(eventOf(el, 'c'));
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
