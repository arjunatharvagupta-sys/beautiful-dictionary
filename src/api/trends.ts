/**
 * Google Books Ngrams — word frequency across published books, year by year.
 * Covers 1970 → 2019 (the endpoint's reliable modern window), which gives us a
 * genuine half-century "trend" line — far more historical depth than Wikipedia
 * pageviews (which only exist since 2015).
 *
 * The endpoint sends no CORS headers, so requests go through the dev-server
 * proxy at /ngrams (see vite.config.ts).
 */

export interface TrendPoint {
  year: number;
  /** Relative frequency: occurrences per million words of published text. */
  freqPerMillion: number;
}

export async function fetchTrends(word: string, signal?: AbortSignal): Promise<TrendPoint[]> {
  const url =
    `/ngrams/json?content=${encodeURIComponent(word.toLowerCase())}` +
    `&year_start=1970&year_end=2019&smoothing=0`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Ngrams request failed (${res.status})`);
  const data = (await res.json()) as Array<{ timeseries?: number[] }>;
  const series = data?.[0]?.timeseries ?? [];
  return series.map((v, i) => ({
    year: 1970 + i,
    freqPerMillion: v * 1_000_000,
  }));
}
