import type { DictEntry, DictMeaning } from '../types';

const API = 'https://api.dictionaryapi.dev/api/v2/entries/en';
const TIMEOUT_MS = 3000;
const DATAMUSE_TIMEOUT_MS = 4000;

export class NotFoundError extends Error {
  constructor(word: string) {
    super(`No definition found for "${word}"`);
    this.name = 'NotFoundError';
  }
}

export async function fetchDictionaryEntry(word: string, signal?: AbortSignal): Promise<DictEntry> {
  // Fast primary: Datamuse answers in ~100ms and always has CORS.
  // The dictionary API has been returning 522s and 20s timeouts recently,
  // so we try Datamuse first and only fall back to it when Datamuse has no
  // definition at all (the word doesn't exist or Datamuse is broken).
  const ctrl = new AbortController();
  const datamuseTimer = setTimeout(() => ctrl.abort(), DATAMUSE_TIMEOUT_MS);
  const onOuterAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onOuterAbort, { once: true });

  try {
    const datamuse = await fetchDatamuseEntry(word, ctrl.signal).catch(() => null);
    if (datamuse) return datamuse;
  } finally {
    clearTimeout(datamuseTimer);
    signal?.removeEventListener('abort', onOuterAbort);
  }

  // Datamuse had nothing — fall back to the dictionary API (richer entry:
  // phonetics, audio, examples, synonyms).
  try {
    return await attemptFetch(word, signal);
  } catch (e) {
    if (e instanceof NotFoundError || signal?.aborted) throw e;
    if (isAbortError(e)) throw new Error('The dictionary service took too long to respond');
    throw e instanceof Error ? e : new Error('Dictionary request failed');
  }
}

const audioCache = new Map<string, Promise<string | null>>();

/**
 * Best-effort lookup of a human pronunciation recording for a word.
 * Primary: the dictionary API's Wikimedia Commons audio. Fallback: the
 * matching "En-us-<word>.ogg" / "En-ca-<word>.ogg" file on Wikimedia Commons.
 * Returns null when nothing exists; results are cached per word.
 */
export function fetchAudio(word: string): Promise<string | null> {
  const key = word.toLowerCase();
  if (audioCache.has(key)) return audioCache.get(key)!;

  const promise = fetchDictionaryAudio(key).catch(() => fetchCommonsAudio(key).catch(() => null));
  audioCache.set(key, promise);
  return promise;
}

/** The dictionary API serves Commons audio, but has been flaky (522s). */
async function fetchDictionaryAudio(key: string): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API}/${encodeURIComponent(key)}`, { signal: ctrl.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as DictEntry[];
    const urls = (Array.isArray(data) ? data : [])
      .flatMap((e) => (Array.isArray(e.phonetics) ? e.phonetics : []))
      .map((p) => p.audio)
      .filter((a): a is string => !!a);
    const url = urls[0];
    return url ? (url.startsWith('//') ? `https:${url}` : url) : null;
  } finally {
    clearTimeout(timer);
  }
}

/** Ask Wiktionary for the word's audio files, then resolve a Commons URL. */
async function fetchCommonsAudio(key: string): Promise<string | null> {
  const titles = ['us', 'ca', 'uk']
    .map((v) => `File:En-${v}-${key}.ogg`)
    .join('|');
  const res = await fetch(
    `https://en.wiktionary.org/w/api.php?action=query&titles=${encodeURIComponent(titles)}` +
      '&prop=imageinfo&iiprop=url&format=json&origin=*',
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: { pages?: Record<string, { imageinfo?: Array<{ url?: string }> }> };
  };
  const pages = Object.values(data.query?.pages ?? {});
  const url = pages.map((p) => p.imageinfo?.[0]?.url).find((u): u is string => !!u);
  if (!url) return null;
  // Strip the tracking params so the browser caches cleanly.
  return url.split('?')[0];
}

async function attemptFetch(word: string, signal?: AbortSignal): Promise<DictEntry> {
  const url = `${API}/${encodeURIComponent(word.toLowerCase())}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const onOuterAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onOuterAbort, { once: true });

  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (res.status === 404) throw new NotFoundError(word);
    if (!res.ok) throw new Error(`Dictionary request failed (${res.status})`);
    const data = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(data) || data.length === 0) throw new NotFoundError(word);
    return normalizeEntry(data, word);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }
}

function isAbortError(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

/** Pick the richest entry: most definitions, then most meanings. */
function normalizeEntry(data: Array<Record<string, unknown>>, word: string): DictEntry {
  const entries = data as unknown as DictEntry[];
  const score = (e: DictEntry) =>
    e.meanings.reduce((n, m) => n + m.definitions.length, 0) * 100 + e.meanings.length;
  const best = [...entries].sort((a, b) => score(b) - score(a))[0];
  return {
    ...best,
    word: best.word || word,
    phonetics: Array.isArray(best.phonetics) ? best.phonetics : [],
    meanings: Array.isArray(best.meanings) ? best.meanings : [],
    sourceUrls: Array.isArray(best.sourceUrls) ? best.sourceUrls : [],
  };
}

/* ---- Datamuse fallback ---- */

const POS_NAMES: Record<string, string> = {
  n: 'noun',
  v: 'verb',
  adj: 'adjective',
  adv: 'adverb',
  u: '',
};

/**
 * Definitions from Datamuse (`md=d`), shaped like a DictEntry. No phonetics,
 * audio, examples or synonyms — but enough to keep the page useful.
 */
async function fetchDatamuseEntry(word: string, signal?: AbortSignal): Promise<DictEntry | null> {
  const res = await fetch(
    `https://api.datamuse.com/words?sp=${encodeURIComponent(word.toLowerCase())}&md=d&max=1`,
    { signal },
  );
  if (!res.ok) return null;
  const data = (await res.json()) as Array<{ word: string; defs?: string[] }>;
  const hit = data.find((d) => d.word.toLowerCase() === word.toLowerCase() && d.defs && d.defs.length > 0);
  if (!hit) return null;

  // Each def looks like "n\tAn unsought, unintended…". Group by part of speech.
  const byPos = new Map<string, string[]>();
  for (const raw of hit.defs ?? []) {
    const tab = raw.indexOf('\t');
    if (tab < 0) continue;
    const posTag = raw.slice(0, tab);
    const definition = raw.slice(tab + 1).trim();
    if (!definition) continue;
    const pos = POS_NAMES[posTag] ?? posTag;
    const list = byPos.get(pos) ?? [];
    list.push(definition);
    byPos.set(pos, list);
  }

  const meanings: DictMeaning[] = [...byPos.entries()]
    .filter(([pos]) => pos.length > 0)
    .map(([partOfSpeech, defs]) => ({
      partOfSpeech,
      definitions: defs.map((definition) => ({ definition, synonyms: [], antonyms: [] })),
      synonyms: [],
      antonyms: [],
    }));
  if (meanings.length === 0) return null;

  return {
    word: hit.word,
    phonetics: [],
    meanings,
    sourceUrls: ['https://www.datamuse.com/api/'],
  };
}
