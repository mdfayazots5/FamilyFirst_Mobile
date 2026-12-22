import React from 'react';
import type { LucideProps } from 'lucide-react';
import { Outlet, NavLink, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useAuth, UserRole } from '../../core/auth/AuthContext';
import { useNotifications } from '../../features/notifications/providers/NotificationProvider';
import OfflineBanner from '../../core/connectivity/OfflineBanner';
import FFErrorBoundary from '../components/FFErrorBoundary';
import {
  Home,
  Users,
  Shield,
  Calendar,
  User,
  Star,
  Settings,
  LayoutDashboard,
  Coins,
  Trophy,
  BarChart2,
  FileText,
  Bell,
} from 'lucide-react';

const AppNavShell: React.FC = () => {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  // A new screen opens at the top. Without this, it opened at the previous screen's scroll offset
  // (fix verification 2026-12-22). Back/forward (POP) keeps the browser's own restoration.
  React.useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, navigationType]);


  // Define navigation items based on role
  const getNavItems = () => {
    switch (user?.role) {
      case UserRole.PARENT:
        return [
          { icon: <Home size={20} />, label: 'Home', path: '/parent' },
          { icon: <Users size={20} />, label: 'Family', path: '/parent/members' },
          { icon: <Star size={20} />, label: 'Feedback', path: '/parent/feedback' },
          { icon: <Calendar size={20} />, label: 'Calendar', path: '/calendar' },
          { icon: <FileText size={20} />, label: 'Reports', path: '/reports' },
        ];
      case UserRole.TEACHER:
        return [
          { icon: <Home size={20} />, label: 'Home', path: '/teacher' },
          { icon: <Star size={20} />, label: 'Feedback', path: '/teacher/feedback/new' },
          { icon: <Calendar size={20} />, label: 'History', path: '/teacher/feedback/history' },
        ];
      case UserRole.CHILD:
        return [
          { icon: <Home size={20} />, label: 'My Day', path: '/child' },
          { icon: <Coins size={20} />, label: 'Rewards', path: '/child/coins' },
          { icon: <Trophy size={20} />, label: 'Scores', path: '/child/scores' },
          { icon: <Users size={20} />, label: 'Family', path: '/child/family' },
        ];
      case UserRole.ELDER:
        return [
          { icon: <Home size={20} />, label: 'Home', path: '/elder' },
          { icon: <Calendar size={20} />, label: 'Calendar', path: '/calendar' },
          { icon: <Settings size={20} />, label: 'Settings', path: '/elder/settings' },
        ];
      case UserRole.SUPER_ADMIN:
        return [
          { icon: <LayoutDashboard size={22} />, label: 'Dashboard', path: '/admin' },
          { icon: <Users size={22} />, label: 'Families', path: '/admin/families' },
          { icon: <BarChart2 size={22} />, label: 'Analytics', path: '/admin/analytics' },
          { icon: <Settings size={22} />, label: 'Config', path: '/admin/config' },
        ];
      case UserRole.FAMILY_ADMIN:
        return [
          { icon: <Shield size={20} />, label: 'Admin', path: '/parent/admin' },
          { icon: <Users size={20} />, label: 'Family', path: '/parent/members' },
          { icon: <Home size={20} />, label: 'Parent Home', path: '/parent' },
        ];
      default:
        return [{ icon: <Home size={20} />, label: 'Home', path: '/' }];
    }
  };

  const navItems = getNavItems();

  return (
    <div className="flex min-h-dvh flex-col bg-bg-cream text-primary [--app-header-height:4rem]">
      {/* Top Header */}
      <header className="sticky top-0 z-50 flex h-[var(--app-header-height)] shrink-0 items-center justify-between gap-1 border-b border-black/[0.06] bg-white px-2.5 sm:px-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex min-h-12 min-w-0 items-center gap-2 rounded-ff-sm text-left transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:gap-2.5"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-accent shadow-sm transition-transform duration-300 sm:size-10">
            <Home size={22} fill="currentColor" />
          </div>
          <div className="flex min-w-0 flex-col leading-none">
            <span className="truncate font-display text-base font-bold tracking-tight text-primary sm:text-xl">
              FamilyFirst
            </span>
            <span className="text-[9px] font-bold tracking-wider text-accent uppercase mt-0.5">FAMILY CARE</span>
          </div>
        </button>
        
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className="touch-target relative rounded-ff-sm p-2.5 text-slate-600 transition-all hover:bg-gray-50 hover:text-primary"
            title="Notifications"
            aria-label="Open notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute right-2 top-2 flex min-h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-accent px-1 text-[8px] font-black text-primary shadow-sm">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="touch-target rounded-ff-sm p-2.5 text-slate-600 transition-all hover:bg-gray-50 hover:text-primary"
            title="My Account"
            aria-label="Open profile"
          >
            <User size={20} />
          </button>

          <div className="h-8 w-px bg-black/[0.05] mx-1 hidden md:block" />

          <div className="hidden md:flex items-center gap-3 pl-2">
            <div className="text-right">
              <p className="max-w-48 truncate text-sm font-black leading-none text-primary lg:max-w-64" title={user?.name}>{user?.name}</p>
              <p className="text-[9px] text-accent font-black tracking-[0.1em] uppercase mt-1">Verified Account</p>
            </div>
          </div>

          {/* Sign-out lives on the Profile screen (header profile icon), not as a red button on every page. */}
        </div>
      </header>

      <div className="flex flex-1">
        <nav aria-label="Main navigation" className="sticky top-[var(--app-header-height)] hidden h-[calc(100dvh-var(--app-header-height))] w-64 shrink-0 self-start overflow-y-auto border-r border-black/[0.03] bg-white p-5 md:block">
          <div className="space-y-1.5">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path.split('/').length <= 2}
                className={({ isActive }) => `
                  flex min-h-12 items-center gap-3.5 rounded-ff-sm px-4 py-3.5 transition-all duration-300
                  ${isActive
                    ? 'bg-primary text-white shadow-xl shadow-primary/15 translate-x-1'
                    : 'text-slate-600 hover:bg-gray-50 hover:text-primary'}
                `}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="font-bold text-sm">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        <main className="min-w-0 flex-1 pb-28 md:pb-0">
          <OfflineBanner />
          <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 md:px-8">
            {/* One failing screen must not blank the whole app: the boundary resets on every route change. */}
            <FFErrorBoundary key={pathname}>
              <Outlet />
            </FFErrorBoundary>
          </div>
        </main>
      </div>

      {/* Bottom Navigation (Mobile) — labels are MANDATORY per UIStandertds §2.8 */}
      <nav
        aria-label="Main navigation"
        className="fixed bottom-0 left-0 right-0 z-50 flex items-stretch justify-around bg-primary md:hidden border-t border-white/10"
        style={{ height: 'var(--ff-bottom-nav-height)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {navItems.slice(0, 5).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path.split('/').length <= 2}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 min-w-[56px] px-2 py-2 transition-colors duration-150
               ${isActive ? 'text-accent' : 'text-white/80'}`
            }
            aria-label={item.label}
          >
            {({ isActive }) => (
              <>
                {/* Active indicator bar */}
                <div className={`h-0.5 w-6 rounded-full mb-0.5 transition-colors ${isActive ? 'bg-accent' : 'bg-transparent'}`} />
                {React.cloneElement(item.icon as React.ReactElement<LucideProps>, { size: 22 })}
                {/* DSN-001: 14 px labels so they stay at or above 12 px at the phone's 0.9 font scale (text-xs measured
                    10.8 px in the retest); inactive white/80 on navy meets 4.5:1. */}
                <span className="font-body font-semibold text-sm leading-none mt-1">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};

export default AppNavShell;
