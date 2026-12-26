import { useEffect, useState } from 'react';
import type { Suggestions } from './search-results';

export type SuggestState = 'loading' | 'ready' | 'failed' | 'offline';

const DEBOUNCE_MS = 120;
const RETRY_MS = 700;
const TIMEOUT_MS = 4000;
const KEEP = 100;
const answers = new Map<string, Suggestions>();

const isEmpty = (s: Suggestions) => !s.products.length && !s.stores.length && !s.pages.length;

async function ask(region: string, q: string, signal: AbortSignal): Promise<Suggestions> {
  const res = await fetch(`/api/search/suggest?region=${region}&q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) throw new Error(String(res.status));
  const found: Suggestions = await res.json();
  // Nothing found because a lookup failed is a failure, not an answer.
  if (!found.complete && isEmpty(found)) throw new Error('incomplete');
  return found;
}

/**
 * Suggestions for what is typed now. The previous ones stay until the new ones arrive, and a
 * request for older letters is dropped the moment another letter is typed. An empty search asks nothing.
 */
export function useSuggestions(region: string, q: string): { data: Suggestions | null; state: SuggestState } {
  const [data, setData] = useState<Suggestions | null>(null);
  const [state, setState] = useState<SuggestState>('loading');
  const [online, setOnline] = useState(0);

  useEffect(() => {
    const back = () => setOnline((n) => n + 1);
    window.addEventListener('online', back);
    return () => window.removeEventListener('online', back);
  }, []);

  useEffect(() => {
    if (!q) {
      setData(null);
      setState('loading');
      return;
    }
    const id = `${region}|${q}`;
    const held = answers.get(id);
    if (held) {
      setData(held);
      setState('ready');
      return;
    }
    const gone = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const run = async (retry: boolean) => {
      const limit = setTimeout(() => gone.abort('timeout'), TIMEOUT_MS);
      try {
        const found = await ask(region, q, gone.signal);
        if (gone.signal.aborted) return;
        if (found.complete) {
          answers.set(id, found);
          if (answers.size > KEEP) answers.delete(answers.keys().next().value as string);
        }
        setData(found);
        setState('ready');
        // Part of the answer was still loading on the server; ask once more for the rest.
        if (!found.complete && retry) timer = setTimeout(() => run(false), RETRY_MS);
      } catch {
        if (gone.signal.aborted && gone.signal.reason !== 'timeout') return;
        if (retry && navigator.onLine && !gone.signal.aborted) {
          timer = setTimeout(() => run(false), RETRY_MS);
          return;
        }
        setData(null);
        setState(navigator.onLine ? 'failed' : 'offline');
      } finally {
        clearTimeout(limit);
      }
    };
    setState('loading');
    timer = setTimeout(() => run(true), DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      gone.abort('typed on');
    };
  }, [region, q, online]);

  return { data, state };
}
