import React from 'react';
import { cn } from '@/lib/cn';

export interface SurfaceCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'tinted' | 'hero' | 'interactive';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  accent?: 'none' | 'mint' | 'amber' | 'rose';
}

const VARIANT_CLASSES = {
  default: 'bg-surface border border-edge shadow-card text-ink-900',
  tinted: 'bg-mist/80 border border-edge text-ink-900',
  hero: 'hero-forest-card shadow-card',
  interactive:
    'bg-surface border border-edge shadow-card text-ink-900 hover:border-forest-800/40 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer',
};

const PADDING_CLASSES = {
  none: 'p-0',
  sm: 'p-3.5',
  md: 'p-5',
  lg: 'p-6',
};

const ACCENT_CLASSES = {
  none: '',
  mint: 'border-l-[3px] border-l-mint-400',
  amber: 'border-l-[3px] border-l-[#D97706]',
  rose: 'border-l-[3px] border-l-[#E11D48]',
};

export function SurfaceCard({
  variant = 'default',
  padding = 'md',
  accent = 'none',
  className,
  children,
  ...props
}: SurfaceCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl',
        VARIANT_CLASSES[variant],
        PADDING_CLASSES[padding],
        ACCENT_CLASSES[accent],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}