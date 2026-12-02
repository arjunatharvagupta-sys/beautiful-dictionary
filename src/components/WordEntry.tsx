import type { DictEntry, DictMeaning } from '../types';
import { fetchAudio } from '../api/dictionary';

import type { WordRelations } from '../api/relations';
import type { WordStory as Story } from '../api/story';
import WordTabs from './WordTabs';
import WordStory from './WordStory';
import HeroWord from './HeroWord';
import TranslationPanel from './TranslationPanel';
import TrendChart from './TrendChart';
import { useTrends } from '../api/useTrends';
import type { TabDef } from './WordTabs';

/** Human-readable name for a definition source URL. */
function sourceName(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

interface Props {
  entry: DictEntry;
  saved: boolean;
  relations: WordRelations | null;
  story: Story | null;
  onToggleSave: (word: string) => void;
  onSearch: (word: string) => void;
}

export default function WordEntry({ entry, saved, relations, story, onToggleSave, onSearch }: Props) {
  // Fetch 50-year trend data up front; the Trends tab appears only if the
  // word has a meaningful presence in the Google Books corpus.
  const trends = useTrends(entry.word);
  const trendsShowable = !!trends.points && trends.points.filter((p) => p.freqPerMillion > 0).length >= 5;

  const phonetic = entry.phonetic || entry.phonetics.find((p) => p.text)?.text;
  const audioUrl = entry.phonetics.find((p) => p.audio)?.audio;
  const firstExample = entry.meanings.flatMap((m) => m.definitions).find((d) => d.example)?.example;

  const hasRelated =
    !!relations &&
    relations.synonyms.length + relations.rhymes.length > 0;
  const hasStory = !!story && (story.narrative.length > 0 || story.chain.length > 0);

  const tabs: TabDef[] = [
    {
      id: 'definitions',
      label: 'Definitions',
      content: (
        <div className="space-y-8">
          {entry.meanings.map((m, i) => (
            <MeaningSection key={`${m.partOfSpeech}-${i}`} meaning={m} index={i} />
          ))}
        </div>
      ),
    },
  ];

  if (hasRelated) {
    tabs.push({
      id: 'related',
      label: 'Related',
      content: <RelatedChips word={entry.word} relations={relations!} onSearch={onSearch} />,
    });
  }

  const hasUsage =
    (story?.examples?.length ?? 0) > 0 || collectExamples(entry).length > 0 || !!firstExample;
  if (hasUsage) {
    tabs.push({
      id: 'inuse',
      label: 'In use',
      content: (
        <InUse
          entry={entry}
          storyExamples={story?.examples ?? []}
          fallbackExample={firstExample}
        />
      ),
    });
  }

  if (hasStory) {
    tabs.push({ id: 'origin', label: 'Origin', content: <WordStory word={entry.word} story={story!} /> });
  }

  tabs.push({ id: 'translate', label: 'Translate', content: <TranslationPanel word={entry.word} /> });
  if (trendsShowable) {
    tabs.push({
      id: 'trends',
      label: 'Trends',
      content: <TrendChart points={trends.points!} />,
    });
  }

  return (
    <article className="anim-rise">
      {/* --- Headword --- */}
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <HeroWord word={entry.word} />
          {phonetic && (
            <p className="mt-2 font-serif text-lg italic text-ink-2 dark:text-cream-2">{phonetic}</p>
          )}
        </div>
        <div className="flex items-center gap-2 pb-1">
          {(audioUrl || true) && (
            <button
              type="button"
              onClick={() => speak(entry.word, audioUrl)}
              aria-label={`Pronounce ${entry.word}`}
              className="btn-quiet"
            >
              <SpeakerIcon />
              Listen
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleSave(entry.word)}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${entry.word} from saved` : `Save ${entry.word}`}
            className={`btn-quiet ${saved ? 'border-accent text-accent dark:border-ember dark:text-ember-2' : ''}`}
          >
            <StarIcon filled={saved} />
            {saved ? 'Saved' : 'Save'}
          </button>
        </div>
      </header>

      {/* --- Tabs --- */}
      <div className="mt-6">
        <WordTabs tabs={tabs} />
      </div>

      {entry.sourceUrls.length > 0 && (
        <p className="mt-8 text-xs text-ink-3 dark:text-cream-3">
          Source:{' '}
          <a
            href={entry.sourceUrls[0]}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-line underline-offset-2 hover:text-accent dark:decoration-nightline dark:hover:text-ember-2"
          >
            {sourceName(entry.sourceUrls[0])}
          </a>
        </p>
      )}
    </article>
  );
}

/* --- Definitions tab --- */

function MeaningSection({ meaning }: { meaning: DictMeaning; index: number }) {
  return (
    <section className="stagger-children">
      <div className="flex items-baseline gap-3">
        <h2 className="font-display text-xl italic text-accent dark:text-ember-2">{meaning.partOfSpeech}</h2>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-3 dark:text-cream-3">
          {meaning.definitions.length} {meaning.definitions.length === 1 ? 'sense' : 'senses'}
        </span>
        <div className="h-px flex-1 bg-line/70 dark:bg-nightline" />
      </div>

      <ol className="mt-5 divide-y divide-line/60 space-y-0 dark:divide-nightline">
        {meaning.definitions.map((d, i) => (
          <li key={i} className="group flex gap-4 py-4 first:pt-0 last:pb-0">
            <span className="mt-2 h-px w-5 shrink-0 bg-accent/40 transition-all duration-300 group-hover:w-8 group-hover:bg-accent dark:bg-ember/40 dark:group-hover:bg-ember" />
            <div className="min-w-0">
              <p className="font-serif text-lg leading-relaxed text-ink dark:text-cream">{d.definition}</p>
              {d.example && (
                <p className="mt-2 border-l-2 border-line pl-3 font-serif text-base italic leading-relaxed text-ink-2 dark:border-nightline dark:text-cream-2">
                  {d.example}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* --- Related tab: synonyms · antonyms · rhymes --- */

function RelatedChips({
  word,
  relations,
  onSearch,
}: {
  word: string;
  relations: WordRelations;
  onSearch: (w: string) => void;
}) {
  const groups: Array<{ label: string; words: string[]; color: string }> = [
    { label: 'Synonyms', words: relations.synonyms, color: 'text-accent dark:text-ember-2' },
    { label: 'Rhymes with', words: relations.rhymes, color: 'text-accent-2 dark:text-ember' },
  ];

  return (
    <section aria-label={`Words related to ${word}`} className="stagger-children space-y-6">
      {groups.map((g) => (
        <div key={g.label}>
          <div className="flex items-center gap-3">
            <span className={`text-[11px] font-semibold tracking-wider uppercase ${g.color}`}>
              {g.label}
            </span>
            <div className="h-px flex-1 bg-line/70 dark:bg-nightline" />
          </div>
          {g.words.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {g.words.map((w) => (
                <button key={w} type="button" onClick={() => onSearch(w)} className="chip touch-lift">
                  {w}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs italic text-ink-3 dark:text-cream-3">None found</p>
          )}
        </div>
      ))}
    </section>
  );
}

/* --- In use tab: real sentences showing how the word behaves --- */

function InUse({
  entry,
  storyExamples,
  fallbackExample,
}: {
  entry: DictEntry;
  storyExamples: { text: string }[];
  fallbackExample?: string;
}) {
  const sentences = (
    storyExamples.length > 0
      ? storyExamples.map((e) => e.text)
      : collectExamples(entry)
  ).slice(0, 3);
  if (sentences.length === 0 && fallbackExample) sentences.push(fallbackExample);
  if (sentences.length === 0) return null;

  return (
    <section aria-label={`Examples of ${entry.word} in use`} className="stagger-children space-y-5">
      {sentences.map((s, i) => (
        <blockquote key={i} className="group relative pl-5">
          <span
            aria-hidden
            className="absolute left-0 top-1 bottom-1 w-[3px] rounded-full bg-accent/25 transition-colors duration-300 group-hover:bg-accent/60 dark:bg-ember/25 dark:group-hover:bg-ember/60"
          />
          <p className="font-serif text-lg italic leading-relaxed text-ink dark:text-cream">{s}</p>
        </blockquote>
      ))}
    </section>
  );
}

/** Gather distinct example sentences across all senses. */
function collectExamples(entry: DictEntry): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of entry.meanings) {
    for (const d of m.definitions) {
      if (!d.example) continue;
      const key = d.example.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(d.example);
    }
  }
  return out;
}

/* --- helpers --- */

/**
 * Play the human recording when we have one; otherwise look one up before
 * resorting to speech synthesis, which usually sounds robotic.
 */
async function speak(word: string, audioUrl?: string) {
  const url = audioUrl ?? (await fetchAudio(word)) ?? undefined;
  if (url) {
    const a = new Audio(url.startsWith('//') ? `https:${url}` : url);
    try {
      await a.play();
      return;
    } catch {
      /* fall through to speech synthesis */
    }
  }
  speakFallback(word);
}

// Voice list loads async in some browsers; warm it on first paint.
try { speechSynthesis.getVoices(); } catch { /* no speech synthesis */ }

/** Pick the best available English voice, preferring natural/neural ones. */
function pickVoice(): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  if (voices.length === 0) return null;
  const preferred = [
    /samantha/i, // macOS, warm and clear
    /daniel/i, // macOS UK
    /aria|jenny|guy/i, // Windows neural voices
    /google uk english female|google us english/i,
  ];
  for (const re of preferred) {
    const hit = voices.find((v) => re.test(v.name));
    if (hit) return hit;
  }
  return voices.find((v) => v.localService) ?? voices[0];
}

function speakFallback(word: string) {
  try {
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    u.rate = 0.85; // a little slower reads as more deliberate, less synthetic
    u.pitch = 1;
    const v = pickVoice();
    if (v) u.voice = v;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {
    /* speech synthesis unavailable */
  }
}

function SpeakerIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14" />
    </svg>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z" />
    </svg>
  );
}
