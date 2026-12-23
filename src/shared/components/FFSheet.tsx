import React from 'react';
import { animate, motion, useDragControls, useMotionValue } from 'motion/react';

/**
 * iOS bottom sheet: springs up, follows the finger on its grabber, and closes by dragging down, tapping outside or
 * pressing Escape. Render it only while it is open.
 */
const FFSheet: React.FC<{ label: string; onClose: () => void; children: React.ReactNode }> = ({ label, onClose, children }) => {
  const controls = useDragControls();
  const y = useMotionValue(0);
  const panelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const closeByDrag = () => {
    void animate(y, panelRef.current?.offsetHeight ?? 600, { duration: 0.18 }).then(onClose);
  };

  return (
    <>
      <motion.button
        type="button"
        className="ff-overlay fixed inset-0 bg-black/40"
        onClick={onClose}
        aria-label={`Close ${label}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="ff-sheet fixed inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-ff-lg bg-surface px-4 shadow-elevated sm:px-6"
        style={{ y }}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        drag="y"
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 100 || info.velocity.y > 500) closeByDrag();
        }}
      >
        <div aria-hidden="true" className="flex h-7 cursor-grab touch-none items-center justify-center" onPointerDown={(event) => controls.start(event)}>
          <span className="h-1.5 w-10 rounded-full bg-fill-strong" />
        </div>
        {children}
      </motion.div>
    </>
  );
};

export default FFSheet;
