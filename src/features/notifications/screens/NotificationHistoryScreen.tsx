import React, { useEffect, useMemo, useReducer, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { useDeepLinkHandler } from '../../../core/router/DeepLinkHandler';
import {
  AppNotification,
  NotificationRepository,
  NotificationTypeOption,
} from '../repositories/NotificationRepository';
import FFSwipeRow from '../../../shared/components/FFSwipeRow';
import { useRefreshRequest } from '../../../core/utils/refreshBus';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFCardSkeleton } from '../../../shared/components/FFShimmer';
import { APP_LOCALE } from '../../../core/utils/format';

type HistoryState =
  | {
      status: 'loading';
      notifications: AppNotification[];
      typeOptions: NotificationTypeOption[];
      error: null;
    }
  | {
      status: 'ready';
      notifications: AppNotification[];
      typeOptions: NotificationTypeOption[];
      error: null;
    }
  | {
      status: 'error';
      notifications: AppNotification[];
      typeOptions: NotificationTypeOption[];
      error: string;
    };

type HistoryAction =
  | { type: 'LOAD_START' }
  | {
      type: 'LOAD_SUCCESS';
      payload: { notifications: AppNotification[]; typeOptions: NotificationTypeOption[] };
    }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'MARK_READ'; notificationId: string }
  | { type: 'MARK_ALL_READ' };

const historyReducer = (state: HistoryState, action: HistoryAction): HistoryState => {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, status: 'loading', error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', ...action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', notifications: state.notifications, typeOptions: state.typeOptions, error: action.error };
    case 'MARK_READ':
      return {
        ...state,
        notifications: state.notifications.map((notification) =>
          notification.id === action.notificationId ? { ...notification, isRead: true } : notification,
        ),
      };
    case 'MARK_ALL_READ':
      return {
        ...state,
        notifications: state.notifications.map((notification) => ({ ...notification, isRead: true })),
      };
    default:
      return state;
  }
};

const formatTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const now = new Date();
  const differenceInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
  if (differenceInHours < 1) {
    return 'Just now';
  }

  if (differenceInHours < 24) {
    return `${differenceInHours}h ago`;
  }

  return date.toLocaleDateString(APP_LOCALE, { month: 'short', day: 'numeric' });
};

const formatTypeLabel = (value: string) => value.replace(/([A-Z])/g, ' $1').trim();

/** "Today", "Yesterday" or "Earlier" (FF-176 F11). */
const groupByDay = (items: AppNotification[]) => {
  const dayKey = (value: string) => new Date(value).toDateString();
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const labelOf = (value: string) => {
    const key = dayKey(value);
    return key === today.toDateString() ? 'Today' : key === yesterday.toDateString() ? 'Yesterday' : 'Earlier';
  };
  const order = ['Today', 'Yesterday', 'Earlier'];
  return order
    .map((label) => ({ label, items: items.filter((item) => labelOf(item.createdAt) === label) }))
    .filter((group) => group.items.length > 0);
};

const NotificationHistoryScreen: React.FC = () => {
  const { user } = useAuth();
  const { handleDeepLink } = useDeepLinkHandler();
  const [state, dispatch] = useReducer(historyReducer, {
    status: 'loading',
    notifications: [],
    typeOptions: [],
    error: null,
  });
  const [reloadToken, reload] = useReducer((value: number) => value + 1, 0);
  useRefreshRequest(reload);
  const [readFilter, setReadFilter] = useState<'All' | 'Unread'>('All');
  const [typeFilter, setTypeFilter] = useState('All');

  useEffect(() => {
    const loadHistory = async () => {
      if (!user?.id) {
        dispatch({
          type: 'LOAD_ERROR',
          error: 'Notification history will appear once your account is available.',
        });
        return;
      }

      dispatch({ type: 'LOAD_START' });

      try {
        const [notifications, typeOptions] = await Promise.all([
          NotificationRepository.getNotifications(user.id),
          NotificationRepository.getNotificationTypes(),
        ]);

        dispatch({ type: 'LOAD_SUCCESS', payload: { notifications, typeOptions } });
      } catch {
        dispatch({
          type: 'LOAD_ERROR',
          error: 'Notification history could not be loaded right now. Please try again.',
        });
      }
    };

    void loadHistory();
  }, [reloadToken, user?.id]);

  const unreadCount = useMemo(
    () => state.notifications.filter((notification) => !notification.isRead).length,
    [state.notifications],
  );

  const typeFilters = useMemo(
    () => [
      { id: 'All', label: 'All' },
      ...state.typeOptions.map((option) => ({
        id: option.code === 'Calendar' || option.code === 'WeeklyDigest' ? 'System' : option.code,
        label: option.label,
      })),
    ].filter((option, index, items) => items.findIndex((item) => item.id === option.id) === index),
    [state.typeOptions],
  );

  const filteredNotifications = useMemo(
    () =>
      state.notifications.filter((notification) => {
        const matchesReadFilter = readFilter === 'All' || !notification.isRead;
        const matchesTypeFilter = typeFilter === 'All' || notification.type === typeFilter;
        return matchesReadFilter && matchesTypeFilter;
      }),
    [readFilter, state.notifications, typeFilter],
  );

  const handleNotificationClick = async (notification: AppNotification) => {
    if (!user?.id) {
      return;
    }

    dispatch({ type: 'MARK_READ', notificationId: notification.id });

    try {
      if (!notification.isRead) {
        await NotificationRepository.markAsRead(user.id, notification.id);
      }
    } catch {
      // Keep optimistic UI; next refresh will reconcile server state.
    }

    // Server-supplied path: only same-app absolute paths are followed (no //host, no backslashes).
    handleDeepLink(notification.deepLinkPath);
  };

  const handleMarkRead = async (notification: AppNotification) => {
    if (!user?.id) return;
    dispatch({ type: 'MARK_READ', notificationId: notification.id });
    try {
      await NotificationRepository.markAsRead(user.id, notification.id);
    } catch {
      reload(); // show what the server really has
    }
  };

  const handleMarkAllRead = async () => {
    if (!user?.id || unreadCount === 0) {
      return;
    }

    dispatch({ type: 'MARK_ALL_READ' });

    try {
      await NotificationRepository.markAllAsRead(user.id);
    } catch {
      // Keep optimistic UI; next refresh will reconcile server state.
    }
  };

  return (
    <div>
      <FFPageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`}
        showBack
      />

      <main className="page-enter flex w-full flex-col gap-3">
        {/* FF-126: filters and "Mark all read" in one compact row (was a large navy card). */}
        <div className="flex items-center gap-2">
          <div className="grid flex-1 grid-cols-2 gap-1 rounded-ff bg-surface p-1 shadow-card" role="group" aria-label="Show">
            {(['All', 'Unread'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={readFilter === option}
                onClick={() => setReadFilter(option)}
                className={`min-h-11 rounded-ff-sm font-body text-sm font-semibold transition-colors ${readFilter === option ? 'bg-tint text-white' : 'text-label-2 hover:bg-tint-text/5'}`}
              >
                {option}
              </button>
            ))}
          </div>
          <FFButton
            type="button"
            variant="ghost"
            size="sm"
            icon={<CheckCheck className="h-4 w-4" />}
            onClick={() => void handleMarkAllRead()}
            disabled={unreadCount === 0}
          >
            Mark all read
          </FFButton>
        </div>

        {state.status === 'loading' && state.notifications.length === 0 ? (
          <div className="space-y-3">
            <FFCardSkeleton />
            <FFCardSkeleton />
            <FFCardSkeleton />
          </div>
        ) : null}

        {state.status === 'error' && state.notifications.length === 0 ? (
          <FFErrorState message={state.error} onRetry={() => reload()} />
        ) : null}

        {state.notifications.length > 0 ? (
          <>
            {/* One scrollable row; each chip keeps its own width (FF-176 B6: they used to squeeze and clip). */}
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Notification type">
              {typeFilters.map((typeOption) => (
                <FFButton
                  key={typeOption.id}
                  type="button"
                  variant={typeFilter === typeOption.id ? 'primary' : 'outline'}
                  size="sm"
                  className="shrink-0 whitespace-nowrap"
                  onClick={() => setTypeFilter(typeOption.id)}
                >
                  {typeOption.label}
                </FFButton>
              ))}
            </div>

            {filteredNotifications.length === 0 ? (
              <FFEmptyState
                title="No matching notifications"
                message="Try a different filter to see more updates."
                actionLabel="Clear filters"
                onAction={() => {
                  setReadFilter('All');
                  setTypeFilter('All');
                }}
                icon={<Bell className="h-8 w-8" />}
              />
            ) : (
              <div className="space-y-3">
                {groupByDay(filteredNotifications).map(({ label, items }) => (
                  <section key={label} className="space-y-1">
                    <p className="px-1 font-body text-xs font-semibold text-label-2">{label}</p>
                    <FFCard className="divide-y divide-separator">
                      {items.map((notification) => (
                        <FFSwipeRow
                          key={notification.id}
                          actionLabel="Mark read"
                          icon={<CheckCheck className="h-5 w-5" />}
                          disabled={notification.isRead}
                          onAction={() => void handleMarkRead(notification)}
                        >
                        <button
                          type="button"
                          onClick={() => void handleNotificationClick(notification)}
                          className={`flex w-full flex-col gap-0.5 px-3 py-2.5 text-left ${notification.isRead ? '' : 'bg-tint-text/5'}`}
                        >
                          <span className="flex items-start justify-between gap-2">
                            <span className="break-words font-display text-sm font-semibold text-label">{notification.title}</span>
                            {!notification.isRead ? <span className="mt-1 size-2 shrink-0 rounded-full bg-tint-text" aria-label="Unread" /> : null}
                          </span>
                          <span className="break-words font-body text-xs text-label-2">{notification.body}</span>
                          <span className="font-body text-xs text-label-2">{formatTypeLabel(notification.type)} · {formatTime(notification.createdAt)}</span>
                        </button>
                        </FFSwipeRow>
                      ))}
                    </FFCard>
                  </section>
                ))}
              </div>
            )}
          </>
        ) : null}

        {state.status === 'ready' && state.notifications.length === 0 ? (
          <FFEmptyState
            title="No notifications yet"
            message="Recent alerts, reminders, and family updates will appear here."
            icon={<Bell className="h-8 w-8" />}
          />
        ) : null}
      </main>
    </div>
  );
};

export default NotificationHistoryScreen;
