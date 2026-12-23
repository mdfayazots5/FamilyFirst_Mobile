import React from 'react';
import type { LucideProps } from 'lucide-react';
import { Outlet, NavLink, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useAuth, UserRole } from '../../core/auth/AuthContext';
import { useNotifications } from '../../features/notifications/providers/NotificationProvider';
import OfflineBanner from '../../core/connectivity/OfflineBanner';
import FFAvatar from '../components/FFAvatar';
import FFErrorBoundary from '../components/FFErrorBoundary';
import { headerActionSlotClass } from '../components/FFPageHeader';
import { PageHeaderContext, usePageHeaderHost } from './PageHeaderContext';
import { APP_LOCALE } from '../../core/utils/format';
import {
  Home,
  Users,
  Shield,
  Calendar,
  Gift,
  Star,
  Settings,
  LayoutDashboard,
  Coins,
  Trophy,
  BarChart2,
  FileText,
  Bell,
} from 'lucide-react';

interface NavItem {
  icon: React.ReactElement;
  label: string;
  path: string;
  /** Extra paths that also light this tab. */
  match?: string[];
}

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
  // FF-173: Reward shop, Family goals and Coin ledger are three sections of one Rewards tab.
  const rewardsTab: NavItem = {
    icon: <Gift size={20} />,
    label: 'Rewards',
    path: '/parent/rewards',
    match: ['/parent/goals', '/parent/ledger'],
  };

  const getNavItems = (): NavItem[] => {
    switch (user?.role) {
      case UserRole.PARENT:
        return [
          { icon: <Home size={20} />, label: 'Home', path: '/parent' },
          { icon: <Users size={20} />, label: 'Family', path: '/parent/members' },
          rewardsTab,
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
          { icon: <Home size={20} />, label: 'Home', path: '/parent' },
          { icon: <Users size={20} />, label: 'Family', path: '/parent/members' },
          rewardsTab,
          { icon: <Shield size={20} />, label: 'Admin', path: '/parent/admin' },
        ];
      default:
        return [{ icon: <Home size={20} />, label: 'Home', path: '/' }];
    }
  };

  const navItems = getNavItems();
  // An item is also active on its extra paths and below them (the Rewards tab covers goals and the coin ledger).
  const isMatched = (item: NavItem) =>
    (item.match ?? []).some((extra) => pathname === extra || pathname.startsWith(`${extra}/`));
  const { header, value: headerHost } = usePageHeaderHost();

  // Founder decisions 2026-12-22 (MOBILE_ISSUE_CATALOG UX-05, UX-06):
  // - no back arrow on any screen: Android back works everywhere and forms keep Cancel;
  // - a bottom-nav screen does not repeat its tab name (the bottom bar already shows it): the header greets the
  //   user with the date instead, and the screens no longer draw their own greeting row.
  const activeTab = navItems.find((item) => item.path === pathname || item.match?.includes(pathname));
  const isTabRoot = Boolean(activeTab) || pathname === '/';
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const salutation = user?.role === UserRole.ELDER ? 'Namaste' : 'Hi';
  const today = new Date().toLocaleDateString(APP_LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
  const title = isTabRoot ? (firstName ? `${salutation} ${firstName}` : salutation) : header?.title ?? '';
  const homePath = navItems[0]?.path ?? '/';

  return (
    <PageHeaderContext.Provider value={headerHost}>
    <div className="flex min-h-dvh flex-col bg-bg-cream text-primary [--app-header-height:3.5rem]">
      {/* Top Header */}
      {/* UX-12: the header clears the status bar / notch on every phone (safe-area inset). */}
      <header className="sticky top-0 z-50 flex min-h-[var(--app-header-height)] shrink-0 items-center justify-between gap-1 border-b border-black/[0.06] bg-white px-1.5 py-1 sm:px-6" style={{ paddingTop: 'max(0.25rem, env(safe-area-inset-top, 0px))' }}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {/* 48 px target (DSN-011 / UX-18). Goes to the role's home screen. */}
          <button
            type="button"
            onClick={() => navigate(homePath)}
            aria-label="FamilyFirst home"
            className="flex size-12 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-accent">
              <Home size={20} fill="currentColor" />
            </span>
          </button>
          <div className="min-w-0 flex-1 leading-tight">
            {/* A long title wraps to two balanced lines, never a single letter on line two (UX-07). */}
            <h1 className="line-clamp-2 break-words text-balance font-display text-lg font-bold leading-tight text-primary">
              {title}
            </h1>
            {/* The date sits on its own line: beside the title it wrapped and left a stray "·" (FF-176 D7). */}
            {isTabRoot ? <p className="font-body text-xs font-semibold text-slate-600">{today}</p> : null}
            {/* Subtitles only from tablet width: on a phone they were cut with "…" beside the actions (UX-07). */}
            {!isTabRoot && header?.subtitle ? <p className="hidden truncate font-body text-xs text-slate-600 sm:block">{header.subtitle}</p> : null}
          </div>
        </div>

        {header?.rightAction ? <div className={headerActionSlotClass}>{header.rightAction}</div> : null}

        <div className="flex shrink-0 items-center sm:gap-3">
          {/* On Notifications itself the bell is redundant; dropping it gives the title room so "Notifications" no
              longer breaks its last letter onto a second line at font scale 1.3 (FF-161 retest). */}
          {pathname !== '/notifications' ? (
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="touch-target relative rounded-ff-sm p-2.5 text-slate-600 transition-all hover:bg-gray-50 hover:text-primary"
              title="Notifications"
              aria-label="Open notifications"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 flex min-h-4 min-w-4 items-center justify-center rounded-full border-2 border-white bg-accent px-1 text-xs font-black text-primary shadow-sm">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            ) : null}

          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="touch-target rounded-ff-sm p-2.5 text-slate-600 transition-all hover:bg-gray-50 hover:text-primary"
            title="My Account"
            aria-label="Open profile"
          >
            {/* FF-173: initials of the signed-in user, never an empty circle. */}
            <FFAvatar name={user?.name} fallback={user?.role} size="sm" />
          </button>

          <div className="h-8 w-px bg-black/[0.05] mx-1 hidden md:block" />

          <div className="hidden md:flex items-center gap-3 pl-2">
            <div className="text-right">
              <p className="max-w-48 truncate text-sm font-black leading-none text-primary lg:max-w-64" title={user?.name}>{user?.name}</p>
              <p className="text-xs text-accent font-black tracking-[0.1em] uppercase mt-1">Verified Account</p>
            </div>
          </div>

          {/* Sign-out lives on the Profile screen (header profile icon), not as a red button on every page. */}
        </div>
      </header>

      <div className="flex flex-1">
        <nav aria-label="Main navigation" className="sticky top-[var(--app-header-height)] hidden h-[calc(100dvh-var(--app-header-height))] w-64 shrink-0 self-start overflow-y-auto border-r border-black/[0.03] bg-white p-4 md:block">
          <div className="space-y-1.5">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path.split('/').length <= 2}
                className={({ isActive: routeActive }) => {
                  const isActive = routeActive || isMatched(item);
                  return `
                  flex min-h-12 items-center gap-3.5 rounded-ff-sm px-4 py-3.5 transition-all duration-300
                  ${isActive
                    ? 'bg-primary text-white shadow-xl shadow-primary/15 translate-x-1'
                    : 'text-slate-600 hover:bg-gray-50 hover:text-primary'}
                `;
                }}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="font-bold text-sm">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        <main className="ff-shell-main min-w-0 flex-1 md:pb-0">
          <OfflineBanner />
          {/* The only page padding (FF-126): screens add none, so cards sit 16 px from the edge on a phone. */}
          <div className="mx-auto w-full max-w-6xl px-4 pt-3 pb-4 sm:px-6 md:px-8">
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
               ${isActive || isMatched(item) ? 'text-accent' : 'text-white/80'}`
            }
            aria-label={item.label}
          >
            {({ isActive: routeActive }) => {
              const isActive = routeActive || isMatched(item);
              return (
              <>
                {/* Active indicator bar */}
                <div className={`h-0.5 w-6 rounded-full mb-0.5 transition-colors ${isActive ? 'bg-accent' : 'bg-transparent'}`} />
                {React.cloneElement(item.icon as React.ReactElement<LucideProps>, { size: 22 })}
                {/* DSN-001: 14 px labels so they stay at or above 12 px at the phone's 0.9 font scale (text-xs measured
                    10.8 px in the retest); inactive white/80 on navy meets 4.5:1. */}
                <span className="font-body font-semibold text-sm leading-none mt-1">{item.label}</span>
              </>
              );
            }}
          </NavLink>
        ))}
      </nav>
    </div>
    </PageHeaderContext.Provider>
  );
};

export default AppNavShell;
