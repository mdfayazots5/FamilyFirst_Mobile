import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { logger } from './core/services/logger';

// The Android app ships every page inside the APK, so a page cache would only serve stale files after an update.
if (import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}emergency-sw.js`).catch(error => {
      logger.error('Emergency offline mode could not be installed.', error);
    });
  });
}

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
