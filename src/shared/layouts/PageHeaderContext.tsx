import React from 'react';

/**
 * The screen's title, subtitle and action, shown in the one app header (AppNavShell) instead of a second title
 * row inside the page (founder design review 2026-12-22: "show the tab name in the header, not the brand").
 * FFPageHeader publishes into this when it renders inside the shell; outside the shell it draws itself.
 */
export interface PageHeaderState {
  title?: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  onBack?: () => void;
}

interface PageHeaderContextValue {
  setHeader: (owner: symbol, header: PageHeaderState | null) => void;
}

export const PageHeaderContext = React.createContext<PageHeaderContextValue | null>(null);

/** Shell side: keeps the latest header published by the screen on show. */
export function usePageHeaderHost() {
  const [entry, setEntry] = React.useState<{ owner: symbol; header: PageHeaderState } | null>(null);
  const setHeader = React.useCallback((owner: symbol, header: PageHeaderState | null) => {
    setEntry((current) => {
      if (header) return { owner, header };
      // Only the screen that set the header may clear it (a leaving screen must not wipe the new one).
      return current?.owner === owner ? null : current;
    });
  }, []);
  const value = React.useMemo(() => ({ setHeader }), [setHeader]);
  return { header: entry?.header ?? null, value };
}
