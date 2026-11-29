const MAX_STAGGER = 5;

// Back/forward restores scroll after this runs, so the fold measured here would be wrong.
let historyNav = false;
if (typeof window !== 'undefined') {
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  historyNav = nav?.type === 'back_forward';
  window.addEventListener('popstate', () => {
    historyNav = true;
  });
}

export function revealCards(): () => void {
  const skip = historyNav;
  historyNav = false;
  if (skip || typeof IntersectionObserver === 'undefined') return () => {};
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const fold = window.innerHeight;
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.product-card:not([data-rv])')).filter(
    (el) => el.getBoundingClientRect().top > fold
  );
  if (!cards.length) return () => {};

  const io = new IntersectionObserver(
    (entries) => {
      let i = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.style.setProperty('--rv-i', String(Math.min(i++, MAX_STAGGER)));
        el.dataset.rv = 'in';
        io.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -8% 0px' }
  );
  for (const el of cards) {
    el.dataset.rv = 'wait';
    io.observe(el);
  }
  return () => {
    io.disconnect();
    for (const el of cards) if (el.dataset.rv === 'wait') delete el.dataset.rv;
  };
}
