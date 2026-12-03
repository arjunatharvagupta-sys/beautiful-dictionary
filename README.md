# Lexica

> A dictionary that gets out of your way.

A dictionary in the browser: type a word and get the answer — definitions, pronunciation, the words around it, where it came from, how it's said in another language, and how often it's been printed for the last fifty years. No sign-up, no API keys, no paywall, no ads.

Built with React 19, TypeScript and Tailwind 4 on Vite.

## What you get for one word

| Panel | What it shows |
|---|---|
| **Definition** | Part of speech, senses, examples, synonyms and antonyms, with source attribution |
| **Related** | Thesaurus-style neighbours — means-like, sounds-like, rhymes with, broader, narrower |
| **Story** | Where the word came from: etymology and first recorded use, pulled from Wiktionary |
| **Translation** | The word rendered into another language, with the source language named |
| **Trend** | A usage line from 1970 to 2019 — occurrences per million words of published text |
| **Saved** | Words you star, kept on your machine |
| **History** | Everything you've looked up, one click to return |

Searches are debounced, typo'd words get spelling suggestions, and a word that doesn't exist says so instead of hanging.

## Quick start

```bash
npm install
npm run dev        # → http://localhost:5173
```

Production build:

```bash
npm run build      # typecheck + bundle → dist/
npm run preview    # serve the built site
```

Node 18+ is required. There is **nothing to configure** — every data source below is public and keyless.

## Where the data comes from

All five sources are free and require no key. They differ in speed and coverage, so the app queries them in the order that fails fastest:

| Source | Used for | Why it's in this order |
|---|---|---|
| [Datamuse](https://www.datamuse.com/api/) | Definitions (primary), autocomplete, relations | ~100 ms and always sends CORS headers |
| [dictionaryapi.dev](https://dictionaryapi.dev/) | Definitions (fallback) | Richer entries, but historically 522s and 20 s timeouts |
| [Wiktionary REST](https://en.wiktionary.org/api/rest_v1/) + [MediaWiki API](https://www.mediawiki.org/wiki/API:Main_page) | Etymology, first use | The only good free source for word history |
| [MyMemory](https://mymemory.translated.net/doc/spec.php) | Translation | No key needed for modest volume |
| [Google Books Ngrams](https://books.google.com/ngrams) | The trend line | Half a century of real usage data |

If Datamuse has no entry, the app falls through to `dictionaryapi.dev` and only reports "not found" when both are empty — so a single flaky API can't break a lookup.

### The one thing that needs the dev server

The Ngrams endpoint sends **no CORS headers**, so the browser can't call it directly. `vite.config.ts` proxies `/ngrams` through the dev server. That means:

- `npm run dev` — trend charts work.
- `npm run preview` / a static host — the proxy isn't there; the trend panel is the only feature that needs it.

Everything else is a direct browser request and works from any static host.

## Project structure

```
src/
  api/
    dictionary.ts     definitions — Datamuse first, dictionaryapi.dev fallback
    datamuse.ts       autocomplete + spelling corrections
    relations.ts      thesaurus neighbours
    story.ts          etymology via Wiktionary
    translate.ts      MyMemory translation
    trends.ts         Google Books Ngrams
    useTrends.ts      a hook so the trend request can't outlive the word
  components/         SearchBar, WordEntry, WordTabs, WordStory, TranslationPanel,
                      TrendChart, SavedDrawer, EdgeNav, HeroWord
  hooks/              useDebounce, useLocalStorage
  types.ts            shared shapes for every API response
  App.tsx             query state machine: idle → loading → entry / not-found / error
```

Each API module owns its own timeout and abort handling, so typing a new word cancels the previous in-flight request instead of racing it.

## Saved words and history

Both live in `localStorage` — `lexica.saved`, `lexica.history`, and `lexica.lang` for your translation target. Nothing is sent anywhere; clearing site data clears them.

## Design notes

- The entry is the page: no sidebar, no chrome competing with the definition.
- `EdgeNav` moves you between recent words without going back to the search box.
- Loading states are deliberate — a skeleton rather than a spinner, so the layout doesn't jump when the entry lands.

## Limitations

- English → other languages only, via MyMemory's free tier; heavy use will hit its anonymous daily cap.
- The trend line stops at 2019 because that's where the Ngrams corpus is reliable.
- Wiktionary etymology isn't available for every word; the Story tab hides itself rather than showing an empty panel.

## License

Personal project. Definitions, translations and frequency data belong to the services listed above and are used under their public terms.
