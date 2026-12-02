import { useCallback, useEffect, useState } from 'react';
import SearchBar from './components/SearchBar';
import WordEntry from './components/WordEntry';
import SavedDrawer from './components/SavedDrawer';
import EdgeNav from './components/EdgeNav';
import { fetchDictionaryEntry, NotFoundError } from './api/dictionary';
import { fetchSpellingCorrections } from './api/datamuse';
import { fetchRelatedWords, hasRelations, type WordRelations } from './api/relations';
import { fetchWordStory, type WordStory } from './api/story';
import { useLocalStorage } from './hooks/useLocalStorage';
import type { QueryStatus, SavedWord, SugWord } from './types';

const FIRST_EXAMPLES = [
  'serendipity',
  'ephemeral',
  'petrichor',
  'luminous',
  'eloquent',
  'solitude',
  'resilience',
  'wanderlust',
  'sonorous',
  'halcyon',
];

export default function App() {
  const [status, setStatus] = useState<QueryStatus>({ kind: 'idle' });
  const [input, setInput] = useState('');
  // input is written by setters and read indirectly by search box; keep for cohesion.
  void input;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saved, setSaved] = useLocalStorage<SavedWord[]>('lexica.saved', []);
  const [history, setHistory] = useLocalStorage<string[]>('lexica.history', []);
  const [relations, setRelations] = useState<WordRelations | null>(null);
  const [story, setStory] = useState<WordStory | null>(null);
  const hasSaved = saved.length > 0;

  /* ---- URL sync: ?q=word is shareable and back/forward works ---- */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) {
      setInput(q);
      void lookup(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPop = () => {
      const q = new URLSearchParams(window.location.search).get('q');
      setInput(q ?? '');
      if (q) void lookup(q);
      else setStatus({ kind: 'idle' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- "/" focuses the search box ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('input[aria-label="Search a word"]')?.focus();
      }
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const lookup = useCallback(
    async (rawWord: string) => {
      const word = rawWord.trim().toLowerCase();
      if (!word) return;

      window.history.pushState(null, '', `?q=${encodeURIComponent(word)}`);
      setInput(word);
      setStatus({ kind: 'loading', word });
      setRelations(null);
      setStory(null);
      window.scrollTo({ top: 0 });

      try {
        const entry = await fetchDictionaryEntry(word);
        setStatus({ kind: 'found', word, entry });
        setHistory((h) => [word, ...h.filter((w) => w !== word)].slice(0, 12));

        // Enrichment: word web + origin story load after the entry paints.
        const enrich = async () => {
          const [rel, st] = await Promise.all([
            fetchRelatedWords(word).catch(() => null),
            fetchWordStory(word).catch(() => null),
          ]);
          if (rel && hasRelations(rel)) setRelations(rel);
          if (st) setStory(st);
        };
        void enrich();
      } catch (e) {
        if (e instanceof NotFoundError) {
          let sugs: SugWord[] = [];
          try {
            sugs = await fetchSpellingCorrections(word);
          } catch {
            /* suggestions are best-effort */
          }
          setStatus({ kind: 'miss', word, suggestions: sugs });
        } else {
          setStatus({
            kind: 'error',
            word,
            message: e instanceof Error ? e.message : 'Something went wrong',
          });
        }
      }
    },
    [setHistory],
  );

  const toggleSave = useCallback(
    (word: string) => {
      setSaved((list) =>
        list.some((s) => s.word === word)
          ? list.filter((s) => s.word !== word)
          : [{ word, savedAt: Date.now() }, ...list].slice(0, 200),
      );
    },
    [setSaved],
  );

  const isSaved = (word: string) => saved.some((s) => s.word === word);

  const resetHome = () => {
    setStatus({ kind: 'idle' });
    setInput('');
    window.history.pushState(null, '', '/');
  };

  return (
    <div className="relative min-h-dvh bg-paper text-ink transition-colors duration-300 dark:bg-night dark:text-cream overflow-x-hidden">
      {/* Edge-based navigation: left=home, right=saved */}
      <EdgeNav
        hasSaved={hasSaved}
        onHome={resetHome}
        onOpenSaved={() => setDrawerOpen(true)}
      />

      {/* Main content column */}
      <main className="relative z-10 mx-auto max-w-3xl px-6 pb-24 pt-28">
        {status.kind === 'idle' && <Home onSearch={lookup} />}

        {status.kind === 'loading' && (
          <div className="pt-14" aria-live="polite" aria-label={`Looking up ${status.word}`}>
            <div className="mx-auto max-w-xs animate-pulse rounded-full border border-line bg-paper-2/60 px-6 py-3 text-center dark:border-nightline dark:bg-night-3/40">
              <span className="mr-2 font-display text-xl text-ink-3 dark:text-cream-3">{status.word}</span>
            </div>
            <div className="mt-6 h-4 w-3/4 animate-pulse rounded bg-paper-2 dark:bg-night-3/70" />
            <div className="mt-10 space-y-3 stagger-children">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-4 w-full animate-pulse rounded bg-paper-2 dark:bg-night-3/70" />
              ))}
            </div>
          </div>
        )}

        {status.kind === 'found' && (
          <div className="relative z-10 pt-6">
            <WordEntry entry={status.entry} saved={isSaved(status.word)} relations={relations} story={story} onToggleSave={toggleSave} onSearch={lookup} />
          </div>
        )}

        {status.kind === 'miss' && (
          <div className="relative z-10 flex flex-col items-center pt-20 text-center stagger-children">
            <p className="font-display text-4xl text-ink dark:text-cream">Hmm, “{status.word}”</p>
            <p className="mt-3 max-w-sm text-ink-2 dark:text-cream-2">
              We couldn't find that word. {status.suggestions.length > 0 ? 'Did you mean:' : 'Try another spelling.'}
            </p>
            {status.suggestions.length > 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {status.suggestions.map((s) => (
                  <button key={s.word} type="button" onClick={() => lookup(s.word)} className="chip touch-lift">
                    {s.word}
                  </button>
                ))}
              </div>
            )}
            {status.suggestions.length === 0 && (
              <button type="button" onClick={() => lookup(status.word)} className="mt-6 btn-quiet">
                Try again
              </button>
            )}
          </div>
        )}

        {status.kind === 'error' && (
          <div className="relative z-10 flex flex-col items-center pt-20 text-center stagger-children">
            <p className="font-display text-3xl text-ink dark:text-cream">Something broke</p>
            <p className="mt-3 max-w-sm text-ink-2 dark:text-cream-2">{status.message}</p>
            <button type="button" onClick={() => lookup(status.word)} className="mt-6 btn-quiet">
              Try again
            </button>
          </div>
        )}
      </main>

      {/* Dark-only app: ThemeToggle removed */}

      <SavedDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        saved={saved}
        history={history}
        onSearch={(w) => {
          setDrawerOpen(false);
          lookup(w);
        }}
        onRemoveSaved={(word) => setSaved((list) => list.filter((s) => s.word !== word))}
        onClearHistory={() => setHistory([])}
      />

      <footer className="relative z-10 mx-auto max-w-3xl border-t border-line/70 px-6 py-6 text-center text-xs text-ink-3 dark:border-nightline dark:text-cream-3">
        Definitions from Wiktionary via the Free Dictionary API · trends via Google Books Ngrams · translations via MyMemory
      </footer>
    </div>
  );
}

/** Landing state — big search prompt with a few starter words. */
function Home({ onSearch }: { onSearch: (w: string) => void }) {
  const [query, setQuery] = useState('');
  const day = Math.floor(Date.now() / 86_400_000);
  const dailyWord = FIRST_EXAMPLES[day % FIRST_EXAMPLES.length];

  return (
    <div className="relative z-10 flex flex-col items-center pt-[22vh] text-center">
      <h1 className="font-display text-5xl leading-tight tracking-tight text-ink sm:text-6xl dark:text-cream z-10">
        Every word,
        <br />
        beautifully told.
      </h1>
      <p className="mt-4 max-w-md font-serif text-lg text-ink-2 dark:text-cream-2 z-10">
        Definitions, pronunciation, translation and how much the world cares about a word — on one calm page.
      </p>

      <div className="mt-8 w-full max-w-md z-10 stagger-children">              <SearchBar value={query} onChange={setQuery} onSearch={onSearch} size="lg" />
      </div>

      <button type="button" onClick={() => onSearch(dailyWord)} className="mt-6 text-sm text-ink-3 transition-colors hover:text-accent dark:text-cream-3 dark:hover:text-ember-2 z-10">
        Word of the day → <span className="font-serif italic">{dailyWord}</span>
      </button>
      <div className="mt-12 flex flex-wrap justify-center gap-2 text-[11px] font-semibold tracking-wider text-ink-3 uppercase dark:text-cream-3 z-10">
        {FIRST_EXAMPLES.slice(0, 5).map((w) => (
          <button key={w} type="button" onClick={() => onSearch(w)} className="chip touch-lift">
            {w}
          </button>
        ))}
      </div>
    </div>
  );
}
