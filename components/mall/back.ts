import type { MallState } from './store';

/** Something lies over the mall that one step back should close. */
export const covered = (s: Pick<MallState, 'mode' | 'sheet'>) =>
  s.sheet !== null || s.mode === 'held' || s.mode === 'belt' || s.mode === 'gift';

export interface Closers {
  setState: (s: Partial<MallState>) => void;
  putBack: () => void;
  closeGift: () => void;
}

/** One step back clears all of it, so you stand in the mall again. */
export function uncover(s: Pick<MallState, 'mode' | 'sheet'>, { setState, putBack, closeGift }: Closers) {
  if (s.sheet) setState({ sheet: null });
  if (s.mode === 'held') putBack();
  if (s.mode === 'gift') closeGift();
  if (s.mode === 'belt') setState({ mode: 'walk' });
}
