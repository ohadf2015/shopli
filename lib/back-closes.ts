import Router from 'next/router';

export interface BackHold {
  /** Closed another way: takes the extra history entry back out. */
  release: () => void;
  /** The page itself is gone: stop listening and leave history alone. */
  drop: () => void;
}

/** Until released, the browser's Back button calls `close` and stays on the page. */
export function backCloses(close: () => void): BackHold {
  const page = window.history.state?.as;
  window.history.pushState({ ...window.history.state, over: true }, '');
  let held = true;
  const drop = () => {
    held = false;
    window.removeEventListener('popstate', back);
    Router.beforePopState(() => true);
  };
  const back = () => {
    drop();
    close();
  };
  // Next would load the same page again; a jump further back is still its to follow.
  Router.beforePopState((to) => to.as !== page);
  window.addEventListener('popstate', back);
  return {
    release: () => {
      if (!held) return;
      held = false;
      window.history.back();
    },
    drop,
  };
}
