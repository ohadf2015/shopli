import { useEffect, useState } from 'react';
import { AskAnswers } from './AskFriend';
import { trackConversion } from '../lib/analytics';
import { browserStore, keepAnswer, myAnswer, myAsk, newAskToken, useAskTally, voterId } from '../lib/ask';
import { askCopy } from '../lib/ask-copy';
import type { PageLang } from '../lib/page-format';

/** The two answers, and after one is given, or for the shopper who asked, what everyone said. */
export default function AskVote({ region, lang, productId, token }: { region: string; lang: PageLang; productId: string; token: string }) {
  const copy = askCopy(lang);
  const [view, setView] = useState<'vote' | 'answered' | 'mine'>('vote');
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle');
  const [tally, setTally] = useAskTally(token);

  useEffect(() => {
    const store = browserStore();
    if (!store) return;
    setView(myAsk(store, region, productId)?.token === token ? 'mine' : myAnswer(store, token) === null ? 'vote' : 'answered');
  }, [region, productId, token]);

  const answer = async (yes: boolean) => {
    setState('saving');
    const store = browserStore();
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, voter: store ? voterId(store) : newAskToken(), product_id: productId, region, yes }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const { yes: buy, no: skip } = await res.json();
      setTally({ yes: buy, no: skip });
      if (store) keepAnswer(store, token, yes);
      setView('answered');
      setState('idle');
      trackConversion('ask_answer', { product_id: productId, region, answer: yes ? 'buy' : 'skip' });
    } catch {
      setState('failed');
    }
  };

  if (view === 'vote') {
    return (
      <div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn-primary text-lg cursor-pointer" style={{ minHeight: 56 }} disabled={state === 'saving'} onClick={() => answer(true)}>{copy.buy}</button>
          <button type="button" className="btn-secondary text-lg cursor-pointer" style={{ minHeight: 56 }} disabled={state === 'saving'} onClick={() => answer(false)}>{copy.skip}</button>
        </div>
        <p role="status" className="mt-3 mb-0 text-sm text-center" style={{ color: state === 'failed' ? '#B42318' : 'var(--shopli-warm-gray)' }}>
          {state === 'failed' ? copy.failed : copy.oneTap}
        </p>
      </div>
    );
  }

  return (
    <div>
      <p role="status" className="m-0 mb-3 text-lg font-bold" style={{ color: 'var(--shopli-navy)' }}>{view === 'mine' ? copy.friends : copy.saved}</p>
      {tally && tally.yes + tally.no > 0 ? <AskAnswers tally={tally} lang={lang} /> : tally && <p className="m-0 text-sm">{copy.none}</p>}
      <p className="mt-4 mb-0">
        <a href={`/${region}/product/${productId}`} data-cta="ask_details" className="btn-secondary w-full text-[15px]" style={{ minHeight: 48 }}>{copy.details}</a>
      </p>
      {view === 'answered' && (
        <div className="mt-2 flex flex-col items-center text-sm">
          <button type="button" className="underline cursor-pointer" style={{ minHeight: 44, color: 'var(--shopli-warm-gray)' }} onClick={() => setView('vote')}>{copy.change}</button>
          <a href={`/${region}/trending`} data-cta="ask_popular" className="inline-flex items-center text-center font-semibold underline" style={{ minHeight: 44, color: 'var(--shopli-ink)' }}>{copy.popular}</a>
        </div>
      )}
    </div>
  );
}
