import React from 'react';
import { RefreshCw } from 'lucide-react';
import { haptics } from '../../core/utils/haptics';
import { hasRefreshListeners, requestRefresh } from '../../core/utils/refreshBus';
import { clearReadCache } from '../../core/network/apiClient';

const TRIGGER_PX = 70;

/** A screen with fields to type in is never refreshed under the user's hands. */
const canPull = () =>
  window.scrollY <= 0 &&
  hasRefreshListeners() &&
  !document.querySelector('[role="dialog"], main form, main textarea, main input:not([type="search"])');

const FFPullToRefresh: React.FC = () => {
  const [distance, setDistance] = React.useState(0);
  const [spinning, setSpinning] = React.useState(false);

  React.useEffect(() => {
    let startY: number | null = null;
    let pulled = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = (event: TouchEvent) => {
      startY = event.touches.length === 1 && canPull() ? event.touches[0].clientY : null;
    };
    const move = (event: TouchEvent) => {
      if (startY === null) return;
      pulled = Math.max(0, Math.min((event.touches[0].clientY - startY) / 2, TRIGGER_PX + 20));
      setDistance(pulled);
    };
    const end = () => {
      if (startY !== null && pulled >= TRIGGER_PX) {
        haptics.selection();
        clearReadCache();
        requestRefresh();
        setSpinning(true);
        timer = setTimeout(() => setSpinning(false), 700);
      }
      startY = null;
      pulled = 0;
      setDistance(0);
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', end);
      window.removeEventListener('touchcancel', end);
    };
  }, []);

  if (!spinning && distance < 8) return null;
  return (
    <div role="status" aria-label="Refreshing" className="pointer-events-none fixed inset-x-0 z-50 flex justify-center" style={{ top: `calc(var(--app-header-height) + env(safe-area-inset-top, 0px) + ${spinning ? 12 : distance / 2}px)` }}>
      <span className="flex size-9 items-center justify-center rounded-full bg-surface text-tint-text shadow-elevated">
        <RefreshCw size={18} className={spinning ? 'animate-spin' : ''} style={spinning ? undefined : { transform: `rotate(${distance * 4}deg)` }} />
      </span>
    </div>
  );
};

export default FFPullToRefresh;
