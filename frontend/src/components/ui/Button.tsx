'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ButtonVariant =
  | 'primary'
  | 'mint'
  | 'dark'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  pill?: boolean;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-forest-800 text-[#F4FAF8] hover:bg-forest-700 active:bg-forest-900 shadow-sm border border-transparent',
  mint:
    'bg-mint-400 text-forest-950 font-semibold hover:bg-mint-300 active:bg-mint-500 shadow-sm border border-transparent',
  dark:
    'bg-forest-950 text-[#F4FAF8] hover:bg-forest-900 border border-forest-800/60 shadow-sm',
  secondary:
    'bg-mist text-ink-900 hover:bg-[#d5dfd9] border border-edge',
  outline:
    'bg-surface text-ink-900 border border-edge hover:bg-mist hover:border-[#b3c0b9]',
  ghost:
    'bg-transparent text-ink-600 hover:text-ink-900 hover:bg-mist border border-transparent',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 border border-transparent shadow-sm',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1.5',
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  pill = false,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || isLoading}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-150 select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-800/40 focus-visible:ring-offset-1',
        'disabled:opacity-50 disabled:pointer-events-none',
        pill ? 'rounded-full' : 'rounded-xl',
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
}