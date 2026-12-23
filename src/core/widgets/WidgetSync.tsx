import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useAuth } from '../auth/AuthContext';
import { UserRole } from '../auth/UserRole';
import { CalendarRepository } from '../../features/calendar/repositories/CalendarRepository';
import { TaskCompletionRepository } from '../../features/child/repositories/TaskCompletionRepository';
import { logger } from '../services/logger';
import { toLocalIsoDate } from '../utils/format';
import { buildSnapshot, type WidgetSnapshot } from './widgetSnapshot';

const FamilyWidgets = registerPlugin<{
  save(options: { snapshot: WidgetSnapshot }): Promise<void>;
  clear(): Promise<void>;
}>('FamilyWidgets');

const widgetLink = 'familyfirst://open';

/**
 * Android only. Saves the widget snapshot when the app opens, resumes and goes to the background, clears it on
 * log out, and opens the screen a widget was tapped for.
 */
export default function WidgetSync() {
  const { user, isAuthReady } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || !isAuthReady) return undefined;
    if (!user) {
      void FamilyWidgets.clear().catch(() => undefined);
      return undefined;
    }
    const { familyId, childProfileId, role } = user;
    if (!familyId || role === UserRole.SUPER_ADMIN || role === UserRole.TEACHER) {
      void FamilyWidgets.clear().catch(() => undefined);
      return undefined;
    }

    let stopped = false;
    const save = async () => {
      try {
        const isParent = role === UserRole.PARENT || role === UserRole.FAMILY_ADMIN;
        const [events, completions, queue] = await Promise.all([
          CalendarRepository.getUpcomingEvents(familyId, 7),
          role === UserRole.CHILD && childProfileId
            ? TaskCompletionRepository.getCompletions(familyId, childProfileId, toLocalIsoDate())
            : undefined,
          isParent ? TaskCompletionRepository.getVerificationQueue(familyId) : undefined,
        ]);
        if (stopped) return;
        await FamilyWidgets.save({
          snapshot: buildSnapshot({
            role,
            events,
            tasksLeft: completions?.filter((item) => item.status !== 'approved' && item.status !== 'submitted').length,
            approvals: queue?.length,
          }),
        });
      } catch (error) {
        logger.warn('Widgets keep their last content', error);
      }
    };

    void save();
    const listeners = [NativeApp.addListener('resume', save), NativeApp.addListener('pause', save)];
    return () => {
      stopped = true;
      listeners.forEach((handle) => void handle.then((listener) => listener.remove()));
    };
  }, [user, isAuthReady]);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || !isAuthReady || !user) return undefined;
    const open = (url?: string) => {
      if (url?.startsWith(`${widgetLink}/`)) navigate(url.slice(widgetLink.length));
    };
    // A cold start from a widget arrives as the launch URL, once.
    void NativeApp.getLaunchUrl().then((launch) => {
      if (launch?.url && sessionStorage.getItem('ff_launch_url') !== launch.url) {
        sessionStorage.setItem('ff_launch_url', launch.url);
        open(launch.url);
      }
    });
    const handle = NativeApp.addListener('appUrlOpen', (event) => open(event.url));
    return () => void handle.then((listener) => listener.remove());
  }, [user, isAuthReady, navigate]);

  return null;
}
