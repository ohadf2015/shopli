const TRIED = 'shopli-mall-again';

/** The page and the answer come from different builds: the browser reopened a copy it had saved. */
export const outdated = (mine: string, live: unknown) => !!mine && typeof live === 'string' && !!live && live !== mine;

/** Loads the page once more by itself. False when it already did, or could not do any better. */
export function again(w: Pick<Window, 'sessionStorage' | 'navigator' | 'location'> = window): boolean {
  if (w.navigator.onLine === false) return false;
  try {
    if (w.sessionStorage.getItem(TRIED)) return false;
    w.sessionStorage.setItem(TRIED, '1');
  } catch {
    return false; // with nowhere to note it, this could go round forever
  }
  w.location.reload();
  return true;
}

/** It opened, or the visitor was told that it did not: the next visit may try by itself again. */
export function settled(w: Pick<Window, 'sessionStorage'> = window) {
  try {
    w.sessionStorage.removeItem(TRIED);
  } catch {
    // nothing was noted
  }
}
