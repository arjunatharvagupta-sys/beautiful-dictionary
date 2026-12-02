import { useEffect, useState } from 'react';
import { fetchTrends } from './trends';
import type { TrendPoint } from './trends';

const RETRY_DELAY_MS = 1500;

export interface TrendsState {
  points: TrendPoint[] | null;
  failed: boolean;
}

/**
 * Fetch 50-year ngram frequency data for a word, with a single automatic
 * retry (the endpoint occasionally rate-limits with 429).
 */
export function useTrends(word: string): TrendsState {
  const [state, setState] = useState<TrendsState>({ points: null, failed: false });

  useEffect(() => {
    let cancelled = false;
    const ctrl = new AbortController();
    setState({ points: null, failed: false });

    const run = (attempt: number) => {
      fetchTrends(word, ctrl.signal)
        .then((p) => {
          if (!cancelled) setState({ points: p, failed: false });
        })
        .catch((e: unknown) => {
          if (cancelled || (e as Error).name === 'AbortError') return;
          if (attempt === 0) {
            setTimeout(() => {
              if (!cancelled) run(1);
            }, RETRY_DELAY_MS);
          } else {
            setState({ points: null, failed: true });
          }
        });
    };
    run(0);

    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [word]);

  return state;
}
