import React from 'react';
import { Bell, KeyRound, LogOut, Settings, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { UserRole } from '../../../core/auth/UserRole';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFLinkList, { type FFLinkItem } from '../../../shared/components/FFLinkList';
import FFPageHeader from '../../../shared/components/FFPageHeader';

const formatRole = (role?: UserRole) => {
  if (!role) return 'Family member';
  return role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase());
};

const settingsPathFor = (role?: UserRole): string => {
  switch (role) {
    case UserRole.SUPER_ADMIN: return '/admin/config';
    case UserRole.CHILD: return '/child/settings';
    case UserRole.PARENT:
    case UserRole.FAMILY_ADMIN: return '/parent/settings';
    case UserRole.TEACHER: return '/teacher/settings';
    case UserRole.ELDER: return '/elder/settings';
    default: return '/notifications/preferences';
  }
};

/**
 * The one profile screen for every role (FF-173): who you are, a short list of shortcuts, and Log out. No account
 * boxes ("Signed in as", "Family access"), no second profile per role, and Log out signs out with one tap.
 */
const ProfileScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isParentSide = user?.role === UserRole.PARENT || user?.role === UserRole.FAMILY_ADMIN;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const shortcuts: FFLinkItem[] = [
    ...(isParentSide
      ? [{ label: 'Teacher feedback', description: 'Messages and summaries from teachers', icon: <Star />, onClick: () => navigate('/parent/feedback') }]
      : []),
    { label: 'Settings', description: user?.role === UserRole.SUPER_ADMIN ? 'Platform configuration and feature flags' : 'Your account settings', icon: <Settings />, onClick: () => navigate(settingsPathFor(user?.role)) },
    { label: 'Notifications', description: 'Alerts, quiet hours and digest timing', icon: <Bell />, onClick: () => navigate('/notifications/preferences') },
    { label: 'Change PIN', description: 'The 6-digit PIN you sign in with (once in 24 hours)', icon: <KeyRound />, onClick: () => navigate('/profile/pin') },
  ];

  return (
    <div>
      <FFPageHeader title="Profile" />

      <main className="page-enter flex w-full flex-col gap-3">
        <FFCard variant="primary" className="p-4">
          <div className="flex items-center gap-3">
            <FFAvatar name={user?.name} fallback={user?.role} size="lg" />
            <div className="min-w-0 flex-1">
              <h1 className="break-words font-display text-lg font-bold leading-tight text-white">{user?.name || 'Family member'}</h1>
              <FFBadge variant="accent" size="sm">{formatRole(user?.role)}</FFBadge>
            </div>
          </div>
        </FFCard>

        <FFLinkList items={shortcuts} />

        <FFButton variant="outline" className="w-full" icon={<LogOut className="h-4 w-4" />} onClick={() => void handleLogout()}>
          Log out
        </FFButton>
      </main>
    </div>
  );
};

export default ProfileScreen;
