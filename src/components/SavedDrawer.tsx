import type { SavedWord } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  saved: SavedWord[];
  history: string[];
  onSearch: (word: string) => void;
  onRemoveSaved: (word: string) => void;
  onClearHistory: () => void;
}

/** Slide-over panel with saved words and recent searches. */
export default function SavedDrawer({
  open,
  onClose,
  saved,
  history,
  onSearch,
  onRemoveSaved,
  onClearHistory,
}: Props) {
  return (
    <>
      {/* backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-ink/25 backdrop-blur-[2px] transition-opacity dark:bg-night/60 ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden
      />

      <aside
        aria-label="Saved words and history"
        aria-hidden={!open}
        className={`fixed inset-y-0 right-0 z-50 flex w-85 max-w-[85vw] flex-col border-l border-line bg-paper shadow-2xl transition-transform duration-300 dark:border-nightline dark:bg-night-2 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-4 dark:border-nightline">
          <h2 className="font-display text-lg text-ink dark:text-cream">Your words</h2>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-ink-3 uppercase dark:text-cream-3">
              {saved.length} saved
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="rounded-full p-1.5 text-ink-3 transition-colors hover:text-ink dark:text-cream-3 dark:hover:text-cream"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <h3 className="text-xs font-semibold tracking-wider text-ink-3 uppercase dark:text-cream-3">
            Saved ({saved.length})
          </h3>
          {saved.length === 0 ? (
            <p className="mt-2 text-sm text-ink-3 dark:text-cream-3">
              Nothing saved yet — tap “Save” on any word to keep it here.
            </p>
          ) : (
            <ul className="mt-2 space-y-1 stagger-children">
              {saved.map((s) => (
                <li key={s.word} className="group flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSearch(s.word)}
                    className="truncate rounded-md px-2 py-1 font-serif text-base text-ink transition-colors hover:bg-paper-2 hover:text-accent dark:text-cream dark:hover:bg-night-3 dark:hover:text-ember-2 touch-lift"
                  >
                    {s.word}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveSaved(s.word)}
                    aria-label={`Remove ${s.word}`}
                    className="rounded-full p-1 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 hover:text-rose-500 dark:text-cream-3"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-7 flex items-center justify-between text-xs font-semibold tracking-wider text-ink-3 uppercase dark:text-cream-3">
            Recent
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="text-[11px] font-medium normal-case transition-colors hover:text-accent dark:hover:text-ember-2"
              >
                Clear
              </button>
            )}
          </h3>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-ink-3 dark:text-cream-3">Your lookups will appear here.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5 stagger-children">
              {history.map((h) => (
                <li key={h}>
                  <button type="button" onClick={() => onSearch(h)} className="chip touch-lift">
                    {h}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
