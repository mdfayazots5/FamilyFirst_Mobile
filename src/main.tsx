import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
// One family (UI standard v5): Apple's system font where it exists, else Inter, shipped inside the app so it also
// works offline. latin-ext carries the rupee sign.
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/inter/latin-ext-700.css';
import './index.css';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { logger } from './core/services/logger';
import { startAppearance } from './core/theme/appearance';
import { startSelectionHaptics } from './core/utils/haptics';

startAppearance();
startSelectionHaptics();

// The Android app ships every page inside the APK, so a page cache would only serve stale files after an update.
if (import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}emergency-sw.js`).catch(error => {
      logger.error('Emergency offline mode could not be installed.', error);
    });
  });
}

// Portrait only (FF-176). The Android activity is locked in the manifest; this covers browsers that allow it.
void (screen.orientation as ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
  ?.lock?.('portrait')?.catch(() => undefined);

if (Capacitor.isNativePlatform()) {
  // Android back button: previous screen, or leave the app from the first screen.
  void NativeApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void NativeApp.minimizeApp();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
