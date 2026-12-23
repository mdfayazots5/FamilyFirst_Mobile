import React from 'react';

interface FFBadgeProps {
  children: React.ReactNode;
  variant?: 'primary' | 'accent' | 'success' | 'alert' | 'gray';
  size?: 'sm' | 'md';
  className?: string;
}

const FFBadge: React.FC<FFBadgeProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
}) => {
  const variants = {
    primary: 'bg-tint-text/10 text-label',
    accent: 'bg-accent/10 text-gold-text',
    success: 'bg-success/10 text-success-text',
    alert: 'bg-alert/10 text-alert-text',
    gray: 'bg-fill text-label-2',
  };

  const sizes = {
    sm: 'px-2 py-0.5 text-xs tracking-wide',
    md: 'px-2.5 py-1 text-xs tracking-wide',
  };

  return (
    <span className={`
      inline-flex items-center justify-center font-bold uppercase rounded-lg
      ${variants[variant]}
      ${sizes[size]}
      ${className}
    `}>
      {children}
    </span>
  );
};

export default FFBadge;
