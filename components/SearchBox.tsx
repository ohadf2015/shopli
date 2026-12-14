import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { trackSearchSubmit, type SearchSurface } from '../lib/analytics';
import { isPastedLink, searchKey } from '../lib/search-results';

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
  onLeave?: () => void;
  tool?: { name: string; description: string; param: string };
}

/**
 * The search field with live results under it, everywhere the site has one. Without
 * JavaScript it is a plain form. The list follows the ARIA combobox pattern: focus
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
  onLeave,
  tool,
}: Props) {
  const router = useRouter();
  const base = useId();
  const listId = `${base}list`;
  const panelRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const key = searchKey(q);
  const askable = key.length > 1 && !isPastedLink(key);
  const shown = open && askable;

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
          onFocus={wake}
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
          query={key}
          active={active}
          label={label}
          onHover={setActive}
          onPick={() => {
            close();
            onLeave?.();
          }}
        />
      )}
    </form>
  );
}
