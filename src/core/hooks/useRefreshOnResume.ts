import { useEffect, useRef } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useRefreshRequest } from '../utils/refreshBus';

/** Minimum time between two automatic reloads, so switching apps quickly does not hammer the API. */
export const RESUME_REFRESH_MIN_INTERVAL_MS = 30_000;

/**
 * Reloads a screen's data when the user comes back to the app (Android resume, or the tab becoming visible).
 * Replaces the per-screen Refresh buttons (FF-126): data is fresh when opened and again on return.
 * Retry stays in error states for failures.
 */
export function useRefreshOnResume(reload: () => unknown, minIntervalMs = RESUME_REFRESH_MIN_INTERVAL_MS): void {
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const lastRunRef = useRef(Date.now());
  // Pull to refresh is a request by hand, so the minimum interval does not apply.
  useRefreshRequest(reload);

  useEffect(() => {
    const run = () => {
      const now = Date.now();
      if (now - lastRunRef.current < minIntervalMs) return;
      lastRunRef.current = now;
      void reloadRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') run();
    };

    document.addEventListener('visibilitychange', onVisibility);
    let removeNative: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      const handle = NativeApp.addListener('resume', run);
      removeNative = () => { void handle.then((listener) => listener.remove()); };
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      removeNative?.();
    };
  }, [minIntervalMs]);
}
