import { useEffect, useRef, useState } from 'react';
import Icon from './icons';
import { trackConversion } from '../lib/analytics';
import { askPath, browserStore, keepAsk, myAsk, newAskToken, useAskTally, type MyAsk } from '../lib/ask';
import { askCopy } from '../lib/ask-copy';
import type { AskTally } from '../lib/ask-store';
import type { PageLang } from '../lib/page-format';
import { shareLink } from '../lib/share-link';
import { SITE_URL } from '../lib/seo';

/** How many friends said each thing. */
export function AskAnswers({ tally, lang }: { tally: AskTally; lang: PageLang }) {
  const copy = askCopy(lang);
  return (
    <dl className="ask-answers">
      {([['buy', tally.yes], ['skip', tally.no]] as const).map(([side, n]) => (
        <div key={side} className={`ask-answer ask-answer--${side}`} style={{ flexGrow: n }}>
          <dt>{copy[side]}</dt>
          <dd>{n}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Sends a friend a link that asks whether to buy this product, and counts what the friends answered. */
export default function AskFriend({ region, lang, productId, title }: { region: string; lang: PageLang; productId: string; title: string }) {
  const copy = askCopy(lang);
  const [ask, setAsk] = useState<MyAsk | null>(null);
  const [copied, setCopied] = useState(false);
  const [tally] = useAskTally(ask?.token ?? null);
  const answers = tally ? tally.yes + tally.no : 0;
  const counted = useRef('');

  useEffect(() => {
    const store = browserStore();
    setAsk(store && myAsk(store, region, productId));
    setCopied(false);
  }, [region, productId]);

  useEffect(() => {
    if (!answers || !tally || counted.current === productId) return;
    counted.current = productId;
    trackConversion('ask_answers_seen', { product_id: productId, region, yes: tally.yes, no: tally.no });
  }, [answers, tally, productId, region]);

  const send = async () => {
    const mine = ask ?? { token: newAskToken(), sent: false };
    const keep = (sent: boolean) => {
      const next = { token: mine.token, sent: sent || mine.sent };
      const store = browserStore();
      if (store) keepAsk(store, region, productId, next);
      setAsk(next);
    };
    keep(false);
    const url = `${SITE_URL}${askPath(region, productId, mine.token)}`;
    const native = typeof navigator.share === 'function';
    try {
      if (native) await navigator.share({ title: copy.question, text: `${copy.question} ${title}`, url: shareLink(url, 'native') });
      else await navigator.clipboard.writeText(`${copy.question} ${title}\n${shareLink(url, 'copy')}`);
    } catch {
      return; // the sheet was closed or the clipboard is blocked: nothing went out
    }
    keep(true);
    setCopied(!native);
    trackConversion('ask_share', { product_id: productId, region, network: native ? 'native' : 'copy' });
  };

  const waiting = ask?.sent && !answers;
  return (
    <div className="mt-4">
      {tally && answers > 0 && (
        <div className="mb-3">
          <p className="m-0 mb-2 text-[15px] font-bold" style={{ color: 'var(--shopli-navy)' }}>{copy.friends}</p>
          <AskAnswers tally={tally} lang={lang} />
        </div>
      )}
      <button type="button" onClick={send} data-cta="pdp_ask_friend" className="btn-secondary w-full text-[15px] cursor-pointer" style={{ minHeight: 48 }}>
        <Icon name="thumbs-up" size={18} />
        {ask?.sent || answers ? copy.askAgain : copy.ask}
      </button>
      <p role="status" className={copied || waiting ? 'mt-2 mb-0 text-sm' : 'sr-only'} style={{ color: 'var(--shopli-warm-gray)' }}>
        {[copied && copy.copied, waiting && copy.sent].filter(Boolean).join(' ')}
      </p>
    </div>
  );
}
