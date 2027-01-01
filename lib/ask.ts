import { useEffect, useState } from 'react';
import { isAskToken, type AskTally } from './ask-store';

/** The questions this browser has sent, by region and product. */
const ASKS_KEY = 'shopli_asks';
/** The answers this browser has given, by question. */
const ANSWERS_KEY = 'shopli_ask_answers';
const VOTER_KEY = 'shopli_ask_voter';
/** Oldest first out, so the record never grows for good. */
const KEEP = 40;

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export interface MyAsk { token: string; sent: boolean }

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** 16 letters and digits: too many to guess, and short enough for a chat message. */
export const newAskToken = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => ALPHABET[b % ALPHABET.length]).join('');

export const askPath = (region: string, productId: string, token: string): string => `/${region}/ask/${productId}?a=${token}`;

function read<T>(store: Store, key: string): Record<string, T> {
  try {
    const v = JSON.parse(store.getItem(key) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

function write<T>(store: Store, key: string, id: string, value: T): void {
  const { [id]: _old, ...rest } = read<T>(store, key);
  try {
    store.setItem(key, JSON.stringify(Object.fromEntries([...Object.entries(rest), [id, value]].slice(-KEEP))));
  } catch {
    /* storage is full or off: the link still works, only this browser forgets it */
  }
}

const askId = (region: string, productId: string) => `${region}:${productId}`;

export const myAsk = (store: Store, region: string, productId: string): MyAsk | null =>
  read<MyAsk>(store, ASKS_KEY)[askId(region, productId)] ?? null;
export const keepAsk = (store: Store, region: string, productId: string, ask: MyAsk): void =>
  write(store, ASKS_KEY, askId(region, productId), ask);

export const myAnswer = (store: Store, token: string): boolean | null => read<boolean>(store, ANSWERS_KEY)[token] ?? null;
export const keepAnswer = (store: Store, token: string, yes: boolean): void => write(store, ANSWERS_KEY, token, yes);

/** This browser's own random number for answering, the same one each time so an answer can be changed. */
export function voterId(store: Store): string {
  try {
    const saved = store.getItem(VOTER_KEY);
    if (isAskToken(saved)) return saved;
    const made = newAskToken();
    store.setItem(VOTER_KEY, made);
    return made;
  } catch {
    return newAskToken();
  }
}

/** Browser storage, or null where the browser blocks it. */
export function browserStore(): Store | null {
  try { return window.localStorage; } catch { return null; }
}

/** The answers so far, read again whenever the reader comes back to the tab, as after sending the link. */
export function useAskTally(token: string | null): [AskTally | null, (t: AskTally) => void] {
  const [tally, setTally] = useState<AskTally | null>(null);
  useEffect(() => {
    setTally(null);
    if (!token) return;
    let left = false;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      fetch(`/api/ask?token=${token}`)
        .then(async (r) => {
          if (!r.ok) return;
          const { yes, no } = await r.json();
          if (!left) setTally({ yes, no });
        })
        .catch(() => {});
    };
    load();
    document.addEventListener('visibilitychange', load);
    return () => { left = true; document.removeEventListener('visibilitychange', load); };
  }, [token]);
  return [tally, setTally];
}
