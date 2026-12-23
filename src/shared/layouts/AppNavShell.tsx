import React from 'react';
import type { LucideProps } from 'lucide-react';
import { Outlet, NavLink, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useAuth, UserRole } from '../../core/auth/AuthContext';
import { useNotifications } from '../../features/notifications/providers/NotificationProvider';
import OfflineBanner from '../../core/connectivity/OfflineBanner';
import FFAvatar from '../components/FFAvatar';
import FFErrorBoundary from '../components/FFErrorBoundary';
import FFPullToRefresh from '../components/FFPullToRefresh';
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

  // The compact title appears when the large one has scrolled under the bar.
  const largeTitleRef = React.useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = React.useState(false);
  React.useEffect(() => {
    const update = () => setCollapsed(window.scrollY > (largeTitleRef.current?.offsetHeight ?? 48) - 12);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [pathname]);

  return (
    <PageHeaderContext.Provider value={headerHost}>
    <div className="flex min-h-dvh flex-col bg-canvas text-label [--app-header-height:3.25rem]">
      {/* Translucent bar. It shows the compact title once the large one below has scrolled away (UI standard v5 §2.8). */}
      {/* UX-12: the header clears the status bar / notch on every phone (safe-area inset). */}
      <header className={`ff-glass sticky top-0 z-50 flex min-h-[var(--app-header-height)] shrink-0 items-center justify-between gap-1 border-b px-2 sm:px-6 ${collapsed ? 'border-separator' : 'border-transparent'}`} style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <p aria-hidden="true" className={`min-w-0 flex-1 truncate pl-2 font-display text-[17px] font-semibold text-label transition-opacity duration-200 ${collapsed ? 'opacity-100' : 'opacity-0'}`}>
          {title}
        </p>

        {header?.rightAction ? <div className={headerActionSlotClass}>{header.rightAction}</div> : null}

        <div className="flex shrink-0 items-center sm:gap-3">
          {/* On Notifications itself the bell is redundant; dropping it gives the title room so "Notifications" no
              longer breaks its last letter onto a second line at font scale 1.3 (FF-161 retest). */}
          {pathname !== '/notifications' ? (
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="touch-target relative rounded-full p-2.5 text-tint-text transition-transform active:scale-95"
              title="Notifications"
              aria-label="Open notifications"
            >
              <Bell size={22} />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-alert px-1 text-xs font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            ) : null}

          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="touch-target rounded-full p-2.5 transition-transform active:scale-95"
            title="My Account"
            aria-label="Open profile"
          >
            {/* FF-173: initials of the signed-in user, never an empty circle. */}
            <FFAvatar name={user?.name} fallback={user?.role} size="sm" />
          </button>

          <div className="h-8 w-px bg-fill mx-1 hidden md:block" />

          <div className="hidden md:flex items-center gap-3 pl-2">
            <div className="text-right">
              <p className="max-w-48 truncate text-sm font-semibold leading-none text-label lg:max-w-64" title={user?.name}>{user?.name}</p>
              <p className="mt-1 text-xs text-label-2">Verified account</p>
            </div>
          </div>

          {/* Sign-out lives on the Profile screen (header profile icon), not as a red button on every page. */}
        </div>
      </header>

      <div className="flex flex-1">
        <nav aria-label="Main navigation" className="sticky top-[var(--app-header-height)] hidden h-[calc(100dvh-var(--app-header-height))] w-64 shrink-0 self-start overflow-y-auto border-r border-separator bg-surface p-3 md:block">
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
                    ? 'bg-tint text-white shadow-xl  translate-x-1'
                    : 'text-label-2 hover:bg-fill hover:text-label'}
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
          <FFPullToRefresh />
          {/* The only page padding (FF-126): screens add none, so cards sit 16 px from the edge on a phone. */}
          <div className="mx-auto w-full max-w-6xl px-4 pt-3 pb-4 sm:px-6 md:px-8">
            {title ? (
              <div ref={largeTitleRef} className="pb-3">
                {/* The date sits on its own line above the greeting (FF-176 D7). */}
                {isTabRoot ? <p className="font-body text-[13px] font-semibold text-label-2">{today}</p> : null}
                <h1 className="ff-large-title text-balance text-label">{title}</h1>
                {!isTabRoot && header?.subtitle ? <p className="font-body text-[15px] text-label-2">{header.subtitle}</p> : null}
              </div>
            ) : null}
            {/* One failing screen must not blank the whole app: the boundary resets on every route change. */}
            {/* A new screen slides in from the right; going back or changing tab fades. */}
            <div key={pathname} className={navigationType === 'PUSH' && !isTabRoot ? 'ff-screen-push' : 'ff-screen-fade'}>
              <FFErrorBoundary key={pathname}>
                <Outlet />
              </FFErrorBoundary>
            </div>
          </div>
        </main>
      </div>

      {/* Bottom Navigation (Mobile) — labels are MANDATORY per UIStandertds §2.8 */}
      <nav
        aria-label="Main navigation"
        className="ff-glass fixed bottom-0 left-0 right-0 z-50 flex items-stretch justify-around border-t border-separator md:hidden"
        style={{ height: 'var(--ff-bottom-nav-height)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {navItems.slice(0, 5).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path.split('/').length <= 2}
            className={({ isActive }) =>
              `flex min-w-[56px] flex-col items-center justify-center gap-1 px-2 py-2 transition-transform active:scale-95
               ${isActive || isMatched(item) ? 'text-tint-text' : 'text-label-2'}`
            }
            aria-label={item.label}
          >
            {React.cloneElement(item.icon as React.ReactElement<LucideProps>, { size: 24 })}
            {/* DSN-001: 13 px labels stay at or above 12 px at the phone's smallest font scale. */}
            <span className="font-body text-[13px] font-semibold leading-none">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
    </PageHeaderContext.Provider>
  );
};

export default AppNavShell;
