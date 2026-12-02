import { useEffect, useRef, useState } from 'react';
import { fetchSuggestions } from '../api/datamuse';
import { useDebounce } from '../hooks/useDebounce';
import type { SugWord } from '../types';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSearch: (word: string) => void;
  size?: 'md' | 'lg';
}

export default function SearchBar({ value, onChange, onSearch, size = 'md' }: Props) {
  const [sugs, setSugs] = useState<SugWord[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const debounced = useDebounce(value, 170);

  // Instant suggestions while typing.
  useEffect(() => {
    const q = debounced.trim();
    if (q.length < 2) {
      setSugs([]);
      return;
    }
    const ctrl = new AbortController();
    fetchSuggestions(q, ctrl.signal)
      .then((list) => {
        setSugs(list);
        setActive(-1);
      })
      .catch(() => {
        /* aborted or offline — leave suggestions as-is */
      });
    return () => ctrl.abort();
  }, [debounced]);

  // Close on outside click.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const showList = open && sugs.length > 0;

  const submit = (word: string) => {
    const w = word.trim();
    if (!w) return;
    setOpen(false);
    onSearch(w);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (showList && e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % sugs.length);
    } else if (showList && e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? sugs.length - 1 : i - 1));
    } else if (showList && e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter') {
      submit(active >= 0 && showList ? sugs[active].word : value);
    }
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <div
        className={`flex items-center gap-2 rounded-full border bg-white/80 shadow-sm transition-all focus-within:border-accent focus-within:shadow-md dark:bg-night-2/80 ${
          size === 'lg' ? 'px-5 py-3.5 text-lg' : 'px-4 py-2 text-sm'
        } border-line dark:border-nightline`}
      >
        <SearchIcon big={size === 'lg'} />
        <input
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search any English word…"
          spellCheck={false}
          autoComplete="off"
          aria-label="Search a word"
          className="input-reset"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
            className="shrink-0 rounded-full p-1 text-ink-3 hover:text-ink dark:text-cream-3 dark:hover:text-cream"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {showList && (
        <ul
          role="listbox"
          aria-label="Search suggestions"
          className="anim-fadein absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-line bg-white shadow-xl dark:border-nightline dark:bg-night-2"
        >
          {sugs.map((s, i) => (
            <li key={s.word} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault() /* keep input focus */}
                onMouseEnter={() => setActive(i)}
                onClick={() => submit(s.word)}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ${
                  i === active
                    ? 'bg-paper-2 text-ink dark:bg-night-3 dark:text-cream'
                    : 'text-ink-2 dark:text-cream-2'
                }`}
              >
                <span className="font-medium">{s.word}</span>
                <CornerArrow />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SearchIcon({ big }: { big: boolean }) {
  const s = big ? 20 : 16;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-ink-3 dark:text-cream-3">
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function CornerArrow() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-ink-3 dark:text-cream-3">
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}
