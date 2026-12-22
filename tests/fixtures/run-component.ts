import React, { type ReactElement, type ReactNode } from 'react';

type Hooks = { useState: unknown; useRef: unknown; useEffect: unknown };
const dispatcher = (React as unknown as { __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: { ReactCurrentDispatcher: { current: Hooks | null } } })
  .__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;

/** Runs one component's own code, effects and handlers included, without a browser. `refs` fills its refs by order. */
export function run<P extends object>(component: (props: P) => ReactNode, props: P, refs: unknown[] = []) {
  const slots: unknown[] = [];
  let tree: ReactNode = null;
  const render = () => {
    let slot = 0;
    let ref = 0;
    const effects: Array<() => unknown> = [];
    const before = dispatcher.current;
    dispatcher.current = {
      useState: (first: unknown) => {
        const i = slot++;
        if (!(i in slots)) slots[i] = typeof first === 'function' ? first() : first;
        const set = (to: unknown) => {
          slots[i] = typeof to === 'function' ? to(slots[i]) : to;
        };
        return [slots[i], set];
      },
      useRef: (first: unknown) => {
        const i = slot++;
        const n = ref++;
        if (!(i in slots)) slots[i] = { current: n in refs ? refs[n] : first };
        return slots[i];
      },
      useEffect: (effect: () => unknown, deps?: unknown[]) => {
        const i = slot++;
        const old = slots[i] as unknown[] | undefined;
        if (old && deps && old.every((d, k) => Object.is(d, deps[k]))) return;
        slots[i] = deps ?? [{}];
        effects.push(effect);
      },
    };
    try {
      tree = component(props);
    } finally {
      dispatcher.current = before;
    }
    effects.forEach((e) => e());
  };
  render();
  return { render, tree: () => tree, find: (type: unknown) => find(tree, type) };
}

function find(node: ReactNode, type: unknown): ReactElement | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = find(n, type);
      if (hit) return hit;
    }
    return null;
  }
  if (!React.isValidElement(node)) return null;
  if (node.type === type) return node;
  return find((node.props as { children?: ReactNode }).children, type);
}
