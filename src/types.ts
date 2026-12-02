/* ---- Free Dictionary API ---- */
export interface DictPhonetic {
  text?: string;
  audio?: string;
}

export interface DictDefinition {
  definition: string;
  example?: string;
  synonyms: string[];
  antonyms: string[];
}

export interface DictMeaning {
  partOfSpeech: string;
  definitions: DictDefinition[];
  synonyms: string[];
  antonyms: string[];
}

export interface DictEntry {
  word: string;
  phonetic?: string;
  phonetics: DictPhonetic[];
  origin?: string;
  meanings: DictMeaning[];
  sourceUrls: string[];
}

/* ---- Datamuse ---- */
export interface SugWord {
  word: string;
  score: number;
}

/* ---- MyMemory translation ---- */
export interface TranslationResult {
  translatedText: string;
  match: number;
}

/* ---- App-level state ---- */
export type QueryStatus =
  | { kind: 'idle' }
  | { kind: 'loading'; word: string }
  | { kind: 'found'; word: string; entry: DictEntry }
  | { kind: 'miss'; word: string; suggestions: SugWord[] }
  | { kind: 'error'; word: string; message: string };

export interface SavedWord {
  word: string;
  savedAt: number;
}
