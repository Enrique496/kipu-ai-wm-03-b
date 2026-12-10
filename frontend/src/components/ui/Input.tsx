'use client';

import React from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
  tone?: 'light' | 'dark';
}

export function Input({
  label,
  leftAddon,
  rightAddon,
  tone = 'light',
  className,
  ...props
}: InputProps) {
  const isDark = tone === 'dark';

  return (
    <div className="w-full space-y-1">
      {label && (
        <label
          className={cn(
            'block text-xs font-medium',
            isDark ? 'text-emerald-100/80' : 'text-ink-600'
          )}
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          'flex items-center gap-2 rounded-xl px-3 h-9 border transition-all',
          isDark
            ? 'bg-forest-900/90 border-mint-400/25 text-[#F4FAF8] focus-within:border-mint-400'
            : 'bg-mist border-edge text-ink-900 focus-within:border-forest-800 focus-within:ring-2 focus-within:ring-forest-800/15'
        )}
      >
        {leftAddon && (
          <span className={cn('text-xs shrink-0', isDark ? 'text-mint-300' : 'text-ink-400')}>
            {leftAddon}
          </span>
        )}
        <input
          className={cn(
            'w-full bg-transparent text-xs outline-none',
            isDark
              ? 'text-[#F4FAF8] placeholder:text-emerald-200/45'
              : 'text-ink-900 placeholder:text-ink-400',
            className
          )}
          {...props}
        />
        {rightAddon && <span className="shrink-0">{rightAddon}</span>}
      </div>
    </div>
  );
}