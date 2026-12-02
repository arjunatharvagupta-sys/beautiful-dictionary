import { useEffect, useState } from 'react';
import { LANGUAGES, translateText } from '../api/translate';
import type { Language } from '../api/translate';
import { useLocalStorage } from '../hooks/useLocalStorage';

interface Props {
  word: string;
}

interface MachineResult {
  key: string; // `${word}:${lang}`
  translated: string;
  match: number;
}

/**
 * The Translate tab: on-demand machine translation into any language in the
 * list. Nothing is shown until the user picks a language and asks for it.
 */
export default function TranslationPanel({ word }: Props) {
  const [langCode, setLangCode] = useLocalStorage('lexica.lang', 'es');
  const lang = LANGUAGES.find((l) => l.code === langCode) ?? LANGUAGES[0];
  const [machine, setMachine] = useState<MachineResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);

  const key = `${word.toLowerCase()}:${lang.code}`;

  useEffect(() => {
    if (!requested || machine?.key === key) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    translateText(word, lang, ctrl.signal)
      .then((r) => setMachine({ key, translated: r.translated, match: r.match }))
      .catch((e: unknown) => {
        if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Translation failed');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, requested]);

  return (
    <section aria-label={`Translations of ${word}`}>
      <div className="card-soft p-5 stagger-children">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink dark:text-cream">Translation</h3>
          <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-ink-3 dark:text-cream-3">
            Translate to
            <select
              value={langCode}
              onChange={(e) => setLangCode(e.target.value)}
              className="cursor-pointer rounded-lg border border-line bg-white/80 px-2.5 py-1.5 text-xs font-medium normal-case tracking-normal text-ink shadow-sm outline-none transition-colors hover:border-accent focus:border-accent dark:border-nightline dark:bg-night-3 dark:text-cream dark:hover:border-ember dark:focus:border-ember"
            >
              {LANGUAGES.map((l: Language) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3" aria-live="polite">
          {!requested && !loading && (
            <button
              type="button"
              onClick={() => setRequested(true)}
              className="btn-quiet"
            >
              Look up “{word}” in {lang.label}
            </button>
          )}

          {loading && (
            <div className="space-y-2">
              <div className="h-6 w-2/3 animate-pulse rounded bg-paper-2 dark:bg-night-3/70" />
            </div>
          )}

          {!loading && error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

          {!loading && !error && machine?.key === key && (
            <div className="anim-fadein">
              <p className="font-serif text-2xl leading-snug text-ink dark:text-cream">{machine.translated}</p>
              <p className="mt-2 font-serif italic text-sm text-ink-2 dark:text-cream-2">
                {lang.label}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line/60 pt-3 text-xs text-ink-3 dark:border-nightline dark:text-cream-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="relative inline-block h-1.5 w-16 overflow-hidden rounded-full bg-line dark:bg-nightline">
                    <span
                      className="absolute inset-y-0 left-0 rounded-full bg-accent dark:bg-ember"
                      style={{ width: `${Math.max(4, Math.round(machine.match * 100))}%` }}
                    />
                  </span>
                  {Math.round(machine.match * 100)}% confident
                </span>
                <span aria-hidden>·</span>
                <span>via MyMemory</span>
                <button
                  type="button"
                  onClick={() => setRequested(true)}
                  className="chip ml-auto touch-lift"
                >
                  Re-translate
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
