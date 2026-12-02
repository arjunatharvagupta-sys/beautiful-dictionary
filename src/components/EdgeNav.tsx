interface Props {
  /** Whether any saved words exist (used for subtle affordance hints). */
  hasSaved: boolean;
  /** Home action: clears state and resets URL. */
  onHome: () => void;
  /** Open the saved/history drawer. */
  onOpenSaved?: () => void;
}

function HomeGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12l9-9 9 9" />
      <path d="M5 10v10h14V10" />
    </svg>
  );
}

function SavedGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21 12 16.5 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z" />
    </svg>
  );
}

export default function EdgeNav({ hasSaved, onHome, onOpenSaved }: Props) {
  return (
    <nav className="edge-nav" aria-label="Page corners">
      {/* top-left corner: home */}
      <a
        href="#"
        onClick={(e) => {
          e.preventDefault();
          onHome();
        }}
        className="edge-corner edge-corner-left"
        aria-label="Return home"
      >
        <span className="edge-label">
          <span className="edge-icon" aria-hidden>
            <HomeGlyph />
          </span>
          <span>Home</span>
        </span>
      </a>

      {/* wordmark, center-top */}
      <div className="edge-wordmark" aria-hidden>
        Lexica
      </div>

      {/* top-right corner: saved */}
      <button
        type="button"
        onClick={onOpenSaved}
        disabled={!hasSaved && !onOpenSaved}
        className="edge-corner edge-corner-right"
        aria-label={hasSaved ? 'Open saved words' : 'Saved words'}
      >
        <span className="edge-label">
          <span className="edge-icon" aria-hidden>
            <SavedGlyph />
          </span>
          <span>Saved</span>
        </span>
      </button>
    </nav>
  );
}
