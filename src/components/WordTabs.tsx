import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';

export interface TabDef {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * Folder-style tabbed content area: tabs are manila folder pulls sitting on
 * top of an open "sheet" that holds the panel. Arrow keys move between tabs;
 * a hidden tab (e.g. no etymology for this word) never becomes selectable.
 */
export default function WordTabs({ tabs }: { tabs: TabDef[] }) {
  const [active, setActive] = useState(tabs[0]?.id ?? '');
  const current = tabs.some((t) => t.id === active) ? active : (tabs[0]?.id ?? '');

  const onKey = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === current);
    if (i < 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActive(tabs[(i + 1) % tabs.length].id);
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActive(tabs[(i - 1 + tabs.length) % tabs.length].id);
    }
  };

  return (
    <div className="tabs-wrap">
      <div role="tablist" aria-label="Word details" onKeyDown={onKey} className="tabs-rail">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            id={`tab-${t.id}`}
            aria-selected={t.id === current}
            aria-controls={`panel-${t.id}`}
            tabIndex={t.id === current ? 0 : -1}
            onClick={() => setActive(t.id)}
            className="tab-folder"
          >
            {t.label}
          </button>
        ))}
      </div>

      {tabs.map((t) =>
        t.id === current ? (
          <div
            key={t.id}
            role="tabpanel"
            id={`panel-${t.id}`}
            aria-labelledby={`tab-${t.id}`}
            className="tab-sheet anim-fadein"
          >
            {t.content}
          </div>
        ) : null,
      )}
    </div>
  );
}
