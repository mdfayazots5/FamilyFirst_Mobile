import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider, useAuth } from './core/auth/AuthContext';
import { NotificationProvider } from './features/notifications/providers/NotificationProvider';
import { ReportsProvider } from './features/reports/providers/ReportsProvider';
import { ElderSettingsProvider } from './features/elder/providers/ElderSettingsProvider';
import { LocalNotificationProvider } from './core/notifications/LocalNotificationService';
import { FCMService } from './core/notifications/FCMService';
import AppRouter from './core/router/AppRouter';
import { apiForbiddenEvent } from './core/network/apiClient';
import { warmUpMasters } from './core/repositories/MasterDataRepository';
import FFErrorBoundary from './shared/components/FFErrorBoundary';
import { CallProvider } from './core/calls/CallProvider';
import CallLayer from './features/calls/CallLayer';
import { island } from './core/island/islandStore';
import DynamicIsland from './shared/components/DynamicIsland';
import WidgetSync from './core/widgets/WidgetSync';

function AppContent() {
  const { user, isAuthReady } = useAuth();
  useEffect(() => {
    const showPermissionError = (event: Event) =>
      island.show({ id: 'permission', title: 'Not allowed', body: (event as CustomEvent<string>).detail, tone: 'alert', duration: 5000 });
    window.addEventListener(apiForbiddenEvent, showPermissionError);
    return () => window.removeEventListener(apiForbiddenEvent, showPermissionError);
  }, []);

  // FF-172: fetch the common dropdown lists in the background so forms open with them ready.
  useEffect(() => {
    if (isAuthReady && user?.id) warmUpMasters();
  }, [isAuthReady, user?.id]);

  useEffect(() => {
    if (isAuthReady) {
      void FCMService.initialize(user?.id).catch(() => {
        // The service records registration failures.
      });
    }
  }, [isAuthReady, user?.id]);

  return (
    <>
      <FFErrorBoundary>
        <AppRouter />
      </FFErrorBoundary>
      <CallLayer />
      <DynamicIsland />
      <WidgetSync />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <NotificationProvider>
            <ReportsProvider>
              <ElderSettingsProvider>
                <LocalNotificationProvider>
                  <CallProvider>
                    <AppContent />
                  </CallProvider>
                </LocalNotificationProvider>
              </ElderSettingsProvider>
            </ReportsProvider>
          </NotificationProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
