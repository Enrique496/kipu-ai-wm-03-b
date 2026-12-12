'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarCheck2,
  Coins,
  Download,
  Plus,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/context/DashboardContext';
import {
  Badge,
  Button,
  SegmentedControl,
  SurfaceCard,
} from '@/components/ui';
import {
  ConversationPulseHero,
  CopilotSummaryCard,
  DayTimelineStrip,
  DemandHeatmapCard,
  PriorityQueueCard,
  Sparkline,
} from '@/components/modules/overview';

export default function CommandCenterHomePage() {
  const { isSuperAdmin } = useAuth();
  const { snapshot, loading, errorMsg, sseConnected, setSimulatorOpen } = useDashboard();
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CONECTANDO
        </Badge>
        <h1 className="text-base font-bold text-ink-900">
          Iniciando Panel KIPU AI...
        </h1>
        <p className="text-xs text-ink-600">
          Sincronizando estado con tu empresa asignada.
        </p>
      </SurfaceCard>
    );
  }

  if (errorMsg && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 space-y-2">
        <Badge tone="hot">ERROR DE CONEXIÓN</Badge>
        <p className="text-xs text-ink-900">{errorMsg}</p>
      </SurfaceCard>
    );
  }

  if (!snapshot) return null;

  const isBarberClientView =
    !isSuperAdmin && snapshot.activeVertical === 'barberia';

  const filteredBookings = snapshot.bookings.filter((b) => {
    if (period === 'today') return b.date === snapshot.date;
    const diffDays =
      (new Date(snapshot.date).getTime() - new Date(b.date).getTime()) /
      (1000 * 60 * 60 * 24);
    if (period === 'week') return diffDays >= 0 && diffDays <= 7;
    return diffDays >= 0 && diffDays <= 30;
  });

  const revenueValue = filteredBookings.reduce((sum, b) => sum + b.price, 0);
  const bookingsValue = filteredBookings.length;
  const hasInteractions = (snapshot.messages?.length || 0) > 0;
  const hasHandoffs = snapshot.kpis.activeHandoffsCount > 0;

  const handleExportSummary = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      business: snapshot.config.businessName,
      period,
      kpis: snapshot.kpis,
      bookingsCount: filteredBookings.length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kipu-reporte-${snapshot.activeVertical}-${snapshot.date}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* 1. Cabecera Narrativa + Controles de Periodo */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge tone={sseConnected ? 'success' : 'warning'} dot>
              {sseConnected
                ? isBarberClientView
                  ? 'WhatsApp respondiendo en vivo'
                  : 'Operación estable en vivo'
                : 'Reconectando canal'}
            </Badge>
            <Badge tone="neutral" mono>
              {snapshot.date}
            </Badge>
          </div>
          <h1 className="text-xl lg:text-2xl font-bold text-ink-900 tracking-tight">
            {snapshot.config.businessName}{' '}
            <span className="font-normal text-ink-600">
              · {isBarberClientView ? 'Panel Operativo' : 'Centro de Control'}
            </span>
          </h1>
          <p className="text-xs text-ink-600 mt-0.5">
            {hasInteractions ? (
              <>
                La IA resolvió el <strong>{snapshot.kpis.aiAutomationRate}%</strong> de interacciones ·{' '}
              </>
            ) : (
              <>Sin conversaciones registradas aún · </>
            )}
            {hasHandoffs
              ? `${snapshot.kpis.activeHandoffsCount} conversación(es) requieren atención humana.`
              : 'Sin derivaciones pendientes en cola.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            value={period}
            onChange={setPeriod}
            options={[
              { id: 'today', label: 'Hoy' },
              { id: 'week', label: '7 Días' },
              { id: 'month', label: 'Mes' },
            ]}
          />
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExportSummary}
          >
            Exportar
          </Button>
          {isSuperAdmin ? (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Zap className="h-3.5 w-3.5 text-mint-400" />}
              onClick={() => setSimulatorOpen(true)}
            >
              Simular WA
            </Button>
          ) : (
            <Link href="/schedule">
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5 text-mint-400" />}
              >
                Cita rápida
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* 2. Bloque Superior Asimétrico (3 KPIs Apilados + Único Hero Oscuro + Copiloto Claro) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Columna Izquierda: 3 KPIs Apilados con Sparklines */}
        <div className="lg:col-span-3 flex flex-col justify-between gap-2.5">
          <SurfaceCard
            padding="sm"
            accent="mint"
            className="flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-[11px] font-medium text-ink-600 flex items-center gap-1">
                <Coins className="h-3.5 w-3.5 text-forest-800" />
                {isBarberClientView ? 'Ingresos Agendados' : 'Ingresos Automatizados'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink-900 mt-0.5">
                {snapshot.config.currency} {revenueValue.toFixed(2)}
              </p>
              <span className="text-[10px] font-semibold text-forest-800">
                {period === 'today'
                  ? 'Acumulado de hoy'
                  : period === 'week'
                  ? 'Últimos 7 días'
                  : 'Últimos 30 días'}
              </span>
            </div>
            <Sparkline data={[0, 60, 120, 180, 240, Math.max(60, revenueValue)]} />
          </SurfaceCard>

          <SurfaceCard padding="sm" className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-ink-600 flex items-center gap-1">
                <CalendarCheck2 className="h-3.5 w-3.5 text-forest-800" />
                {isBarberClientView ? 'Citas Confirmadas' : 'Reservas Confirmadas'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink-900 mt-0.5">
                {bookingsValue}
              </p>
              <span className="text-[10px] font-medium text-ink-400">
                Ocupación: {snapshot.kpis.occupancyRate}%
              </span>
            </div>
            <Sparkline data={[0, 1, 2, 3, 4, Math.max(1, bookingsValue)]} />
          </SurfaceCard>

          <SurfaceCard
            padding="sm"
            accent={hasHandoffs ? 'amber' : 'none'}
            className="flex items-center justify-between gap-2"
          >
            <div>
              <p className="text-[11px] font-medium text-ink-600 flex items-center gap-1">
                {hasHandoffs ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-forest-800" />
                )}
                {isBarberClientView ? 'Atención Automática IA' : 'Resolución Autónoma IA'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink-900 mt-0.5">
                {hasInteractions ? `${snapshot.kpis.aiAutomationRate}%` : '—'}
              </p>
              <span
                className={
                  hasHandoffs
                    ? 'text-[10px] font-semibold text-[#D97706]'
                    : 'text-[10px] font-medium text-ink-400'
                }
              >
                {hasHandoffs
                  ? `${snapshot.kpis.activeHandoffsCount} esperando humano`
                  : hasInteractions
                  ? 'Sin derivaciones pendientes'
                  : 'Sin chats en el periodo'}
              </span>
            </div>
            <Sparkline
              data={
                hasInteractions
                  ? [85, 88, 90, 92, 95, snapshot.kpis.aiAutomationRate]
                  : [0, 0, 0, 0, 0, 0]
              }
            />
          </SurfaceCard>
        </div>

        {/* Columna Central: Único Bloque Hero Oscuro (#0D2E27) */}
        <div className="lg:col-span-5">
          <ConversationPulseHero snapshot={snapshot} period={period} />
        </div>

        {/* Columna Derecha: Copiloto en Superficie Clara con Acento Mint */}
        <div className="lg:col-span-4">
          <CopilotSummaryCard
            snapshot={snapshot}
            onOpenSimulator={() => setSimulatorOpen(true)}
          />
        </div>
      </div>

      {/* 3. Franja Intermedia Horizontal: Línea de Tiempo Operativa */}
      <DayTimelineStrip snapshot={snapshot} />

      {/* 4. Fila Inferior: Cola Prioritaria + Mapa de Calor de Demanda Real */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <div className="lg:col-span-6">
          <PriorityQueueCard snapshot={snapshot} />
        </div>
        <div className="lg:col-span-6">
          <DemandHeatmapCard messages={snapshot.messages} />
        </div>
      </div>
    </div>
  );
}