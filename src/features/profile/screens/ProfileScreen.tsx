import React from 'react';
import { KeyRound, LogOut, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { UserRole } from '../../../core/auth/UserRole';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFLinkList, { type FFLinkItem } from '../../../shared/components/FFLinkList';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFSegmented from '../../../shared/components/FFSegmented';
import { getAppearance, setAppearance, type Appearance } from '../../../core/theme/appearance';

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
  const [appearance, setAppearanceState] = React.useState<Appearance>(getAppearance);

  const chooseAppearance = (next: Appearance) => {
    setAppearance(next);
    setAppearanceState(next);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const shortcuts: FFLinkItem[] = [
    // One place per module (FF-176 N5): Settings only here, Notifications only through the bell. The SuperAdmin's
    // Settings is the Config tab, so no row for it.
    ...(user?.role === UserRole.SUPER_ADMIN
      ? []
      : [{ label: 'Settings', description: 'Notifications and your account settings', icon: <Settings />, onClick: () => navigate(settingsPathFor(user?.role)) }]),
    { label: 'Change PIN', description: 'The 6-digit PIN you sign in with (once in 24 hours)', icon: <KeyRound />, onClick: () => navigate('/profile/pin') },
  ];

  return (
    <div>
      <FFPageHeader title="Profile" />

      <main className="page-enter flex w-full flex-col gap-3">
        <FFCard className="p-4">
          <div className="flex items-center gap-3">
            <FFAvatar name={user?.name} fallback={user?.role} size="lg" />
            <div className="min-w-0 flex-1">
              <h1 className="break-words font-display text-lg font-bold leading-tight text-label">{user?.name || 'Family member'}</h1>
              {user?.phoneNumber ? <p className="font-body text-sm text-label-2">{user.phoneNumber}</p> : null}
              <FFBadge variant="accent" size="sm">{formatRole(user?.role)}</FFBadge>
            </div>
          </div>
        </FFCard>

        <FFLinkList items={shortcuts} />

        <FFCard className="space-y-2 p-3">
          <p className="font-body text-sm font-semibold text-label">Appearance</p>
          <FFSegmented
            label="Appearance"
            value={appearance}
            onChange={chooseAppearance}
            options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
          />
        </FFCard>

        <FFButton variant="outline" className="w-full" icon={<LogOut className="h-4 w-4" />} onClick={() => void handleLogout()}>
          Log out
        </FFButton>
      </main>
    </div>
  );
};

export default ProfileScreen;
