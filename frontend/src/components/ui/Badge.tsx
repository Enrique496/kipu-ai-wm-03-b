import React from 'react';
import { cn } from '@/lib/cn';

export type BadgeTone =
  | 'neutral'
  | 'forest'
  | 'mint'
  | 'success'
  | 'warning'
  | 'hot'
  | 'cold'
  | 'darkMint';

export interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  mono?: boolean;
  children: React.ReactNode;
  className?: string;
}

const TONE_STYLES: Record<BadgeTone, string> = {
  neutral: 'bg-mist text-ink-600 border-edge',
  forest: 'bg-forest-100 text-forest-800 border-forest-800/20',
  mint: 'bg-emerald-500/12 text-forest-800 border-emerald-600/25',
  success: 'bg-emerald-500/15 text-emerald-900 border-emerald-600/30',
  warning: 'bg-amber-500/15 text-amber-900 border-amber-600/30',
  hot: 'bg-rose-500/15 text-rose-900 border-rose-600/30',
  cold: 'bg-sky-500/15 text-sky-900 border-sky-600/30',
  darkMint: 'bg-mint-400/15 text-mint-300 border-mint-400/30',
};

const DOT_COLORS: Record<BadgeTone, string> = {
  neutral: 'bg-ink-400',
  forest: 'bg-forest-800',
  mint: 'bg-mint-500',
  success: 'bg-emerald-600 animate-pulse',
  warning: 'bg-amber-600',
  hot: 'bg-rose-600',
  cold: 'bg-sky-600',
  darkMint: 'bg-mint-400 animate-pulse',
};

export function Badge({
  tone = 'neutral',
  dot = false,
  mono = false,
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border',
        mono && 'font-mono tabular-nums',
        TONE_STYLES[tone],
        className
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_COLORS[tone])} />}
      {children}
    </span>
  );
}