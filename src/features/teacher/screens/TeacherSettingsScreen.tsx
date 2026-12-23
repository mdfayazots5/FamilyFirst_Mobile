import React from 'react';
import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import FFLinkList from '../../../shared/components/FFLinkList';
import FFPageHeader from '../../../shared/components/FFPageHeader';

/**
 * Teacher settings (FF-176). It used to hold a "Save preferences" button that only waited 0.7 s and saved nothing, a
 * Notifications switch that was never sent anywhere, three shortcuts that repeat the bottom tabs, and a second Log
 * out. Now it holds what is real: the notification preferences. Log out is in Profile; sessions and feedback are tabs.
 */
const TeacherSettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div>
      <FFPageHeader title="Teacher settings" showBack />
      <main className="flex w-full flex-col gap-3">
        <FFLinkList items={[
          { label: 'Notifications', description: 'Alerts, quiet hours and digest timing', icon: <Bell />, onClick: () => navigate('/notifications/preferences') },
        ]} />
      </main>
    </div>
  );
};

export default TeacherSettingsScreen;
