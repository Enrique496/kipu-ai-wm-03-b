'use client';

import React, { useMemo } from 'react';
import { SurfaceCard } from '@/components/ui';
import { ChatMessage } from '@/lib/types';
import { cn } from '@/lib/cn';

const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const SLOTS = ['09h', '11h', '13h', '15h', '17h', '19h'];

const LEVEL_CLASSES = [
  'bg-mist border-edge',
  'bg-forest-100 border-forest-800/15',
  'bg-mint-500/35 border-mint-500/30',
  'bg-forest-700 border-forest-800',
  'bg-forest-950 border-forest-950',
];

interface DemandHeatmapCardProps {
  messages?: ChatMessage[];
}

export function DemandHeatmapCard({ messages = [] }: DemandHeatmapCardProps) {
  const { matrix, totalInbound } = useMemo(() => {
    const counts: number[][] = Array.from({ length: 7 }, () =>
      Array(SLOTS.length).fill(0)
    );
    let inbound = 0;

    for (const msg of messages) {
      if (msg.sender !== 'CUSTOMER') continue;
      const dt = new Date(msg.timestamp);
      if (Number.isNaN(dt.getTime())) continue;

      // Convertir getDay() (0=Dom..6=Sáb) a índice (0=Lun..6=Dom)
      const dayIdx = (dt.getDay() + 6) % 7;
      const hour = dt.getHours();
      const slotIdx = Math.min(
        Math.max(Math.floor((hour - 9) / 2), 0),
        SLOTS.length - 1
      );

      counts[dayIdx][slotIdx] += 1;
      inbound += 1;
    }

    const maxCount = Math.max(1, ...counts.flat());
    const normalized = counts.map((row) =>
      row.map((val) =>
        val === 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((val / maxCount) * 4)))
      )
    );

    return { matrix: normalized, totalInbound: inbound };
  }, [messages]);

  return (
    <SurfaceCard padding="md" className="flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-bold text-ink-900">
            Mapa de Demanda Conversacional
          </h2>
          <p className="text-xs text-ink-400">
            {totalInbound > 0
              ? `Distribución real sobre ${totalInbound} consulta(s) recibida(s).`
              : 'Se completará automáticamente conforme ingresen consultas por WhatsApp.'}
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
              const level = matrix[colIdx][rowIdx];
              return (
                <div
                  key={`${day}-${slot}`}
                  title={`${day} ${slot} — Nivel de actividad ${level}/4`}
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