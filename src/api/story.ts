/* ---- Wiktionary enrichment: origin story + real usage examples ---- */

export interface StoryStep {
  /** Surface form at this point in the chain, e.g. "serendipity" or "serendipitous". */
  form: string;
  /** Language of this form. */
  lang: string;
}

export interface WordStory {
  /** Clean narrative paragraph(s) describing where the word came from. */
  narrative: string;
  /** Ordered origin chain, oldest first. */
  chain: StoryStep[];
  /** Real usage sentences from the definitions, ready to display. */
  examples: UsageExample[];
  /** Dictionary translations grouped by language. */
  translations: TranslationEntry[];
}

/** A real usage sentence, stripped of HTML. */
export interface UsageExample {
  text: string;
}

/** One language's translations from the Wiktionary translations table. */
export interface TranslationEntry {
  lang: string;
  words: string[];
}

const REST = 'https://en.wiktionary.org/api/rest_v1/page/definition/';
const ACTION = 'https://en.wiktionary.org/w/api.php';
const TIMEOUT_MS = 6000;

/** Language display names for the codes Wiktionary returns. */
const LANG_NAMES: Record<string, string> = {
  en: 'English',
  enm: 'Middle English',
  ang: 'Old English',
  la: 'Latin',
  grc: 'Ancient Greek',
  el: 'Greek',
  frm: 'Middle French',
  fro: 'Old French',
  fr: 'French',
  gmw: 'West Germanic',
  gem: 'Proto-Germanic',
  'gem-pro': 'Proto-Germanic',
  'ine-pro': 'Proto-Indo-European',
  de: 'German',
  nl: 'Dutch',
  dum: 'Middle Dutch',
  odt: 'Old Dutch',
  non: 'Old Norse',
  got: 'Gothic',
  ar: 'Arabic',
  fa: 'Persian',
  hi: 'Hindi',
  sa: 'Sanskrit',
  it: 'Italian',
  es: 'Spanish',
  pt: 'Portuguese',
  ru: 'Russian',
  ja: 'Japanese',
  zh: 'Chinese',
  ko: 'Korean',
  xno: 'Anglo-Norman',
  is: 'Icelandic',
  fo: 'Faroese',
  nn: 'Norwegian Nynorsk',
  nb: 'Norwegian Bokmål',
  no: 'Norwegian',
  da: 'Danish',
  sv: 'Swedish',
  sco: 'Scots',
  fy: 'West Frisian',
  af: 'Afrikaans',
  sga: 'Old Irish',
  ga: 'Irish',
  cy: 'Welsh',
  goh: 'Old High German',
  gml: 'Middle Low German',
  gmq: 'North Germanic',
  cel: 'Celtic',
  brx: 'Bodo',
  cu: 'Old Church Slavonic',
};

export function langName(code: string): string {
  if (LANG_NAMES[code]) return LANG_NAMES[code];
  if (code.endsWith('-pro')) return `Proto-${code.replace(/-pro$/, '')}`;
  return code;
}

/**
 * Fetch the Wiktionary etymology section plus parsed example sentences for a
 * word in one request. Returns null when Wiktionary has nothing — callers
 * treat the whole enrichment as optional.
 */
export async function fetchWordStory(word: string, signal?: AbortSignal): Promise<WordStory | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const onOuterAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onOuterAbort, { once: true });

  try {
    const res = await fetch(REST + encodeURIComponent(word.toLowerCase()), { signal: ctrl.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as WiktionaryDefinition;
    const english = data.en;
    if (!Array.isArray(english) || english.length === 0) return null;

    // Parsed example sentences arrive with "<b>happy</b>" markup over the headword.
    const examples: UsageExample[] = english
      .flatMap((s) => s.definitions ?? [])
      .flatMap((d) => d.examples ?? [])
      .map(stripHtml)
      .map((t) => t.trim())
      .filter((t) => t.length >= 12 && t.length <= 180 && /\s/.test(t))
      .filter((t, i, arr) => arr.indexOf(t) === i)
      .slice(0, 3)
      .map((text) => ({ text }));

    const wikitext = await fetchWikitext(word, ctrl.signal);
    const etymRaw = wikitext ? sliceEtymology(wikitext) : null;
    const narrative = etymRaw ? cleanWikitext(etymRaw) : null;
    const transSection = wikitext ? sliceTranslationsSection(wikitext) : null;

    return {
      narrative: narrative ?? '',
      chain: narrative ? extractChain(narrative) : [],
      examples,
      translations: transSection ? parseTranslations(transSection) : [],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }
}

/* ---- Etymology: slice the English section out of the full page wikitext ---- */

async function fetchWikitext(word: string, signal?: AbortSignal): Promise<string | null> {
  const url =
    ACTION +
    '?action=parse&page=' +
    encodeURIComponent(word.toLowerCase()) +
    '&prop=wikitext&formatversion=2&format=json&origin=*';
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as { parse?: { wikitext?: string } };
    return data.parse?.wikitext ?? null;
  } catch {
    return null;
  }
}

/** Languages we show in the Translate tab, mapped from Wiktionary names. */
const WANTED_LANGS: Record<string, string> = {
  spanish: 'Spanish',
  french: 'French',
  german: 'German',
  italian: 'Italian',
  portuguese: 'Portuguese',
  dutch: 'Dutch',
  swedish: 'Swedish',
  danish: 'Danish',
  finnish: 'Finnish',
  norwegian: 'Norwegian',
  polish: 'Polish',
  czech: 'Czech',
  hungarian: 'Hungarian',
  romanian: 'Romanian',
  turkish: 'Turkish',
  ukrainian: 'Ukrainian',
  russian: 'Russian',
  greek: 'Greek',
  hebrew: 'Hebrew',
  arabic: 'Arabic',
  hindi: 'Hindi',
  thai: 'Thai',
  vietnamese: 'Vietnamese',
  indonesian: 'Indonesian',
  korean: 'Korean',
  japanese: 'Japanese',
  mandarin: 'Chinese',
};

/**
 * Pull the first ===Translations=== section out of the English block.
 */
function sliceTranslationsSection(wikitext: string): string | null {
  const lines = wikitext.split('\n');
  let inEnglish = false;
  let start = -1;
  let level = 3;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!inEnglish) {
      if (/^==\s*English\s*==\s*$/.test(line)) inEnglish = true;
      continue;
    }
    // May be ===Translations=== or ====Translations==== under a POS heading.
    const m = line.match(/^(={3,4})\s*Translations\s*\1\s*$/);
    if (m) {
      start = i + 1;
      level = m[1].length;
      break;
    }
    if (/^==[^=]/.test(line)) break;
  }
  if (start < 0) return null;
  // Stop at any heading of the same level or higher.
  const endRe = new RegExp('^={1,' + level + '}[^=]');
  let end = lines.length;
  for (let i = start; i < lines.length; i++) {
    if (endRe.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join('\n') || null;
}

/**
 * Parse "* Spanish: {{t+|es|feliz|m|f}}, {{t|es|contento}}" lines into
 * { lang, words } entries for the languages we surface.
 */
function parseTranslations(section: string): TranslationEntry[] {
  const out: TranslationEntry[] = [];
  for (const line of section.split('\n')) {
    const m = line.match(/^\*\s*([^:*]+?):\s*(.*)$/);
    if (!m) continue;
    const lineLang = m[1].trim().toLowerCase();
    const wantedKey = Object.keys(WANTED_LANGS).find((k) => lineLang.includes(k));
    if (!wantedKey) continue;

    // Drop qualifier wrappers, then harvest the t/t+ templates.
    const cleaned = m[2]
      .replace(/\{\{(?:qualifier|q|ttbc)\|[^{}]*\}\}/gi, '')
      .replace(/\{\{[^{}]*\}\}/g, (tpl) => (/\{\{t\+?\|/.test(tpl) ? tpl : ''));
    const words: string[] = [];
    for (const tm of cleaned.matchAll(/\{\{t\+?\|([^{}|]+)\|([^{}|]+)[^{}]*\}\}/g)) {
      // Param 2 is the translation itself; later params are gender/alt/translit.
      const w = tm[2]
        .replace(/<[^>]*>/g, '')
        .replace(/^tr=/, '')
        .trim();
      // Skip bare gender markers and romanization params.
      if (!w || /^[mfnp]+$/.test(w) || words.includes(w)) continue;
      words.push(w);
      if (words.length >= 4) break;
    }
    if (words.length > 0) out.push({ lang: WANTED_LANGS[wantedKey], words });
    if (out.length >= 10) break;
  }
  return out;
}

/**
 * Pull the first Etymology section out of the English block of a full page
 * of wikitext. Handles both `===Etymology===` and `===Etymology 1===`, and
 * stops at the next heading of the same level or higher.
 */
function sliceEtymology(wikitext: string): string | null {
  const lines = wikitext.split('\n');
  let inEnglish = false;
  let start = -1;
  let level = 3;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!inEnglish) {
      if (/^==\s*English\s*==\s*$/.test(line)) inEnglish = true;
      continue;
    }
    const m = line.match(/^(={2,})\s*Etymology(?:\s+\d+)?\s*\1\s*$/);
    if (m) {
      start = i + 1;
      level = m[1].length;
      break;
    }
    // A new top-level language ends the English block before any etymology.
    if (/^==[^=]/.test(line)) break;
  }
  if (start < 0) return null;
  const endRe = new RegExp(`^={1,${level}}[^=]`);
  let end = lines.length;
  for (let i = start; i < lines.length; i++) {
    if (endRe.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join('\n').trim() || null;
}

/* ---- Cleanup helpers ---- */

/** Strip HTML tags and entities from parsed Wiktionary fragments. */
function stripHtml(s: string): string {
  return s
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s{2,}/g, ' ');
}

/** Expand etymology templates to prose, then strip the remaining markup. */
function cleanWikitext(raw: string): string {
  return expandTemplates(raw)
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^/>]*\/>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/'''?/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/**
 * Turn the common etymology templates into prose, innermost first:
 * {{der|en|enm|happy||fortunate}} → "Middle English happy (“fortunate”)",
 * {{af|en|hap<t:luck>|-y}} → "hap + -y", {{cog|is|heppinn||lucky}} →
 * "Icelandic heppinn (“lucky”)". Unknown templates vanish.
 */
function expandTemplates(raw: string): string {
  let out = raw;
  for (let pass = 0; pass < 6 && out.includes('{{'); pass++) {
    out = out.replace(/\{\{([^{}]*)\}\}/g, (_m: string, body: string, offset: number) => {
      // If the text right before the template already says "from", the
      // template only needs to supply the mention, not the verb.
      const before = out.slice(Math.max(0, offset - 16), offset);
      const afterPrep = /(?:^|[\s(])(?:from|with|and|or|to|of|in|via)\s*$/i.test(before);
      return renderTemplate(body, afterPrep);
    });
  }
  return out;
}

function renderTemplate(body: string, afterPrep: boolean): string {
  const tokens = body.split('|').map((t) => t.trim());
  const name = (tokens.shift() ?? '').toLowerCase();

  const named: Record<string, string> = {};
  const pos: string[] = [];
  for (const t of tokens) {
    const eq = t.indexOf('=');
    if (eq > 0 && /^[a-z][a-z0-9-]*$/i.test(t.slice(0, eq))) named[t.slice(0, eq).toLowerCase()] = t.slice(eq + 1);
    else pos.push(t);
  }
  switch (name) {
    // {{der|en|enm|happy||fortunate}} — target lang first, then source.
    case 'der':
    case 'inh':
    case 'etro': {
      const [src, word, alt] = [pos[1], pos[2], pos[3]];
      const g = named.t || named.gloss || pos[4] || '';
      if (!src || !word) return '';
      return `${langName(src)} ${alt || word}${g ? ` (“${g}”)` : ''}`;
    }
    case 'bor':
    case 'lbor':
    case 'slbor':
    case 'obor': {
      const [src, word, alt] = [pos[1], pos[2], pos[3]];
      const g = named.t || named.gloss || pos[4] || '';
      if (!src || !word) return '';
      const mention = `${langName(src)} ${alt || word}${g ? ` (“${g}”)` : ''}`;
      return afterPrep ? mention : `borrowed from ${mention}`;
    }
    // {{m|enm|happy||fortunate}} — lang, word, alt display, gloss.
    case 'm':
    case 'l':
    case 'link': {
      const [word, alt] = [pos[1], pos[2]];
      const g = named.t || named.gloss || pos[3] || '';
      if (!word) return '';
      return `${alt || word}${g ? ` (“${g}”)` : ''}`;
    }
    // {{cog|is|heppinn||lucky}} — source lang first, no target.
    case 'cog': {
      const [src, word, alt] = [pos[0], pos[1], pos[2]];
      const g = named.t || named.gloss || pos[3] || '';
      if (!src || !word) return '';
      return `${langName(src)} ${alt || word}${g ? ` (“${g}”)` : ''}`;
    }
    case 'af':
    case 'affix':
    case 'com':
    case 'compound': {
      const parts = pos.slice(1).map((p) => p.replace(/<[^>]*>/g, '').replace(/^\+/, '')).filter(Boolean);
      return parts.join(' + ');
    }
    case 'suf':
    case 'suffix': {
      const [stem, suf] = [pos[1], pos[2]];
      return stem && suf ? `${stem} + ${suf}` : '';
    }
    case 'w':
    case 'wikipedia':
    case 'slim-wikipedia': {
      return pos[0] || '';
    }
    case 'pre':
    case 'prefix': {
      const [pre, stem] = [pos[1], pos[2]];
      return pre && stem ? `${pre} + ${stem}` : '';
    }
    default:
      return '';
  }
}

/**
 * Heuristic origin chain: find "From X", "Borrowed from X", "Inherited from
 * X" patterns in the narrative and turn them into an ordered timeline.
 */
function extractChain(narrative: string): StoryStep[] {
  const steps: StoryStep[] = [];
  const seen = new Set<string>();
  const re = /\b(?:[Ff]rom|[Bb]orrowed\s+[Ff]rom|[Ll]earned\s+[Bb]orrowing\s+[Ff]rom|[Ii]nherited\s+[Ff]rom|[Dd]erived\s+[Ff]rom|[Tt]aken\s+[Ff]rom)\s+(?:the\s+)?((?:Proto-[A-Za-z-]+|[A-Z][a-z\u00e4\u00f6\u00fc\u00df\u00e9\u00e8\u00ea\u00e1\u00e0\u00ed\u00f3\u00fa\u00f1]+(?:\s+[A-Z][a-z\u00e4\u00f6\u00fc\u00df\u00e9\u00e8\u00ea\u00e1\u00e0\u00ed\u00f3\u00fa\u00f1]+){0,2}))/g;
  const stop = new Set(['and', 'or', 'the', 'a', 'an', 'via', 'through', 'by', 'of', 'from']);
  for (const m of narrative.matchAll(re)) {
    const raw = m[1];
    const code = codeForName(raw);
    if (!code) continue;
    // The word itself often follows the language name, e.g. "From Middle
    // English happy" — prefer it as the displayed form.
    const rest = narrative.slice((m.index ?? 0) + m[0].length);
    const w = rest.match(/^\s+(\*?[^\sA-Z,;()]+)/);
    const form = w && !stop.has(w[1]) ? w[1] : raw;
    const key = `${code}:${form.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    steps.push({ form, lang: langName(code) });
  }
  return steps;
}

/** Reverse map a display name back to a Wiktionary-ish code for display only. */
function codeForName(name: string): string | null {
  const n = name.toLowerCase();
  if (n.startsWith('proto-')) return n;
  const map: Array<[string, string]> = [
    ['old english', 'ang'],
    ['middle english', 'enm'],
    ['old french', 'fro'],
    ['middle french', 'frm'],
    ['anglo-norman', 'xno'],
    ['old norse', 'non'],
    ['old high german', 'goh'],
    ['middle low german', 'gml'],
    ['old irish', 'sga'],
    ['latin', 'la'],
    ['greek', 'grc'],
    ['french', 'fr'],
    ['german', 'de'],
    ['dutch', 'nl'],
    ['spanish', 'es'],
    ['italian', 'it'],
    ['icelandic', 'is'],
    ['scots', 'sco'],
    ['arabic', 'ar'],
    ['persian', 'fa'],
    ['sanskrit', 'sa'],
    ['hindi', 'hi'],
  ];
  for (const [needle, code] of map) if (n.includes(needle)) return code;
  return null;
}

interface WiktionaryDefinition {
  en?: Array<{
    definitions?: Array<{
      definition?: string;
      examples?: string[];
    }>;
  }>;
}
