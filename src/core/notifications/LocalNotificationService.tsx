import React, { createContext, useContext, useCallback } from 'react';
import { island } from '../island/islandStore';
import { NotificationPayload, useNotificationNavigation } from './NotificationPayloadHandler';

interface LocalNotification {
  id: string;
  title: string;
  body: string;
  payload: NotificationPayload;
  priority: 'normal' | 'urgent' | 'birthday';
}

interface LocalNotificationContextType {
  showNotification: (notification: Omit<LocalNotification, 'id'>) => void;
}

const LocalNotificationContext = createContext<LocalNotificationContextType | undefined>(undefined);

export const LocalNotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { handleNotificationTap } = useNotificationNavigation();

  const showNotification = useCallback((notification: Omit<LocalNotification, 'id'>) => {
    island.show({
      id: Math.random().toString(36).substring(7),
      title: notification.title,
      body: notification.body,
      tone: notification.priority === 'urgent' ? 'alert' : 'info',
      onTap: () => handleNotificationTap(notification.payload),
      // An urgent one stays until it is opened or dismissed.
      duration: notification.priority === 'urgent' ? 0 : 5000,
    });
  }, [handleNotificationTap]);

  return (
    <LocalNotificationContext.Provider value={{ showNotification }}>
      {children}
    </LocalNotificationContext.Provider>
  );
};

export const useLocalNotifications = () => {
  const context = useContext(LocalNotificationContext);
  if (context === undefined) {
    throw new Error('useLocalNotifications must be used within a LocalNotificationProvider');
  }
  return context;
};
