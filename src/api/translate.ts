export interface Language {
  code: string;
  label: string;
  /** MyMemory uses RFC-3066 codes; most two-letter codes work directly. */
  mm: string;
}

export const LANGUAGES: Language[] = [
  { code: 'es', label: 'Spanish', mm: 'es' },
  { code: 'fr', label: 'French', mm: 'fr' },
  { code: 'de', label: 'German', mm: 'de' },
  { code: 'it', label: 'Italian', mm: 'it' },
  { code: 'pt', label: 'Portuguese', mm: 'pt' },
  { code: 'nl', label: 'Dutch', mm: 'nl' },
  { code: 'sv', label: 'Swedish', mm: 'sv' },
  { code: 'pl', label: 'Polish', mm: 'pl' },
  { code: 'tr', label: 'Turkish', mm: 'tr' },
  { code: 'ru', label: 'Russian', mm: 'ru' },
  { code: 'ja', label: 'Japanese', mm: 'ja' },
  { code: 'ko', label: 'Korean', mm: 'ko' },
  { code: 'zh', label: 'Chinese', mm: 'zh' },
  { code: 'hi', label: 'Hindi', mm: 'hi' },
  { code: 'ar', label: 'Arabic', mm: 'ar' },
  { code: 'el', label: 'Greek', mm: 'el' },
  { code: 'he', label: 'Hebrew', mm: 'he' },
  { code: 'id', label: 'Indonesian', mm: 'id' },
  { code: 'vi', label: 'Vietnamese', mm: 'vi' },
  { code: 'th', label: 'Thai', mm: 'th' },
  { code: 'uk', label: 'Ukrainian', mm: 'uk' },
  { code: 'cs', label: 'Czech', mm: 'cs' },
  { code: 'da', label: 'Danish', mm: 'da' },
  { code: 'fi', label: 'Finnish', mm: 'fi' },
  { code: 'hu', label: 'Hungarian', mm: 'hu' },
  { code: 'ro', label: 'Romanian', mm: 'ro' },
];

interface MyMemoryResponse {
  responseData?: { translatedText?: string; match?: string | number };
  responseStatus?: number | string;
  details?: { error?: string };
}

/**
 * Translate via MyMemory (free, keyless). English → target.
 * MyMemory asks for an email param to lift rate limits; omitted for privacy.
 */
export async function translateText(
  text: string,
  target: Language,
  signal?: AbortSignal,
): Promise<{ translated: string; match: number }> {
  const url =
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}` +
    `&langpair=en|${encodeURIComponent(target.mm)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Translation request failed (${res.status})`);
  const data = (await res.json()) as MyMemoryResponse;
  const response = data.responseData;
  const translated = response?.translatedText;
  if (!translated) {
    const detail = data.details?.error ?? 'empty response';
    throw new Error(`Translation unavailable (${detail})`);
  }
  const matchRaw = response.match;
  const match =
    typeof matchRaw === 'string' ? parseFloat(matchRaw) : typeof matchRaw === 'number' ? matchRaw : 0;
  return { translated: decodeEntities(translated), match };
}

function decodeEntities(s: string): string {
  const el = document.createElement('textarea');
  el.innerHTML = s;
  return el.value;
}
