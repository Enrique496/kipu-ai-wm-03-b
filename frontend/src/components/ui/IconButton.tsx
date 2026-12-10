'use client';

import React from 'react';
import { cn } from '@/lib/cn';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'outline' | 'ghost' | 'dark' | 'primary';
  size?: 'sm' | 'md' | 'lg';
  hasDot?: boolean;
  label: string;
}

const VARIANT_CLASSES = {
  outline: 'bg-surface border border-edge text-ink-600 hover:text-ink-900 hover:bg-mist/60',
  ghost: 'bg-transparent border border-transparent text-ink-600 hover:text-ink-900 hover:bg-mist/80',
  dark: 'bg-forest-900/90 border border-mint-400/20 text-mint-300 hover:bg-forest-800',
  primary: 'bg-forest-800 border border-transparent text-white hover:bg-forest-700',
};

const SIZE_CLASSES = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-9 w-9 rounded-xl',
  lg: 'h-10 w-10 rounded-xl',
};

export function IconButton({
  variant = 'outline',
  size = 'md',
  hasDot = false,
  label,
  className,
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'relative inline-flex items-center justify-center transition-all duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-800/40',
        'disabled:opacity-45 disabled:pointer-events-none',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {children}
      {hasDot && (
        <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-mint-400 ring-2 ring-surface" />
      )}
    </button>
  );
}