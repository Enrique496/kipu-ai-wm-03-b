'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarRange } from 'lucide-react';
import { DashboardSnapshot } from '@/lib/types';
import { Badge, Button, SurfaceCard } from '@/components/ui';

interface DayTimelineStripProps {
  snapshot: DashboardSnapshot;
}

const TIMELINE_HOURS = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '20:00'];

export function DayTimelineStrip({ snapshot }: DayTimelineStripProps) {
  const bookings = snapshot.bookings || [];
  const occupancy = Math.min(100, Math.max(0, snapshot.kpis.occupancyRate));

  const now = new Date();
  const currentHourFloat = now.getHours() + now.getMinutes() / 60;
  const clampedHour = Math.min(20, Math.max(9, currentHourFloat));
  const markerPercent = ((clampedHour - 9) / 11) * 100;

  return (
    <SurfaceCard padding="md" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-forest-100 text-forest-800 flex items-center justify-center">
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
            <p className="text-xs text-ink-400">
              {bookings.length > 0
                ? `${bookings.length} turno(s) confirmado(s) en agenda activa.`
                : 'Jornada abierta sin colisiones; lista para agendamiento automático.'}
            </p>
          </div>
        </div>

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

      {/* Barra continua con bloques confirmados y marcador de hora actual */}
      <div className="relative pt-5">
        <div
          style={{ left: `${markerPercent}%` }}
          className="absolute top-0 -translate-x-1/2 flex flex-col items-center z-10 pointer-events-none"
        >
          <span className="px-2 py-0.5 rounded-full bg-forest-950 text-mint-300 font-mono text-[10px] font-semibold">
            {now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
          </span>
          <div className="w-0.5 h-2 bg-forest-950" />
        </div>

        <div className="h-9 w-full rounded-xl bg-mist border border-edge p-1 flex items-center gap-1 overflow-hidden">
          {bookings.length === 0 ? (
            <div className="w-full h-full rounded-lg border border-dashed border-edge flex items-center justify-center text-[11px] text-ink-400">
              Bloques disponibles de 09:00 a 20:00 — Haz clic en &ldquo;Abrir Grilla Completa&rdquo; para agendar
            </div>
          ) : (
            bookings.map((booking) => (
              <Link
                key={booking.id}
                href="/schedule"
                title={`${booking.timeSlot} · ${booking.customerName}`}
                className="h-full flex-1 min-w-[92px] max-w-[220px] rounded-lg bg-forest-800 hover:bg-forest-700 text-[#F4FAF8] px-2.5 flex items-center justify-between gap-2 transition-colors"
              >
                <span className="text-[11px] font-semibold truncate">
                  {booking.customerName}
                </span>
                <span className="font-mono text-[10px] text-mint-300 shrink-0">
                  {booking.timeSlot}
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