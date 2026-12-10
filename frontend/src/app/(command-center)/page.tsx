'use client';

import React, { useState } from 'react';
import { CalendarCheck2, Coins, Download, Sparkles, Zap } from 'lucide-react';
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
  const { snapshot, loading, errorMsg, sseConnected, setSimulatorOpen } = useDashboard();
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');

  if (loading && !snapshot) {
    return (
      <SurfaceCard className="max-w-md mx-auto mt-16 text-center space-y-2">
        <Badge tone="forest" dot>
          CONECTANDO SSE
        </Badge>
        <h1 className="text-base font-bold text-ink-900">
          Iniciando Centro de Control KIPU AI...
        </h1>
        <p className="text-xs text-ink-600">
          Sincronizando estado con el servidor en puerto 4000.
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

  const multiplier = period === 'week' ? 5 : period === 'month' ? 22 : 1;
  const revenueValue = snapshot.kpis.estimatedRevenueSoles * multiplier;
  const bookingsValue = snapshot.kpis.confirmedBookings * multiplier;

  const handleExportSummary = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      business: snapshot.config.businessName,
      period,
      kpis: snapshot.kpis,
      bookingsCount: snapshot.bookings.length,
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
    <div className="space-y-5">
      {/* 1. Cabecera Narrativa + Controles de Periodo */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Badge tone={sseConnected ? 'success' : 'warning'} dot>
              {sseConnected ? 'Operación estable en vivo' : 'Reconectando SSE'}
            </Badge>
            <Badge tone="neutral" mono>
              {snapshot.date}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold text-ink-900 tracking-tight">
            {snapshot.config.businessName}{' '}
            <span className="font-normal text-ink-600">· Centro de Control</span>
          </h1>
          <p className="text-xs text-ink-600 mt-0.5">
            La IA resolvió el <strong>{snapshot.kpis.aiAutomationRate}%</strong> de interacciones ·{' '}
            {snapshot.kpis.activeHandoffsCount > 0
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
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Zap className="h-3.5 w-3.5 text-mint-400" />}
            onClick={() => setSimulatorOpen(true)}
          >
            Simular WA
          </Button>
        </div>
      </div>

      {/* 2. Bloque Superior Asimétrico (3 KPIs Apilados + Hero Pulso + Copiloto IA) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Columna Izquierda: 3 KPIs Apilados con Sparklines */}
        <div className="lg:col-span-3 flex flex-col justify-between gap-3">
          <SurfaceCard padding="sm" className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-ink-600 flex items-center gap-1">
                <Coins className="h-3.5 w-3.5 text-forest-800" /> Ingresos Automatizados
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink-900 mt-1">
                {snapshot.config.currency} {revenueValue.toFixed(2)}
              </p>
              <span className="text-[10px] font-medium text-mint-500">
                +14% vs. periodo previo
              </span>
            </div>
            <Sparkline data={[180, 240, 210, 320, 410, Math.max(450, revenueValue)]} />
          </SurfaceCard>

          <SurfaceCard padding="sm" className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-ink-600 flex items-center gap-1">
                <CalendarCheck2 className="h-3.5 w-3.5 text-forest-800" /> Reservas Confirmadas
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink-900 mt-1">
                {bookingsValue}
              </p>
              <span className="text-[10px] font-medium text-ink-400">
                Ocupación: {snapshot.kpis.occupancyRate}%
              </span>
            </div>
            <Sparkline data={[3, 5, 4, 7, 8, Math.max(9, bookingsValue)]} />
          </SurfaceCard>

          <SurfaceCard padding="sm" className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-ink-600 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-forest-800" /> Resolución Autónoma IA
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink-900 mt-1">
                {snapshot.kpis.aiAutomationRate}%
              </p>
              <span className="text-[10px] font-medium text-ink-400">
                {snapshot.kpis.activeHandoffsCount} handoff(s) activo(s)
              </span>
            </div>
            <Sparkline data={[82, 85, 84, 89, 91, snapshot.kpis.aiAutomationRate]} />
          </SurfaceCard>
        </div>

        {/* Columna Central: Tarjeta Hero Oscura de Pulso Conversacional */}
        <div className="lg:col-span-5">
          <ConversationPulseHero snapshot={snapshot} period={period} />
        </div>

        {/* Columna Derecha: Tarjeta Copiloto KIPU AI */}
        <div className="lg:col-span-4">
          <CopilotSummaryCard
            snapshot={snapshot}
            onOpenSimulator={() => setSimulatorOpen(true)}
          />
        </div>
      </div>

      {/* 3. Franja Intermedia Horizontal: Línea de Tiempo Operativa */}
      <DayTimelineStrip snapshot={snapshot} />

      {/* 4. Fila Inferior: Cola Prioritaria + Mapa de Calor de Demanda */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6">
          <PriorityQueueCard snapshot={snapshot} />
        </div>
        <div className="lg:col-span-6">
          <DemandHeatmapCard />
        </div>
      </div>
    </div>
  );
}