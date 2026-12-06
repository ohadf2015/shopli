const ON_SCREEN_CAP = 8;
const CONCURRENCY = 2;
const DWELL_MS = 300;
const PRODUCT_PATH = /^\/[a-z]{2}\/product\/\d+$/;

export function warmQueue(load: (path: string) => Promise<unknown>, cap = ON_SCREEN_CAP, concurrency = CONCURRENCY) {
  const asked = new Set<string>();
  const waiting: string[] = [];
  let running = 0;
  let left = cap;
  const next = () => {
    while (running < concurrency && waiting.length) {
      running++;
      load(waiting.shift()!).catch(() => {}).then(() => { running--; next(); });
    }
  };
  // A tap or hover is about to navigate, so it skips the cap and the line.
  return (path: string, intent = false) => {
    if (asked.has(path) || (!intent && left <= 0)) return;
    asked.add(path);
    if (intent) waiting.unshift(path);
    else { left--; waiting.push(path); }
    next();
  };
}

// Product pages render on demand and are rarely in the CDN, so a tap on a card waited on a full
// server render. Fetching the cards on screen puts those pages in the CDN before the tap.
// Starts on the first real input, so crawlers and lab runs never trigger it.
export function warmProductLinks(): () => void {
  const conn = (navigator as any).connection;
  if (typeof IntersectionObserver === 'undefined' || conn?.saveData || /2g/.test(conn?.effectiveType || '')) return () => {};

  const warm = warmQueue((path) => fetch(path, { headers: { Accept: 'text/html' }, priority: 'low' } as RequestInit));
  const pathOf = (el: Element | null) => {
    const a = el?.closest?.<HTMLAnchorElement>('a[href*="/product/"]');
    return a && a.origin === location.origin && a.target !== '_blank' && PRODUCT_PATH.test(a.pathname) && a.pathname !== location.pathname
      ? a.pathname
      : null;
  };

  const timers = new Map<Element, ReturnType<typeof setTimeout>>();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      clearTimeout(timers.get(e.target));
      if (!e.isIntersecting) continue;
      timers.set(e.target, setTimeout(() => {
        io.unobserve(e.target);
        const path = pathOf(e.target);
        if (path) warm(path);
      }, DWELL_MS));
    }
  }, { threshold: 0.5 });

  const onIntent = (e: Event) => {
    const path = pathOf(e.target as Element | null);
    if (path) warm(path, true);
  };
  const START = ['pointermove', 'touchstart', 'scroll', 'keydown'] as const;
  const start = () => {
    START.forEach((n) => removeEventListener(n, start));
    document.querySelectorAll('a[href*="/product/"]').forEach((a) => io.observe(a));
    addEventListener('pointerover', onIntent, { passive: true });
    addEventListener('touchstart', onIntent, { passive: true });
  };
  START.forEach((n) => addEventListener(n, start, { passive: true, once: true }));

  return () => {
    START.forEach((n) => removeEventListener(n, start));
    removeEventListener('pointerover', onIntent);
    removeEventListener('touchstart', onIntent);
    timers.forEach((t) => clearTimeout(t));
    io.disconnect();
  };
}
