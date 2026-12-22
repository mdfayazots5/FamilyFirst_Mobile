import React, { createContext, useContext, useEffect } from 'react';

/**
 * Elder settings. Founder decision 2026-12-22 (MOBILE_ISSUE_CATALOG UX-11): the whole app uses one font size for
 * every role, so the Elder text-size setting (FF-138) is removed and nothing here changes the text size.
 * Android's own font-size setting still applies to everyone.
 */
interface ElderSettingsContextType {
  /** Always 1: kept so existing callers compile. */
  scale: number;
}

const ElderSettingsContext = createContext<ElderSettingsContextType | undefined>(undefined);

export const ElderSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Drop the stored size from the removed setting so it can never come back on an old install.
  useEffect(() => {
    localStorage.removeItem('elderFontSize');
  }, []);

  return <ElderSettingsContext.Provider value={{ scale: 1 }}>{children}</ElderSettingsContext.Provider>;
};

export const useElderSettings = () => {
  const context = useContext(ElderSettingsContext);
  if (context === undefined) {
    throw new Error('useElderSettings must be used within an ElderSettingsProvider');
  }
  return context;
};
