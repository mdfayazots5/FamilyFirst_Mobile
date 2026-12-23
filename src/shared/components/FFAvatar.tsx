import React, { useState } from 'react';
import { initialsOf } from '../../core/utils/initials';

interface FFAvatarProps {
  src?: string;
  name?: string | null;
  /** Used for the initials when the name has no usable letters (for example the role). */
  fallback?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /** "light" = white tile with dark initials, for use on a navy card (the default tile is dark-on-dark there). */
  tone?: 'default' | 'light';
  status?: 'online' | 'offline' | 'busy' | 'away';
  className?: string;
}

const FFAvatar: React.FC<FFAvatarProps> = ({
  src,
  name,
  fallback,
  size = 'md',
  tone = 'default',
  status,
  className = '',
}) => {
  const sizes = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-xs',
    md: 'w-12 h-12 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-24 h-24 text-xl',
  };

  const statusColors = {
    online: 'bg-success',
    offline: 'bg-fill-strong',
    busy: 'bg-alert',
    away: 'bg-accent',
  };

  const initials = initialsOf(name, fallback);
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div className={`
        ${sizes[size]}
        rounded-2xl overflow-hidden ${tone === 'light' ? 'bg-surface' : 'bg-tint-text/10'} flex items-center justify-center font-bold text-label border-2 border-surface shadow-sm
      `}>
        {src && !imageFailed ? (
          <img 
            src={src} 
            alt={name ?? ''} 
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      
      {status && (
        <span className={`
          absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-surface
          ${statusColors[status]}
        `} />
      )}
    </div>
  );
};

export default FFAvatar;
