import { useState } from 'react';
import type { WordStory as Story } from '../api/story';

interface Props {
  word: string;
  story: Story;
}

/**
 * The origin story: a readable etymology narrative plus a timeline of the
 * languages the word travelled through to reach English.
 */
export default function WordStory({ word, story }: Props) {
  const [expanded, setExpanded] = useState(false);
  const long = story.narrative.length > 320;
  const text = long && !expanded ? `${story.narrative.slice(0, 320).trimEnd()}…` : story.narrative;

  return (
    <section className="card-soft p-5 stagger-children" aria-label={`Origin story of ${word}`}>
      <header className="flex items-center gap-2">
        <QuillIcon />
        <h3 className="text-sm font-semibold tracking-wide text-ink uppercase dark:text-cream">Origin story</h3>
        <a
          href={`https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`}
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-xs text-ink-3 underline decoration-line underline-offset-2 transition-colors hover:text-accent dark:text-cream-3 dark:decoration-nightline dark:hover:text-ember-2"
        >
          Wiktionary ↗
        </a>
      </header>

      {story.narrative && (
        <p className="mt-3 font-serif text-[15px] leading-relaxed text-ink-2 dark:text-cream-2">{text}</p>
      )}
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 text-xs font-medium text-accent transition-colors hover:text-accent-2 dark:text-ember dark:hover:text-ember-2"
        >
          {expanded ? 'Show less' : 'Read the full story'}
        </button>
      )}


      {story.chain.length > 1 && (
        <ol className="mt-4 flex flex-wrap items-center gap-y-2 border-t border-line pt-4 dark:border-nightline" aria-label="Language journey">
          {story.chain.map((step, i) => (
            <li key={`${step.lang}-${i}`} className="flex items-center gap-2">
              {i > 0 && <ArrowIcon />}
              <span className="flex flex-col">
                <span className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase dark:text-cream-3">
                  {step.lang}
                </span>
                <span className="font-serif text-sm italic text-ink dark:text-cream">{step.form}</span>
              </span>
            </li>
          ))}
          <li className="flex items-center gap-2">
            <ArrowIcon />
            <span className="flex flex-col">
              <span className="text-[11px] font-semibold tracking-wide text-accent uppercase dark:text-ember">English</span>
              <span className="font-serif text-sm italic text-ink dark:text-cream">{word}</span>
            </span>
          </li>
        </ol>
      )}
    </section>
  );
}

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-ink-3 dark:text-cream-3">
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function QuillIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-accent dark:text-ember">
      <path d="M20.5 3.5c-6 0-12 4-14.5 10.5L3 21l7-2.5C16.5 16 20.5 9.5 20.5 3.5Z" />
      <path d="M4.5 19.5 14 10" />
    </svg>
  );
}
