import type { SugWord } from '../types';

const API = 'https://api.datamuse.com';

/**
 * Prefix suggestions for the search box (instant "as you type" results).
 * Ordered by score, which Datamuse roughly ranks by frequency.
 */
export async function fetchSuggestions(prefix: string, signal?: AbortSignal): Promise<SugWord[]> {
  if (!prefix.trim()) return [];
  const res = await fetch(`${API}/sug?s=${encodeURIComponent(prefix)}&max=8`, { signal });
  if (!res.ok) throw new Error(`Suggest request failed (${res.status})`);
  const data = (await res.json()) as SugWord[];
  return data.filter((s) => /^[a-zA-Z][a-zA-Z'’-]*$/.test(s.word));
}

/**
 * Spelling-correction candidates when a lookup misses.
 * `sp` with wildcard padding does fuzzy matching against the corpus.
 */
export async function fetchSpellingCorrections(word: string, signal?: AbortSignal): Promise<SugWord[]> {
  const res = await fetch(
    `${API}/sug?s=${encodeURIComponent(word)}&sp=*${encodeURIComponent(word)}*&max=8`,
    { signal },
  );
  if (!res.ok) throw new Error(`Spell request failed (${res.status})`);
  const data = (await res.json()) as SugWord[];
  return data.filter((s) => s.word.toLowerCase() !== word.toLowerCase()).slice(0, 5);
}
