'use client';

import React from 'react';
import { SurfaceCard } from '@/components/ui';
import { cn } from '@/lib/cn';

const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const SLOTS = ['09h', '11h', '13h', '15h', '17h', '19h'];

// Intensidad 0..4 por día y franja horaria
const MATRIX: number[][] = [
  [1, 2, 2, 3, 4, 2],
  [1, 2, 1, 3, 3, 2],
  [2, 3, 2, 3, 4, 3],
  [1, 2, 3, 4, 4, 2],
  [2, 3, 3, 4, 4, 3],
  [3, 4, 4, 4, 3, 2],
  [1, 1, 2, 1, 1, 0],
];

const LEVEL_CLASSES = [
  'bg-mist border-edge',
  'bg-forest-100 border-forest-800/15',
  'bg-mint-500/35 border-mint-500/30',
  'bg-forest-700 border-forest-800',
  'bg-forest-950 border-forest-950',
];

export function DemandHeatmapCard() {
  return (
    <SurfaceCard padding="md" className="flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-bold text-ink-900">
            Mapa de Demanda Conversacional
          </h2>
          <p className="text-xs text-ink-400">
            Concentración semanal de consultas por franja horaria.
          </p>
        </div>

        <div className="flex items-center gap-1 text-[10px] text-ink-400">
          <span>Baja</span>
          {LEVEL_CLASSES.map((cls, i) => (
            <span key={i} className={cn('h-2.5 w-2.5 rounded-xs border', cls)} />
          ))}
          <span>Alta</span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="grid grid-cols-7 gap-1.5 pl-9">
          {DAYS.map((day) => (
            <span
              key={day}
              className="text-center font-mono text-[10px] font-semibold text-ink-600"
            >
              {day}
            </span>
          ))}
        </div>

        {SLOTS.map((slot, rowIdx) => (
          <div key={slot} className="grid grid-cols-7 gap-1.5 items-center">
            <div className="flex items-center gap-1.5">
              <span className="w-7 text-right font-mono text-[10px] text-ink-400">
                {slot}
              </span>
            </div>
            {DAYS.map((day, colIdx) => {
              const level = MATRIX[colIdx][rowIdx];
              return (
                <div
                  key={`${day}-${slot}`}
                  title={`${day} ${slot} — Intensidad nivel ${level + 1}/5`}
                  className={cn(
                    'h-5 rounded-md border transition-transform hover:scale-105',
                    LEVEL_CLASSES[level]
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
    </SurfaceCard>
  );
}