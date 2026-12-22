import React from 'react';
import { Bell, LogOut, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import FFButton from '../../../shared/components/FFButton';
import FFLinkList, { type FFLinkItem } from '../../../shared/components/FFLinkList';
import FFPageHeader from '../../../shared/components/FFPageHeader';

/** Parent settings (FF-173): a short list of links and Log out (one tap). */
const ParentSettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const items: FFLinkItem[] = [
    ...(user?.role === UserRole.FAMILY_ADMIN
      ? [{ label: 'Role and permissions', description: 'Who can manage children, approvals and family settings', icon: <ShieldCheck />, onClick: () => navigate('/parent/admin') }]
      : []),
    { label: 'Notifications', description: 'How updates, teacher messages and reminders reach you', icon: <Bell />, onClick: () => navigate('/notifications/preferences') },
  ];

  return (
    <div>
      <FFPageHeader title="Parent settings" subtitle="Household controls and preferences" />
      <main className="flex w-full flex-col gap-3">
        <FFLinkList items={items} />
        <FFButton variant="outline" className="w-full" icon={<LogOut size={18} />} onClick={() => void handleLogout()}>
          Log out
        </FFButton>
      </main>
    </div>
  );
};

export default ParentSettingsScreen;
