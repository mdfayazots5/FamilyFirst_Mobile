import React from 'react';

interface FFSectionHeaderProps {
  /** Optional. When omitted, no icon tile is rendered (previously an empty tile was shown). */
  icon?: React.ReactNode;
  title: string;
  rightAction?: React.ReactNode;
}

const FFSectionHeader: React.FC<FFSectionHeaderProps> = ({ icon, title, rightAction }) => {
  return (
    <div className="flex items-center gap-2">
      {icon != null && (
        // FF-126: a 16 px inline icon, not a 32 px tile, so section labels stay light on a phone.
        <div className="flex h-4 w-4 flex-shrink-0 items-center justify-center text-gold-text">
          {React.isValidElement(icon)
            ? React.cloneElement(icon as React.ReactElement<{ className?: string }>, {
                className: 'w-4 h-4 text-gold-text',
              })
            : icon}
        </div>
      )}
      <p className="font-display font-semibold text-[13px] text-label uppercase tracking-wide flex-1 min-w-0 truncate">
        {title}
      </p>
      {rightAction && (
        <div className="flex-shrink-0">
          {rightAction}
        </div>
      )}
    </div>
  );
};

export default FFSectionHeader;
