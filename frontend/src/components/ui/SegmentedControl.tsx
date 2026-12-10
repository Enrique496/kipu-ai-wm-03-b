'use client';

import React from 'react';
import { cn } from '@/lib/cn';

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  variant?: 'surface' | 'mist';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  variant = 'surface',
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex items-center p-1 rounded-full border border-edge',
        variant === 'surface' ? 'bg-surface shadow-card' : 'bg-mist',
        className
      )}
    >
      {options.map((opt) => {
        const isActive = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full font-medium transition-all duration-150',
              size === 'sm' ? 'px-3 py-1 text-xs' : 'px-4 py-1.5 text-xs',
              isActive
                ? 'bg-forest-800 text-[#F4FAF8] shadow-sm'
                : 'text-ink-600 hover:text-ink-900'
            )}
          >
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span>{opt.label}</span>
            {opt.badge !== undefined && (
              <span
                className={cn(
                  'font-mono text-[10px] px-1.5 rounded-full tabular-nums',
                  isActive
                    ? 'bg-mint-400/20 text-mint-300'
                    : 'bg-surface text-ink-600'
                )}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}