import type { ReactNode } from 'react';

interface FoldProps {
  label: string;
  /** What the label is about, for screen readers, when several folds on a page share one label. */
  hint?: string;
  /** The label is a heading, as in a list of questions. */
  heading?: boolean;
  /** Starts open, for an answer nobody should miss. */
  open?: boolean;
  className?: string;
  children: ReactNode;
}

/** Text most shoppers skip, one tap away. It stays in the page, so search engines and AI assistants still read it. */
export default function Fold({ label, hint, heading, open, className = '', children }: FoldProps) {
  const words = hint ? <>{label}<span className="sr-only">: {hint}</span></> : label;
  return (
    <details className={`fold ${className}`} open={open}>
      <summary>{heading ? <h3>{words}</h3> : <span>{words}</span>}</summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

/** Questions that open one at a time. */
export function FaqFolds({ items }: { items: { question: string; answer: string; open?: boolean }[] }) {
  return (
    <div className="grid gap-2">
      {items.map((f) => (
        <Fold key={f.question} label={f.question} heading open={f.open}><p>{f.answer}</p></Fold>
      ))}
    </div>
  );
}
