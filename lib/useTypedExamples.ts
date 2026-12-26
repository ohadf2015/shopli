import { useEffect, type RefObject } from 'react';

const FIRST_MS = 2500;
const LETTER_MS = 70;
const HOLD_MS = 1800;

/**
 * Types example searches into an empty field's placeholder, once through, then puts the real one back.
 * Straight to the element, so the page does not render on every letter. Never with reduced motion.
 */
export function useTypedExamples(form: RefObject<HTMLFormElement>, examples: string[] | undefined, idle: boolean) {
  const words = (examples || []).join('|');
  useEffect(() => {
    const field = form.current?.querySelector<HTMLInputElement>('input[name="q"]');
    if (!field || !words || !idle || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const own = field.placeholder;
    let timer: ReturnType<typeof setTimeout>;
    const list = words.split('|');
    const step = (n: number, letters: number) => {
      if (n >= list.length) {
        field.placeholder = own;
        return;
      }
      field.placeholder = list[n].slice(0, letters);
      const done = letters >= list[n].length;
      timer = setTimeout(() => (done ? step(n + 1, 1) : step(n, letters + 1)), done ? HOLD_MS : LETTER_MS);
    };
    timer = setTimeout(() => step(0, 1), FIRST_MS);
    return () => {
      clearTimeout(timer);
      field.placeholder = own;
    };
  }, [form, words, idle]);
}
