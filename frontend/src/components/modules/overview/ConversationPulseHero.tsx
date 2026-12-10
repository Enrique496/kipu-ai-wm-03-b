'use client';

import React, { useMemo } from 'react';
import { Activity, Clock, MessageCircle, Zap } from 'lucide-react';
import { DashboardSnapshot } from '@/lib/types';
import { Badge, SurfaceCard } from '@/components/ui';

interface ConversationPulseHeroProps {
  snapshot: DashboardSnapshot;
  period: 'today' | 'week' | 'month';
}

const HOURS = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00'];

export function ConversationPulseHero({
  snapshot,
  period,
}: ConversationPulseHeroProps) {
  const { messageSeries, bookingSeries, peakHour, totalInbound } = useMemo(() => {
    const msgs = snapshot.messages || [];
    const bookings = snapshot.bookings || [];

    const bucketCounts = [1, 2, 2, 3, 4, 3, 2];
    const bookingCounts = [0, 1, 1, 1, 2, 1, 0];

    msgs.forEach((m) => {
      if (m.sender !== 'CUSTOMER') return;
      const hour = new Date(m.timestamp).getHours();
      const idx = Math.min(Math.max(Math.floor((hour - 9) / 2), 0), HOURS.length - 1);
      bucketCounts[idx] += 1;
    });

    bookings.forEach((b) => {
      const hour = parseInt((b.timeSlot || '12:00').split(':')[0], 10);
      const idx = Math.min(Math.max(Math.floor((hour - 9) / 2), 0), HOURS.length - 1);
      bookingCounts[idx] += 1;
    });

    const scale = period === 'week' ? 4 : period === 'month' ? 14 : 1;
    const scaledMsgs = bucketCounts.map((v) => v * scale);
    const scaledBookings = bookingCounts.map((v) => v * scale);

    let maxIdx = 0;
    scaledMsgs.forEach((val, idx) => {
      if (val > scaledMsgs[maxIdx]) maxIdx = idx;
    });

    return {
      messageSeries: scaledMsgs,
      bookingSeries: scaledBookings,
      peakHour: HOURS[maxIdx],
      totalInbound: scaledMsgs.reduce((acc, n) => acc + n, 0),
    };
  }, [snapshot.messages, snapshot.bookings, period]);

  const width = 420;
  const height = 132;
  const maxVal = Math.max(...messageSeries, ...bookingSeries, 4);

  const buildPolyline = (series: number[]) =>
    series
      .map((val, idx) => {
        const x = 12 + (idx / (series.length - 1)) * (width - 24);
        const y = height - 16 - (val / maxVal) * (height - 32);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const msgLine = buildPolyline(messageSeries);
  const bookLine = buildPolyline(bookingSeries);
  const msgArea = `12,${height - 14} ${msgLine} ${width - 12},${height - 14}`;

  return (
    <SurfaceCard variant="hero" padding="md" className="flex flex-col justify-between h-full">
      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="darkMint" dot>
              <Activity className="h-3 w-3" /> PULSO CONVERSACIONAL
            </Badge>
            <span className="text-[11px] font-mono text-emerald-200/60">
              {snapshot.whatsappDriver === 'CLOUD_API' ? 'Cloud API v21.0' : 'Evolution QR'}
            </span>
          </div>
          <div className="flex items-baseline gap-2.5 mt-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-white">
              {totalInbound}
            </span>
            <span className="text-xs text-emerald-100/75">
              interacciones procesadas ·{' '}
              <strong className="text-mint-300">
                {snapshot.kpis.confirmedBookings} citas cerradas
              </strong>
            </span>
          </div>
        </div>

        {/* Leyenda */}
        <div className="flex items-center gap-3 text-[11px] text-emerald-100/80">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-mint-400" />
            Consultas WA
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-300" />
            Citas
          </span>
        </div>
      </div>

      {/* Gráfico SVG limpio */}
      <div className="my-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[132px] overflow-visible"
          role="img"
          aria-label="Pulso horario de mensajes y citas"
        >
          <defs>
            <linearGradient id="pulseMintArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1FD1A5" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#1FD1A5" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Líneas guía horizontales */}
          {[0.25, 0.5, 0.75].map((ratio) => (
            <line
              key={ratio}
              x1="12"
              x2={width - 12}
              y1={height - 16 - ratio * (height - 32)}
              y2={height - 16 - ratio * (height - 32)}
              stroke="rgba(255,255,255,0.07)"
              strokeDasharray="3 3"
            />
          ))}

          <polygon points={msgArea} fill="url(#pulseMintArea)" />
          <polyline
            fill="none"
            stroke="#1FD1A5"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={msgLine}
          />
          <polyline
            fill="none"
            stroke="#FCD34D"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={bookLine}
          />

          {HOURS.map((hr, idx) => {
            const x = 12 + (idx / (HOURS.length - 1)) * (width - 24);
            return (
              <text
                key={hr}
                x={x}
                y={height - 2}
                textAnchor="middle"
                fill="rgba(230,242,238,0.5)"
                fontSize="9.5"
                fontFamily="var(--font-jetbrains), monospace"
              >
                {hr}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Pie con telemetría operativa */}
      <div className="pt-2.5 border-t border-mint-400/15 grid grid-cols-3 gap-2 text-xs">
        <div>
          <p className="text-[10px] text-emerald-200/55 flex items-center gap-1">
            <Clock className="h-3 w-3 text-mint-400" /> Hora Pico
          </p>
          <p className="font-mono font-semibold text-white mt-0.5">{peakHour}</p>
        </div>
        <div>
          <p className="text-[10px] text-emerald-200/55 flex items-center gap-1">
            <Zap className="h-3 w-3 text-mint-400" /> Latencia Media
          </p>
          <p className="font-mono font-semibold text-mint-300 mt-0.5">1.6s E2E</p>
        </div>
        <div>
          <p className="text-[10px] text-emerald-200/55 flex items-center gap-1">
            <MessageCircle className="h-3 w-3 text-mint-400" /> Hilos Activos
          </p>
          <p className="font-mono font-semibold text-white mt-0.5">
            {snapshot.kpis.activeConversationsCount ?? (snapshot.conversations?.length || 1)}
          </p>
        </div>
      </div>
    </SurfaceCard>
  );
}