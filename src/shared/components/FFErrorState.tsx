import React from 'react';
import { motion } from 'motion/react';
import { AlertCircle, Clock3, Home, Lock, RefreshCw, SearchX, WifiOff } from 'lucide-react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import FFButton from './FFButton';
import type { ApiErrorKind } from '../../core/network/apiError';

/**
 * Error state for a screen or section. The type decides whether Retry is offered (audit FF-102, MOB-004/007):
 * access and absence are not fixed by retrying, so `forbidden`, `not_found` and `unavailable` show a way home instead.
 * Accepts every ApiErrorKind, so screens can pass `type={resource.errorKind}` straight from useApiResource.
 */
export type FFErrorStateType = ApiErrorKind | 'unavailable';

interface FFErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  type?: FFErrorStateType | null;
  /** Also offer "Back to home" next to Retry (used by FFErrorBoundary). */
  showHome?: boolean;
}

interface Look {
  icon: React.ReactNode;
  tile: string;
  title: string;
  message: string;
  retry: boolean;
}

const looks: Record<FFErrorStateType, Look> = {
  forbidden: {
    icon: <Lock size={36} />,
    tile: 'bg-tint-text/5 text-label',
    title: 'Not available for your role',
    message: 'You do not have access to this. Ask your family admin if you need it.',
    retry: false,
  },
  not_found: {
    icon: <SearchX size={36} />,
    tile: 'bg-tint-text/5 text-label',
    title: 'Nothing here',
    message: 'We could not find this. It may have been removed.',
    retry: false,
  },
  unavailable: {
    icon: <Clock3 size={36} />,
    tile: 'bg-tint-text/10 text-tint-text',
    title: 'Coming soon',
    message: 'This part of FamilyFirst is not ready yet.',
    retry: false,
  },
  offline: {
    icon: <WifiOff size={36} />,
    tile: 'bg-tint-text/10 text-tint-text',
    title: 'You are offline',
    message: 'Check your connection and try again to see the latest updates.',
    retry: true,
  },
  validation: {
    icon: <AlertCircle size={36} />,
    tile: 'bg-alert/5 text-alert-text',
    title: 'Something went wrong',
    message: 'Some details were not accepted. Please try again.',
    retry: true,
  },
  server: {
    icon: <AlertCircle size={36} />,
    tile: 'bg-alert/5 text-alert-text',
    title: 'Something went wrong',
    message: 'Our server had a problem. Please try again in a moment.',
    retry: true,
  },
  generic: {
    icon: <AlertCircle size={36} />,
    tile: 'bg-alert/5 text-alert-text',
    title: 'Something went wrong',
    message: 'We could not load this right now. Please try again.',
    retry: true,
  },
};

const HomeAction: React.FC = () => {
  const navigate = useNavigate();
  return (
    <FFButton variant="outline" icon={<Home size={18} />} className="px-6" onClick={() => navigate('/')}>
      Back to home
    </FFButton>
  );
};

const FFErrorState: React.FC<FFErrorStateProps> = ({ title, message, onRetry, type, showHome = false }) => {
  const inRouter = useInRouterContext();
  const deviceOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const kind: FFErrorStateType = deviceOffline ? 'offline' : type ?? 'generic';
  const look = looks[kind];
  // An explicit title/message from the screen wins, except when the device is offline (the cause is known).
  const shownTitle = deviceOffline ? look.title : title ?? look.title;
  const shownMessage = deviceOffline ? look.message : message ?? look.message;
  const showRetry = look.retry && Boolean(onRetry);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      role={look.retry ? 'alert' : 'status'}
      className="flex flex-col items-center justify-center gap-3 px-4 py-8 text-center"
    >
      <div className={`flex h-14 w-14 items-center justify-center rounded-ff [&_svg]:h-6 [&_svg]:w-6 ${look.tile}`}>{look.icon}</div>

      <div className="max-w-sm space-y-1">
        <h3 className="font-display text-lg font-bold text-label">{shownTitle}</h3>
        <p className="font-body text-sm leading-relaxed text-label-2">{shownMessage}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
      {showRetry && (
        <FFButton variant={kind === 'offline' ? 'accent' : 'primary'} icon={<RefreshCw size={18} />} className="px-6" onClick={onRetry}>
          Try again
        </FFButton>
      )}
      {(!look.retry || showHome) && inRouter && <HomeAction />}
      </div>
    </motion.div>
  );
};

export default FFErrorState;
