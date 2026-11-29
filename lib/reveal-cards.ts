const MAX_STAGGER = 5;

/** Staggered entrance for product cards still below the fold; returns a cleanup. */
export function revealCards(): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {};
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
