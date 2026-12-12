'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarRange, Plus } from 'lucide-react';
import { DashboardSnapshot } from '@/lib/types';
import { Badge, Button, SurfaceCard } from '@/components/ui';
import { cn } from '@/lib/cn';

interface DayTimelineStripProps {
  snapshot: DashboardSnapshot;
}

const TIMELINE_HOURS = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '20:00'];

export function DayTimelineStrip({ snapshot }: DayTimelineStripProps) {
  const bookings = useMemo(() => {
    return [...(snapshot.bookings || [])].sort((a, b) =>
      (a.timeSlot || '').localeCompare(b.timeSlot || '')
    );
  }, [snapshot.bookings]);

  const occupancy = Math.min(100, Math.max(0, snapshot.kpis.occupancyRate));

  const now = new Date();
  const currentHourFloat = now.getHours() + now.getMinutes() / 60;
  const clampedHour = Math.min(20, Math.max(9, currentHourFloat));
  const markerPercent = ((clampedHour - 9) / 11) * 100;

  const isAfterHours = currentHourFloat > 20;
  const formattedTime = now.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  // Evita que la píldora de hora se desborde en los extremos izquierdo o derecho
  const markerAlignClass =
    markerPercent <= 10
      ? 'translate-x-0 items-start'
      : markerPercent >= 88
      ? '-translate-x-full items-end'
      : '-translate-x-1/2 items-center';

  return (
    <SurfaceCard padding="sm" className="space-y-2.5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-forest-950 text-mint-400 border border-forest-border flex items-center justify-center shrink-0">
            <CalendarRange className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-ink-900">
                Línea de Tiempo Operativa · Hoy
              </h2>
              <Badge tone="forest" mono>
                {occupancy}% ocupado
              </Badge>
            </div>
            <p className="text-xs text-ink-600">
              {bookings.length > 0
                ? `${bookings.length} turno(s) confirmado(s) en agenda activa.`
                : 'Jornada abierta sin colisiones; lista para agendamiento automático.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/schedule">
            <Button
              variant="primary"
              size="xs"
              leftIcon={<Plus className="h-3.5 w-3.5 text-mint-400" />}
            >
              Cita presencial
            </Button>
          </Link>
          <Link href="/schedule">
            <Button
              variant="outline"
              size="xs"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              Abrir Grilla Completa
            </Button>
          </Link>
        </div>
      </div>

      {/* Barra continua con bloques confirmados y marcador de hora actual */}
      <div className="relative pt-6">
        <div
          style={{ left: `${markerPercent}%` }}
          className={cn(
            'absolute top-0 flex flex-col z-10 pointer-events-none',
            markerAlignClass
          )}
        >
          <span className="px-2 py-0.5 rounded-full bg-forest-950 text-mint-400 border border-forest-border font-mono text-[10px] font-semibold whitespace-nowrap shadow-sm">
            {isAfterHours ? `Cierre · ${formattedTime}` : formattedTime}
          </span>
          <div className="w-0.5 h-2 bg-forest-950 mx-2" />
        </div>

        <div className="h-10 w-full rounded-xl bg-mist border border-edge p-1 flex items-center gap-1.5 overflow-x-auto">
          {bookings.length === 0 ? (
            <div className="w-full h-full rounded-lg border border-dashed border-edge flex items-center justify-center text-[11px] text-ink-600">
              Bloques disponibles de 09:00 a 20:00 — Haz clic en &ldquo;Cita presencial&rdquo; para bloquear un sillón
            </div>
          ) : (
            bookings.map((booking) => (
              <Link
                key={booking.id}
                href="/schedule"
                title={`${booking.timeSlot} · ${booking.customerName} · ${snapshot.config.currency} ${booking.price.toFixed(2)}`}
                className="h-full flex-1 min-w-[140px] max-w-[260px] rounded-lg bg-forest-950 hover:bg-forest-active border border-forest-border text-[#F4F8F6] px-2.5 flex items-center justify-between gap-2 transition-colors"
              >
                <span className="text-[11px] font-semibold truncate">
                  {booking.customerName}
                </span>
                <span className="font-mono text-[10px] font-semibold text-mint-400 shrink-0 tabular-nums">
                  {booking.timeSlot} · {snapshot.config.currency} {booking.price}
                </span>
              </Link>
            ))
          )}
        </div>

        <div className="flex justify-between mt-1.5 px-1">
          {TIMELINE_HOURS.map((hr) => (
            <span key={hr} className="font-mono text-[10px] text-ink-400">
              {hr}
            </span>
          ))}
        </div>
      </div>
    </SurfaceCard>
  );
}