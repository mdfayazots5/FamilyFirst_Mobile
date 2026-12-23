import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

/** The Appearance setting (UI standard v5): follow the phone, or always light or dark. */
export type Appearance = 'system' | 'light' | 'dark';

const storageKey = 'ff_appearance';
const darkQuery = () => (typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null);

export const getAppearance = (): Appearance => {
  const saved = localStorage.getItem(storageKey);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
};

export const applyAppearance = (appearance: Appearance = getAppearance()): void => {
  const dark = appearance === 'dark' || (appearance === 'system' && Boolean(darkQuery()?.matches));
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#f2f2f7');
  if (Capacitor.isNativePlatform()) {
    // "Dark" means a dark background, so light status bar icons.
    void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
  }
};

export const setAppearance = (appearance: Appearance): void => {
  localStorage.setItem(storageKey, appearance);
  applyAppearance(appearance);
};

/** Call once before the first render, so no light frame shows in dark mode. */
export const startAppearance = (): void => {
  applyAppearance();
  darkQuery()?.addEventListener('change', () => applyAppearance());
};
