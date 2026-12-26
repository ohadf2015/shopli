import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { trackSearchSubmit, type SearchSurface } from '../lib/analytics';
import { rememberSearch } from '../lib/recent-searches';
import { isPastedLink, searchKey } from '../lib/search-results';
import { useTypedExamples } from '../lib/useTypedExamples';

const SearchPanel = dynamic(() => import('./SearchPanel'), { ssr: false });

const woken = new Set<string>();

interface Props {
  region: string;
  lang: string;
  surface: SearchSurface;
  placeholder: string;
  label: string;
  initial?: string;
  inputId?: string;
  inputRef?: Ref<HTMLInputElement>;
  inputClassName: string;
  inputStyle?: CSSProperties;
  className?: string;
  /** Classes for the box around the input, which the icon is placed in. */
  fieldClassName?: string;
  icon?: ReactNode;
  button?: ReactNode;
  autoFocus?: boolean;
  /** Shows the list as soon as the field has focus, where opening the field was already the shopper's choice. */
  openOnFocus?: boolean;
  /** Searches an untouched empty field types out as its placeholder. */
  examples?: string[];
  onLeave?: () => void;
  tool?: { name: string; description: string; param: string };
}

/**
 * The search field with live results under it, everywhere the site has one. Empty, it offers
 * recent searches and what is popular. Without JavaScript it is a plain form. The list follows the ARIA combobox pattern: focus
 * stays in the field and the arrow keys move through the options.
 */
export default function SearchBox({
  region,
  lang,
  surface,
  placeholder,
  label,
  initial = '',
  inputId,
  inputRef,
  inputClassName,
  inputStyle,
  className = '',
  fieldClassName = 'relative flex-1 min-w-0',
  icon,
  button,
  autoFocus,
  openOnFocus,
  examples,
  onLeave,
  tool,
}: Props) {
  const router = useRouter();
  const base = useId();
  const listId = `${base}list`;
  const panelRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const key = searchKey(q);
  const mode = isPastedLink(key) ? 'link' : key.length > 1 ? 'typed' : 'start';
  const shown = open;
  useTypedExamples(formRef, examples, !q && !open);

  useEffect(() => setQ(initial), [initial]);
  useEffect(() => setActive(null), [key]);

  const close = () => {
    setOpen(false);
    setActive(null);
  };

  const options = () => [...(panelRef.current?.querySelectorAll<HTMLElement>('[role="option"]') || [])];

  const wake = () => {
    void import('./SearchPanel');
    if (woken.has(region)) return;
    woken.add(region);
    fetch(`/api/search/suggest?region=${region}`).catch(() => {});
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    if (!text) return;
    trackSearchSubmit({ region, surface, query_length: text.length, suggestions: Math.max(0, options().length - 1) });
    rememberSearch(region, text);
    close();
    onLeave?.();
    void router.push(`/${region}/search?q=${encodeURIComponent(text)}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') {
      if (!shown) return;
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!shown) return setOpen(true);
      const rows = options();
      if (!rows.length) return;
      const at = rows.findIndex((o) => o.id === active);
      // One stop past either end is the field itself, so the typed words can be searched.
      const next = e.key === 'ArrowDown' ? at + 1 : at < 0 ? rows.length - 1 : at - 1;
      const option = rows[next];
      setActive(option?.id ?? null);
      option?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && shown && active) {
      const option = document.getElementById(active);
      if (!option) return;
      e.preventDefault();
      option.click();
    }
  };

  return (
    <form
      ref={formRef}
      action={`/${region}/search`}
      method="get"
      onSubmit={submit}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close();
      }}
      className={`relative ${className}`}
      role="search"
      {...(tool ? { toolname: tool.name, tooldescription: tool.description } : {})}
    >
      <div className={fieldClassName}>
        {icon}
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          name="q"
          {...(tool ? { toolparamdescription: tool.param } : {})}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            wake();
            if (openOnFocus) setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className={inputClassName}
          style={inputStyle}
          aria-label={label}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shown}
          aria-controls={shown ? listId : undefined}
          aria-activedescendant={shown && active ? active : undefined}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          autoFocus={autoFocus}
        />
      </div>
      {button}
      {shown && (
        <SearchPanel
          panelRef={panelRef}
          base={base}
          listId={listId}
          region={region}
          lang={lang}
          surface={surface}
          mode={mode}
          query={key}
          active={active}
          label={label}
          onHover={setActive}
          onSubmit={() => formRef.current?.requestSubmit()}
          onPick={() => {
            close();
            onLeave?.();
          }}
        />
      )}
    </form>
  );
}
