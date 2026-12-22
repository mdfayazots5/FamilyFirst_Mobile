import React from 'react';
import { motion } from 'motion/react';
import { Inbox } from 'lucide-react';
import FFButton from './FFButton';

interface FFEmptyStateProps {
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
  /** Inside a card or section: smaller padding (FF-126). */
  compact?: boolean;
}

const FFEmptyState: React.FC<FFEmptyStateProps> = ({
  title = 'Nothing here yet',
  message = 'There is no data to show right now. Try the suggested action to get started.',
  actionLabel,
  onAction,
  icon = <Inbox size={24} />,
  compact = false,
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex flex-col items-center justify-center gap-3 px-4 text-center ${compact ? 'py-5' : 'py-8'}`}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-ff bg-primary/5 text-primary [&_svg]:h-6 [&_svg]:w-6">
        {icon}
      </div>

      <div className="max-w-sm space-y-1">
        <h3 className="font-display text-lg font-bold text-primary">{title}</h3>
        <p className="font-body text-sm leading-relaxed text-slate-600">{message}</p>
      </div>

      {onAction && actionLabel && (
        <FFButton 
          variant="outline"
          className="px-6"
          onClick={onAction}
        >
          {actionLabel}
        </FFButton>
      )}
    </motion.div>
  );
};

export default FFEmptyState;
