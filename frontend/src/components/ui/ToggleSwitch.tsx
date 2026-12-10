'use client';

import React from 'react';
import { cn } from '@/lib/cn';

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (nextValue: boolean) => void;
  label?: string;
  description?: string;
  tone?: 'forest' | 'amber';
  disabled?: boolean;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  tone = 'forest',
  disabled = false,
}: ToggleSwitchProps) {
  const activeBg = tone === 'amber' ? 'bg-amber-600' : 'bg-forest-800';

  return (
    <label
      className={cn(
        'inline-flex items-center gap-2.5 select-none',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      )}
    >
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-800/40',
          checked ? activeBg : 'bg-[#bcc8c2]'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#F5F8F6] shadow-sm transition duration-200',
            checked ? 'translate-x-5' : 'translate-x-0'
          )}
        />
      </button>

      {(label || description) && (
        <span className="flex flex-col">
          {label && <span className="text-xs font-semibold text-ink-900">{label}</span>}
          {description && <span className="text-[11px] text-ink-400">{description}</span>}
        </span>
      )}
    </label>
  );
}