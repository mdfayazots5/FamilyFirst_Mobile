import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/** Vibration feedback (UI standard v5 §1.5). Native only; a browser stays silent, and a failure is never shown. */
const run = (effect: () => Promise<void>) => {
  if (Capacitor.isNativePlatform()) void effect().catch(() => undefined);
};

export const haptics = {
  selection: () => run(() => Haptics.impact({ style: ImpactStyle.Light })),
  success: () => run(() => Haptics.notification({ type: NotificationType.Success })),
  error: () => run(() => Haptics.notification({ type: NotificationType.Error })),
};

/** One listener for every switch, segmented choice, pill and tab, so screens need no code of their own. */
export const startSelectionHaptics = (): void => {
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[role="switch"], [role="radio"], [aria-pressed], nav a')) haptics.selection();
  }, { capture: true });
};
