import { useEffect, useState } from 'react';

interface HeroProps {
  word: string;
  /** kept for API compatibility; no longer used (hero is always in-flow) */
  live?: boolean;
  /** kept for API compatibility; no longer used */
  scale?: number;
}

/**
 * The headword, set in an elaborate calligraphic script and fully legible.
 * Sits in the normal flow above the content — never overlays it.
 * A fine flourish is drawn beneath the word as a signature underline.
 */
export default function HeroWord({ word }: HeroProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    let cancelled = false;

    const markReady = () => {
      if (!cancelled) setReady(true);
    };

    // Explicitly load the script font so the first paint is already calligraphic.
    try {
      void document.fonts?.load('4rem "Pinyon Script"').then(markReady, () => markReady());
    } catch {
      /* ignore */
    }
    // Fallback if the FontFaceSet API is unavailable or the load stalls.
    const timeout = setTimeout(markReady, 1200);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, []);

  return (
    <div className="hero-wrap anim-fadein" style={{ visibility: ready ? 'visible' : 'hidden' }}>
      <h1 className="hero" style={{ '--hero-size': 'clamp(4.5rem, 13vw, 8.5rem)' } as React.CSSProperties}>
        {word}
      </h1>
    </div>
  );
}
