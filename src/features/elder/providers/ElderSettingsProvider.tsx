import React, { createContext, useContext, useLayoutEffect, useState } from 'react';
import { useAuth } from '../../../core/auth/AuthContext';
import { UserRole } from '../../../core/auth/UserRole';

interface ElderSettingsContextType {
  fontSize: string;
  setFontSize: (size: string) => void;
  scale: number;
}

const ElderSettingsContext = createContext<ElderSettingsContextType | undefined>(undefined);

/**
 * Stored setting → root text scale. The app sizes text in rem, so the scale must be set on the root element;
 * a font-size on a wrapper div (the old approach) left almost every label unchanged (FF-131 Elder text size).
 * The steps stay gentle so phone layouts do not break: 16 px, 18 px, 20 px.
 */
const ROOT_SCALE: Record<string, number> = { '1.0': 1, '1.3': 1.125, '1.6': 1.25 };

export const ElderSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [fontSize, setFontSizeState] = useState(localStorage.getItem('elderFontSize') || '1.3');

  const setFontSize = (size: string) => {
    setFontSizeState(size);
    localStorage.setItem('elderFontSize', size);
  };

  const scale = ROOT_SCALE[fontSize] ?? 1.125;
  // The provider wraps the whole app; only an Elder session gets the larger text.
  const isElder = useAuth().user?.role === UserRole.ELDER;
  const rootScale = isElder ? scale : 1;

  // Applies while an Elder is signed in and restores the default when they leave (sign-out, role switch).
  useLayoutEffect(() => {
    if (rootScale === 1) return undefined;
    const root = document.documentElement;
    const previous = root.style.fontSize;
    root.style.fontSize = `${16 * rootScale}px`;
    return () => {
      root.style.fontSize = previous;
    };
  }, [rootScale]);

  return (
    <ElderSettingsContext.Provider value={{ fontSize, setFontSize, scale }}>
      <div className="min-h-screen">{children}</div>
    </ElderSettingsContext.Provider>
  );
};

export const useElderSettings = () => {
  const context = useContext(ElderSettingsContext);
  if (context === undefined) {
    throw new Error('useElderSettings must be used within an ElderSettingsProvider');
  }
  return context;
};
