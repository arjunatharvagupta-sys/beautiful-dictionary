import { useId } from 'react';
import type { TrendPoint } from '../api/trends';

interface Props {
  /** 50-year frequency series (1970–2019), already fetched. */
  points: TrendPoint[];
}

/**
 * "Trend over half a century" — Google Books Ngrams word frequency,
 * 1970 → 2019, as one continuous line. Assumes `points` has already been
 * checked for meaningful data by the caller.
 */
export default function TrendChart({ points }: Props) {
  const gradId = useId();

  const freqs = points.map((p) => p.freqPerMillion);
  const max = Math.max(...freqs);
  const peak = points[freqs.indexOf(max)];
  const first = points[0];
  const last = points[points.length - 1];
  const growth = first.freqPerMillion > 0 ? (last.freqPerMillion / first.freqPerMillion - 1) * 100 : null;

  return (
    <section className="card-soft anim-rise p-5 stagger-children">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink dark:text-cream">
          Trend, 1970 – 2019
        </h3>
        <span className="text-xs text-ink-3 dark:text-cream-3" title={`Peak year: ${peak.year}`}>
          peak {peak.year} · {growth === null ? '—' : `${growth >= 0 ? '+' : ''}${growth.toFixed(0)}%`}
        </span>
      </div>

      <div className="mt-3">
        <TrendLine points={points} gradId={gradId} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums text-ink-3 dark:text-cream-3">
        <span>1970</span>
        <span>1995</span>
        <span>2019</span>
      </div>
      <p className="mt-2 text-[11px] text-ink-3 dark:text-cream-3">
        How often the word appears in published books, per million words — Google Books Ngrams.
      </p>
    </section>
  );
}

function TrendLine({ points, gradId }: { points: TrendPoint[]; gradId: string }) {
  const W = 600;
  const H = 150;
  const PAD = 6;
  const freqs = points.map((p) => p.freqPerMillion);
  const max = Math.max(...freqs);
  const min = 0;
  const x = (i: number) => PAD + (i / (points.length - 1)) * (W - PAD * 2);
  const y = (v: number) => (max === min ? H / 2 : PAD + (1 - (v - min) / (max - min)) * (H - PAD * 2));
  const line = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.freqPerMillion).toFixed(1)}`)
    .join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H} L${x(0).toFixed(1)},${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <path
        key={points[0].year}
        d={line}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="anim-drawline dark:stroke-[var(--color-ember)]"
      />
    </svg>
  );
}
