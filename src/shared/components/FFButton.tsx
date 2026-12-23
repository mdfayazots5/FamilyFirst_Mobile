import React from 'react';
import { motion } from 'motion/react';

// motion.button redefines the animation/drag handlers with its own signatures, so the
// DOM versions are omitted to keep the prop spread type-safe.
type MotionConflictingProps =
  | 'onAnimationStart' | 'onAnimationEnd' | 'onAnimationIteration'
  | 'onDrag' | 'onDragStart' | 'onDragEnd';

interface FFButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, MotionConflictingProps> {
  variant?: 'primary' | 'accent' | 'outline' | 'ghost' | 'alert';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

const FFButton: React.FC<FFButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading,
  icon,
  className = '',
  ...props
}) => {
  const variants = {
    primary: 'bg-tint text-white',
    accent: 'bg-tint text-white',
    outline: 'ff-liquid-clear bg-fill text-tint-text',
    ghost: 'bg-transparent text-tint-text',
    alert: 'bg-alert text-white',
  };

  const sizes = {
    sm: 'min-h-12 min-w-12 px-4 py-2.5 text-sm font-semibold rounded-ff-sm',
    md: 'min-h-12 min-w-12 px-5 py-3 text-[15px] font-semibold rounded-ff',
    lg: 'min-h-14 min-w-14 px-6 py-4 text-base font-semibold rounded-ff',
  };

  return (
    <motion.button
      whileTap={{ scale: 0.97, opacity: 0.85 }}
      className={`
        ${variant === 'ghost' ? '' : 'ff-liquid'} inline-flex items-center justify-center gap-2.5 whitespace-nowrap transition-colors disabled:opacity-50 disabled:pointer-events-none
        ${variants[variant]}
        ${sizes[size]}
        ${className}
      `}
      {...props}
      disabled={isLoading || props.disabled}
    >
      {isLoading ? (
        <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        <>
          {icon && <span className="shrink-0">{icon}</span>}
          {children}
        </>
      )}
    </motion.button>
  );
};

export default FFButton;
