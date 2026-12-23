import React from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { haptics } from '../../core/utils/haptics';

const ACTION_WIDTH = 96;
const LONG_PRESS_MS = 500;

/** A list row with one quick action: swipe left to reveal it, or press and hold. */
const FFSwipeRow: React.FC<{ actionLabel: string; icon?: React.ReactNode; onAction: () => void; disabled?: boolean; children: React.ReactNode }> = ({ actionLabel, icon, onAction, disabled = false, children }) => {
  const x = useMotionValue(0);
  const [open, setOpen] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const swallowClick = React.useRef(false);

  const settle = (next: boolean) => {
    setOpen(next);
    void animate(x, next ? -ACTION_WIDTH : 0, { type: 'spring', stiffness: 500, damping: 45 });
  };
  const cancelPress = () => clearTimeout(timer.current);
  React.useEffect(() => cancelPress, []);

  if (disabled) return <>{children}</>;

  return (
    <div className="relative overflow-hidden">
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        onClick={() => { settle(false); onAction(); }}
        className="absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-1 bg-tint text-xs font-semibold text-white"
        style={{ width: ACTION_WIDTH }}
      >
        {icon}
        {actionLabel}
      </button>
      <motion.div
        className="relative bg-surface-solid"
        style={{ x, touchAction: 'pan-y' }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -ACTION_WIDTH, right: 0 }}
        dragElastic={0.05}
        onDragStart={() => { cancelPress(); swallowClick.current = true; }}
        onDragEnd={(_, info) => settle(info.offset.x < -ACTION_WIDTH / 2)}
        onPointerDown={() => {
          swallowClick.current = false;
          timer.current = setTimeout(() => { swallowClick.current = true; haptics.selection(); settle(true); }, LONG_PRESS_MS);
        }}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onPointerLeave={cancelPress}
        onContextMenu={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          // The tap that ends a swipe or long press must not also open the row.
          if (swallowClick.current) {
            event.preventDefault();
            event.stopPropagation();
            swallowClick.current = false;
          }
        }}
      >
        {children}
      </motion.div>
    </div>
  );
};

export default FFSwipeRow;
