import React from 'react';

type FFCardVariant = 'default' | 'warm' | 'primary' | 'accent';

interface FFCardProps {
  children: React.ReactNode;
  variant?: FFCardVariant;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  hoverable?: boolean;
  onClick?: () => void;
}

const variantBase: Record<FFCardVariant, string> = {
  default: 'bg-surface',
  warm:    'bg-surface',
  primary: 'bg-tint',
  accent:  'bg-surface border border-accent/40',
};

const FFCard: React.FC<FFCardProps> = ({
  children,
  variant = 'default',
  title,
  subtitle,
  icon,
  footer,
  className = '',
  hoverable = false,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`
        rounded-ff overflow-hidden shadow-card transition-transform duration-150
        ${variantBase[variant]}
        ${hoverable ? 'cursor-pointer active:scale-[0.98]' : ''}
        ${className}
      `.trim().replace(/\s+/g, ' ')}
    >
      {(title || icon) && (
        <div className="flex items-start gap-3 mb-1">
          {icon && (
            <div className="flex min-h-10 min-w-10 items-center justify-center rounded-ff-sm bg-tint-text/5 text-label flex-shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            {title && (
              <h3 className="font-display font-semibold text-sm text-label leading-tight truncate">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-0.5 font-body text-[13px] text-label-2">
                {subtitle}
              </p>
            )}
          </div>
        </div>
      )}

      {children}

      {footer && (
        <div className="mt-auto flex items-center justify-between border-t border-separator pt-3">
          {footer}
        </div>
      )}
    </div>
  );
};

export default FFCard;
