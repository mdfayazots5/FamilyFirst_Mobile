import React from 'react';
import { motion } from 'motion/react';

interface FFIslandProps extends Omit<React.ComponentProps<typeof motion.div>, 'children'> {
  expanded?: boolean;
  children: React.ReactNode;
}

/** The black capsule at the top of the screen: a small pill that grows into a rounded panel. Same in both themes. */
const FFIsland: React.FC<FFIslandProps> = ({ expanded = false, children, className = '', ...props }) => (
  <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[150] flex justify-center px-3">
    <motion.div
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.6, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      className={`pointer-events-auto origin-top bg-black text-white shadow-elevated ring-1 ring-white/10 ${
        expanded ? 'w-full max-w-md rounded-[2rem] p-3' : 'max-w-full rounded-full px-1'} ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  </div>
);

export default FFIsland;
