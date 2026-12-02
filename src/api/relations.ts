/* ---- Datamuse relations: synonyms, antonyms, rhymes, kindred words ---- */

export interface RelatedWords {
  synonyms: string[];
  antonyms: string[];
  rhymes: string[];
  triggers: string[];
}

export interface WordMeta {
  /** Estimated occurrences per million words of English text. */
  frequencyPerMillion?: number;
  syllables?: number;
}

export interface WordRelations extends RelatedWords {
  meta: WordMeta;
}

const CAPS = { synonyms: 8, antonyms: 6, rhymes: 8, triggers: 8 } as const;

async function fetchRelation(code: string, word: string, max: number, signal?: AbortSignal): Promise<string[]> {
  const res = await fetch(
    `https://api.datamuse.com/words?rel_${code}=${encodeURIComponent(word)}&max=${max + 6}`,
    { signal },
  );
  if (!res.ok) throw new Error(`Datamuse request failed (${res.status})`);
  const data = (await res.json()) as Array<{ word: string }>;
  const lower = word.toLowerCase();
  return data
    .map((d) => d.word)
    .filter((w) => /^[a-zA-Z][a-zA-Z'’-]*$/.test(w) && w.toLowerCase() !== lower);
}

async function fetchMeta(word: string, signal?: AbortSignal): Promise<WordMeta> {
  const res = await fetch(
    `https://api.datamuse.com/words?sp=${encodeURIComponent(word)}&md=fs&max=1`,
    { signal },
  );
  if (!res.ok) return {};
  const data = (await res.json()) as Array<{ tags?: string[] }>;
  const meta: WordMeta = {};
  for (const tag of data[0]?.tags ?? []) {
    if (tag.startsWith('f:')) meta.frequencyPerMillion = Number.parseFloat(tag.slice(2));
    if (tag.startsWith('s:')) meta.syllables = Number.parseInt(tag.slice(2), 10);
  }
  return meta;
}

/**
 * Everything Datamuse knows about a word's company: synonyms, antonyms,
 * rhymes and "triggers" (words that keep showing up in the same phrases).
 * Each relation is best-effort — one failing call never sinks the rest.
 */
export async function fetchRelatedWords(word: string, signal?: AbortSignal): Promise<WordRelations> {
  const [syn, ant, rhy, nry, trg, meta] = await Promise.all([
    fetchRelation('syn', word, CAPS.synonyms, signal).catch(() => [] as string[]),
    fetchRelation('ant', word, CAPS.antonyms, signal).catch(() => [] as string[]),
    fetchRelation('rhy', word, CAPS.rhymes, signal).catch(() => [] as string[]),
    fetchRelation('nry', word, CAPS.rhymes, signal).catch(() => [] as string[]),
    fetchRelation('trg', word, CAPS.triggers, signal).catch(() => [] as string[]),
    fetchMeta(word, signal).catch(() => ({}) as WordMeta),
  ]);

  // Merge exact + approximate rhymes, and keep groups from sharing words.
  const seen = new Set<string>([word.toLowerCase()]);
  const dedupe = (words: string[], cap: number): string[] => {
    const out: string[] = [];
    for (const w of words) {
      const k = w.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(w);
      if (out.length >= cap) break;
    }
    return out;
  };

  return {
    synonyms: dedupe(syn, CAPS.synonyms),
    antonyms: dedupe(ant, CAPS.antonyms),
    rhymes: dedupe([...rhy, ...nry], CAPS.rhymes),
    triggers: dedupe(trg, CAPS.triggers),
    meta,
  };
}

export function hasRelations(r: WordRelations): boolean {
  return r.synonyms.length + r.antonyms.length + r.rhymes.length + r.triggers.length > 0;
}
