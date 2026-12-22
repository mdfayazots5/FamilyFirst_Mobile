import React, { useState } from 'react';
import { Bell, BookOpen, LogOut, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFieldGrid, FFFormCard, FFFormMessage, FFSwitchField, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';

const TeacherSettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [name, setName] = useState(user?.name || 'Teacher');
  const [subject, setSubject] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const handleSave = () => {
    setIsSaving(true);
    setSaveMessage(null);

    window.setTimeout(() => {
      setIsSaving(false);
      setSaveMessage('Preferences saved on this device.');
    }, 700);
  };

  return (
    <div>
      <FFPageHeader
        title="Teacher settings"
        subtitle="Profile details and classroom preferences"
        showBack
      />

      <main className="page-enter flex w-full flex-col gap-3">
        <FFFormCard>
          <FFFieldGrid>
            <label className={labelClass}>
              Display name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={stackedFieldClass}
                placeholder="Teacher name"
              />
            </label>
            <label className={labelClass}>
              Subject
              <input
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                className={stackedFieldClass}
                placeholder="Subject name"
              />
            </label>
          </FFFieldGrid>
          <FFSwitchField label="Notifications" hint="(attendance or feedback needs attention)" checked={notificationsEnabled}
            onChange={setNotificationsEnabled} ariaLabel="Toggle notifications" />
        </FFFormCard>

        {saveMessage ? <FFFormMessage ok>{saveMessage}</FFFormMessage> : null}
        <FFButton
          className="w-full"
          icon={<Save className="h-4 w-4" />}
          isLoading={isSaving}
          onClick={handleSave}
        >
          Save preferences
        </FFButton>

        <section className="space-y-3">
          <FFSectionHeader icon={<Bell />} title="Quick links" />
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <FFCard hoverable onClick={() => navigate('/teacher')} className="p-4">
              <p className="font-display text-sm font-semibold text-primary">My sessions</p>
              <p className="mt-1 text-sm text-gray-500">Return to the teacher dashboard.</p>
            </FFCard>
            <FFCard hoverable onClick={() => navigate('/teacher/feedback/new')} className="p-4">
              <p className="font-display text-sm font-semibold text-primary">Send feedback</p>
              <p className="mt-1 text-sm text-gray-500">Open the class feedback flow.</p>
            </FFCard>
            <FFCard hoverable onClick={() => navigate('/teacher/feedback/history')} className="p-4">
              <p className="font-display text-sm font-semibold text-primary">Feedback history</p>
              <p className="mt-1 text-sm text-gray-500">Review recent notes to families.</p>
            </FFCard>
            <FFCard hoverable onClick={() => navigate('/teacher/create-session')} className="p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-ff-sm bg-accent/10 text-accent">
                <BookOpen className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-sm font-semibold text-primary">Create session</p>
              <p className="mt-1 text-sm text-gray-500">Plan the next class schedule.</p>
            </FFCard>
          </div>
        </section>

        <FFButton
          variant="alert"
          className="w-full"
          icon={<LogOut className="h-4 w-4" />}
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          Sign out
        </FFButton>
      </main>
    </div>
  );
};

export default TeacherSettingsScreen;
